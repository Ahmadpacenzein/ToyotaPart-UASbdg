import React, { useMemo, useRef, useState } from 'react';
import {
  INITIAL_NODES,
  NODE_TYPES,
  TYPE_BG_CLASS,
  TYPE_COLORS,
  type GraphEdge,
  type GraphNode,
  type NodeType,
} from '../data/knowledgeGraph';

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string;
  highlightedNodeIds?: string[];
  activeCypher: string;
  isDark: boolean;
  onSelectNode: (id: string) => void;
  onUpdateNodePosition: (id: string, x: number, y: number) => void;
  onResetPositions: () => void;
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  nodes,
  edges,
  selectedNodeId,
  highlightedNodeIds = [],
  activeCypher,
  isDark,
  onSelectNode,
  onUpdateNodePosition,
  onResetPositions,
}) => {
  const [activeFilters, setActiveFilters] = useState<Set<NodeType>>(() => new Set(NODE_TYPES));
  const [showEdgeLabels, setShowEdgeLabels] = useState(true);
  const [showGdsMetrics, setShowGdsMetrics] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [copiedCypher, setCopiedCypher] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<{
    mode: 'pan' | 'node';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const visibleNodes = useMemo(() => {
    const hasHighlight = highlightedNodeIds.length > 0;
    return nodes.filter(
      (n) => activeFilters.has(n.type) && (!hasHighlight || highlightedNodeIds.includes(n.id))
    );
  }, [nodes, activeFilters, highlightedNodeIds]);

  const visibleEdges = useMemo(() => {
    const hasHighlight = highlightedNodeIds.length > 0;
    return edges.filter((e) => {
      const src = nodeMap.get(e.from);
      const dst = nodeMap.get(e.to);
      if (!src || !dst) return false;
      const srcVisible =
        activeFilters.has(src.type) && (!hasHighlight || highlightedNodeIds.includes(src.id));
      const dstVisible =
        activeFilters.has(dst.type) && (!hasHighlight || highlightedNodeIds.includes(dst.id));
      return srcVisible && dstVisible;
    });
  }, [edges, nodeMap, activeFilters, highlightedNodeIds]);

  const selectedNode = useMemo(
    () => nodeMap.get(selectedNodeId) || INITIAL_NODES[6],
    [nodeMap, selectedNodeId]
  );

  const toggleFilter = (type: NodeType) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        if (next.size > 1) {
          next.delete(type);
        }
      } else {
        next.add(type);
      }
      return next;
    });
  };

  const handleZoomIn = () => setZoomScale((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoomScale((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))));
  const handleFitScreen = () => {
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    onResetPositions();
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoomScale((z) => Math.min(1.75, Math.max(0.6, Number((z + delta).toFixed(2)))));
  };

  const getSvgScaleFactor = () => {
    if (!svgRef.current) return { sx: 1, sy: 1 };
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return { sx: 1, sy: 1 };
    // viewBox is 820 x 580 with preserveAspectRatio xMidYMid meet
    const scale = Math.min(rect.width / 820, rect.height / 580);
    return { sx: 1 / (scale * zoomScale), sy: 1 / (scale * zoomScale) };
  };

  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-node-id]')) return;
    dragStateRef.current = {
      mode: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handleNodeMouseDown = (e: React.MouseEvent<SVGGElement>, node: GraphNode) => {
    e.stopPropagation();
    dragStateRef.current = {
      mode: 'node',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    const dxClient = e.clientX - drag.startClientX;
    const dyClient = e.clientY - drag.startClientY;
    if (Math.abs(dxClient) > 3 || Math.abs(dyClient) > 3) {
      drag.moved = true;
    }

    if (drag.mode === 'pan') {
      const rect = svgRef.current?.getBoundingClientRect();
      const baseScale = rect ? Math.min(rect.width / 820, rect.height / 580) : 1;
      setPan({
        x: drag.origX + dxClient / baseScale,
        y: drag.origY + dyClient / baseScale,
      });
    } else if (drag.mode === 'node' && drag.nodeId) {
      const { sx, sy } = getSvgScaleFactor();
      const nx = Math.max(40, Math.min(780, drag.origX + dxClient * sx));
      const ny = Math.max(40, Math.min(540, drag.origY + dyClient * sy));
      onUpdateNodePosition(drag.nodeId, nx, ny);
    }
  };

  const handleSvgMouseUp = () => {
    const drag = dragStateRef.current;
    if (drag && drag.mode === 'node' && drag.nodeId && !drag.moved) {
      onSelectNode(drag.nodeId);
    }
    dragStateRef.current = null;
  };

  const handleCopyCypher = async () => {
    if (!activeCypher) return;
    try {
      await navigator.clipboard.writeText(activeCypher);
      setCopiedCypher(true);
      window.setTimeout(() => setCopiedCypher(false), 1500);
    } catch {
      setCopiedCypher(true);
      window.setTimeout(() => setCopiedCypher(false), 1500);
    }
  };

  const labelTextColor = isDark ? '#E2E8F0' : '#0F172A';
  const subTextColor = isDark ? '#94A3B8' : '#475569';
  const edgeBgFill = isDark ? '#0F172A' : '#FFFFFF';
  const edgeStroke = isDark ? '#475569' : '#CBD5E1';

  return (
    <section
      aria-label="Visualisasi Subgraf dan Evidence"
      className="w-full h-full relative flex flex-col border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface min-w-0 overflow-hidden"
    >
      {/* Left Panel Header & Node Filter Pills */}
      <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary shrink-0"
              aria-hidden="true"
            >
              hub
            </span>
            <h1 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
              Visualisasi Subgraf &amp; Evidence
            </h1>
          </div>
          <span
            id="graph-stats-pill"
            className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap shrink-0"
          >
            {visibleNodes.length} Node · {visibleEdges.length} Relasi
          </span>
        </div>

        {/* Interactive Filter Pills for 8 Node Types */}
        <div
          id="node-filter-bar"
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Filter Tipe Node"
        >
          {NODE_TYPES.map((type) => {
            const isActive = activeFilters.has(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={isActive}
                onClick={() => toggleFilter(type)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-light-primary dark:border-dark-primary bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${TYPE_BG_CLASS[type]} shrink-0`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm">{type}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Graph Canvas Area with Dot-Grid Background */}
      <div className="relative flex-1 dot-grid-light overflow-hidden min-h-[500px] lg:min-h-0">
        {/* Floating Top-Right Interactive Graph Controls */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-1 p-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-sm">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom In"
            title="Zoom In"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              zoom_in
            </span>
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom Out"
            title="Zoom Out"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              zoom_out
            </span>
          </button>
          <button
            type="button"
            onClick={handleFitScreen}
            aria-label="Fit to Screen"
            title="Reset Posisi & Zoom"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              fit_screen
            </span>
          </button>
          <span
            className="w-px h-5 bg-light-outline-variant dark:bg-dark-outline-variant mx-1"
            aria-hidden="true"
          />
          <button
            type="button"
            aria-pressed={showEdgeLabels}
            onClick={() => setShowEdgeLabels((v) => !v)}
            title="Toggle Edge Labels"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0 ${
              showEdgeLabels
                ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              label
            </span>
            <span className="font-label text-label-sm">Edge Labels</span>
          </button>
          <button
            type="button"
            aria-pressed={showGdsMetrics}
            onClick={() => setShowGdsMetrics((v) => !v)}
            title="Highlight PageRank & Community Clusters"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0 ${
              showGdsMetrics
                ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
            }`}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              analytics
            </span>
            <span className="font-label text-label-sm">GDS Metrics</span>
          </button>
        </div>

        {/* Interactive SVG Knowledge Graph */}
        <svg
          ref={svgRef}
          id="kg-svg"
          className="w-full h-full select-none cursor-grab active:cursor-grabbing"
          viewBox="0 0 820 580"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Graf Pengetahuan Suku Cadang Astra Toyota"
          onWheel={handleWheel}
          onMouseDown={handleSvgMouseDown}
          onMouseMove={handleSvgMouseMove}
          onMouseUp={handleSvgMouseUp}
          onMouseLeave={handleSvgMouseUp}
        >
          <defs>
            <marker
              id="arrow-default"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8" />
            </marker>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563EB" />
            </marker>
            <marker
              id="arrow-crimson"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
            </marker>
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoomScale})`}>
            {/* Edges Layer */}
            <g>
              {visibleEdges.map((edge) => {
                const src = nodeMap.get(edge.from)!;
                const dst = nodeMap.get(edge.to)!;
                const dstRadius = showGdsMetrics ? Math.round(14 + dst.pagerank * 12) : 18;
                const dx = dst.x - src.x;
                const dy = dst.y - src.y;
                const dist = Math.hypot(dx, dy) || 1;
                const offset = dstRadius + 5;
                const x2 = dst.x - (dx / dist) * offset;
                const y2 = dst.y - (dy / dist) * offset;

                const isConnectedToSelected =
                  src.id === selectedNodeId || dst.id === selectedNodeId;
                const isSubgraphHighlight =
                  highlightedNodeIds.includes(src.id) && highlightedNodeIds.includes(dst.id);

                const strokeColor = edge.highlight
                  ? '#DC2626'
                  : isConnectedToSelected || isSubgraphHighlight
                    ? '#2563EB'
                    : edgeStroke;
                const marker = edge.highlight
                  ? 'url(#arrow-crimson)'
                  : isConnectedToSelected || isSubgraphHighlight
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-default)';

                const isCorrelatedEdge =
                  isConnectedToSelected || isSubgraphHighlight || Boolean(edge.highlight);
                const hasSubgraphFilter = highlightedNodeIds.length > 0;

                return (
                  <line
                    key={`${edge.from}-${edge.to}-${edge.label}`}
                    className={isCorrelatedEdge ? 'graph-edge-flow' : undefined}
                    x1={src.x}
                    y1={src.y}
                    x2={x2}
                    y2={y2}
                    stroke={strokeColor}
                    strokeWidth={isCorrelatedEdge ? 2.5 : 1.5}
                    strokeDasharray={isCorrelatedEdge ? '6,4' : undefined}
                    opacity={hasSubgraphFilter && !isCorrelatedEdge ? 0.28 : 1}
                    markerEnd={marker}
                  />
                );
              })}
            </g>

            {/* Edge Labels Layer */}
            {showEdgeLabels && (
              <g>
                {visibleEdges.map((edge) => {
                  const src = nodeMap.get(edge.from)!;
                  const dst = nodeMap.get(edge.to)!;
                  const mx = (src.x + dst.x) / 2;
                  const my = (src.y + dst.y) / 2;
                  const textW = edge.label.length * 5.6 + 10;
                  const isConnectedToSelected =
                    src.id === selectedNodeId || dst.id === selectedNodeId;

                  return (
                    <g key={`lbl-${edge.from}-${edge.to}-${edge.label}`}>
                      <rect
                        x={mx - textW / 2}
                        y={my - 8}
                        width={textW}
                        height={16}
                        rx={4}
                        fill={edgeBgFill}
                        stroke={edgeStroke}
                        strokeWidth={0.75}
                      />
                      <text
                        x={mx}
                        y={my + 3}
                        textAnchor="middle"
                        fontFamily='"JetBrains Mono", monospace'
                        fontSize={8.5}
                        fill={isConnectedToSelected ? '#2563EB' : subTextColor}
                      >
                        {edge.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Nodes Layer */}
            <g>
              {visibleNodes.map((node) => {
                const color = TYPE_COLORS[node.type] || '#2563EB';
                const isSelected = node.id === selectedNodeId;
                const isHighlighted = highlightedNodeIds.includes(node.id);
                const baseRadius = showGdsMetrics ? Math.round(14 + node.pagerank * 12) : 18;

                const hasSubgraphFilter = highlightedNodeIds.length > 0;

                return (
                  <g
                    key={node.id}
                    className="graph-node"
                    data-node-id={node.id}
                    opacity={hasSubgraphFilter && !isSelected && !isHighlighted ? 0.35 : 1}
                    onMouseDown={(e) => handleNodeMouseDown(e, node)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectNode(node.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.type}: ${node.label}`}
                  >
                    <circle
                      className={`node-halo ${isSelected || isHighlighted ? 'graph-node-pulse' : ''}`}
                      cx={node.x}
                      cy={node.y}
                      r={baseRadius + 8}
                      fill={color}
                      opacity={isSelected ? 0.32 : isHighlighted || showGdsMetrics ? 0.22 : 0}
                    />
                    {(isSelected || isHighlighted) && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={baseRadius + 4}
                        fill="none"
                        stroke={isSelected ? '#2563EB' : '#60A5FA'}
                        strokeWidth={isSelected ? 2 : 1.5}
                        strokeDasharray={!isSelected && isHighlighted ? '3,2' : undefined}
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={baseRadius}
                      fill={color}
                      stroke={isDark ? '#0F172A' : '#FFFFFF'}
                      strokeWidth={2.5}
                    />
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      fontFamily='"Plus Jakarta Sans", sans-serif'
                      fontSize={11}
                      fontWeight={700}
                      fill="#FFFFFF"
                    >
                      {showGdsMetrics
                        ? node.pagerank.toFixed(2)
                        : node.type.slice(0, 2).toUpperCase()}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + baseRadius + 14}
                      textAnchor="middle"
                      fontFamily='"Inter", sans-serif'
                      fontSize={11}
                      fontWeight={isSelected ? 700 : 600}
                      fill={labelTextColor}
                    >
                      {node.label}
                    </text>
                    {node.sub && (
                      <text
                        x={node.x}
                        y={node.y + baseRadius + 26}
                        textAnchor="middle"
                        fontFamily='"JetBrains Mono", monospace'
                        fontSize={9.5}
                        fill={subTextColor}
                      >
                        {node.sub}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Floating Bottom-Left Legend Card */}
        <aside
          aria-label="Legenda Tipe Node"
          className="hidden sm:block absolute bottom-4 left-4 z-20 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-sm p-3 max-w-[260px]"
        >
          <div className="flex items-center justify-between gap-2 pb-1 mb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Legenda Entitas
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              8 Label
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {NODE_TYPES.map((type) => (
              <div key={type} className="flex items-center gap-1.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${TYPE_BG_CLASS[type]} shrink-0`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {type}
                </span>
              </div>
            ))}
          </div>
        </aside>

        {/* Floating Bottom-Right Interactive Node Inspector Card */}
        <aside
          id="node-inspector-card"
          aria-label="Inspektor Properti Node"
          className="absolute bottom-4 right-4 z-20 w-72 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-sm p-3"
        >
          <header className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: TYPE_COLORS[selectedNode.type] }}
                aria-hidden="true"
              />
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Node Inspector
              </h2>
            </div>
            <span className="font-mono text-mono-sm px-1.5 py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {selectedNode.type}
            </span>
          </header>

          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                id
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface text-right truncate">
                {selectedNode.id}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                kode_part
              </span>
              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary text-right">
                {selectedNode.kode_part}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                nama
              </span>
              <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-right">
                {selectedNode.label}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                harga
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums text-right">
                {selectedNode.harga}
              </span>
            </div>
            <div className="pt-1 mt-1 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                pagerank
              </span>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                {selectedNode.pagerank.toFixed(3)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                komunitas
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums text-right">
                {selectedNode.komunitas}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Cypher Query Bar forming the current Subgraph */}
      <div className="px-4 py-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <span
            className="material-symbols-outlined text-[16px] text-light-primary dark:text-dark-primary mt-0.5 shrink-0"
            aria-hidden="true"
          >
            terminal
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Cypher Pembentuk Graf
              </span>
              <span className="font-mono text-mono-sm px-1.5 py-0.5 rounded-sm bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                Active Subgraph
              </span>
            </div>
            <pre
              id="graph-cypher-code"
              className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface overflow-x-auto whitespace-pre-wrap leading-relaxed"
            >
              {activeCypher}
            </pre>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyCypher}
          title="Salin Cypher Query"
          aria-label="Salin Cypher Query"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface shrink-0 transition-colors whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            content_copy
          </span>
          <span className="font-label text-label-sm">
            {copiedCypher ? 'Tersalin' : 'Salin'}
          </span>
        </button>
      </div>
    </section>
  );
};

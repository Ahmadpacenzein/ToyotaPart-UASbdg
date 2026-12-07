import { useEffect, useState } from 'react';
import { ChatPanel } from './components/ChatPanel';
import { GraphCanvas } from './components/GraphCanvas';
import { SchemaModal } from './components/SchemaModal';
import {
  DEFAULT_CYPHER,
  INITIAL_CHAT_MESSAGES,
  INITIAL_EDGES,
  INITIAL_NODES,
  RESET_CYPHER,
  type ChatMessage,
  type GraphEdge,
  type GraphNode,
} from './data/knowledgeGraph';

const LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBQ98krE6bulr6KJ_y9Pi8mzSrvetUqkroC2ZPvE8QThAFx04IedqW8ZW7awS0Iyzf3JG8z2MJBbyKFr7sKAHB1AR8oe5Wfw-Wg6OSku1Mlyhpv4tN-elb9Klh2z96tiegOnuc_eSVJSslTx4EM0WmILTvWPXZNnPk1cWjM9FeMBl4wyG5u6VWX4ALX3du8S-n2gTYS7CKYEniamVP2GzAhTs76nxz3u6WN6oiUxakFvJiscSRaqwbEtTk';

export default function App() {
  const [isDark, setIsDark] = useState(false);
  const [isSchemaOpen, setIsSchemaOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const [nodes, setNodes] = useState<GraphNode[]>(() => INITIAL_NODES.map((n) => ({ ...n })));
  const [edges, setEdges] = useState<GraphEdge[]>(() => INITIAL_EDGES.map((e) => ({ ...e })));
  const [selectedNodeId, setSelectedNodeId] = useState<string>('n_part_04465');
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<string[]>([
    'n_avanza',
    'n_var_g',
    'n_part_04465',
    'n_part_akebono',
    'n_sup_akebono',
  ]);
  const [activeCypher, setActiveCypher] = useState<string>(DEFAULT_CYPHER);

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const handleUpdateNodePosition = (id: string, x: number, y: number) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
  };

  const handleResetPositions = () => {
    setNodes(INITIAL_NODES.map((n) => ({ ...n })));
  };

  const handleFocusNode = (nodeId: string, cypher?: string) => {
    setSelectedNodeId(nodeId);
    setHighlightedNodeIds([nodeId]);
    if (cypher) {
      setActiveCypher(cypher);
    }
  };

  const handleSendMessage = async (
    question: string,
    attachment?: { name: string; mimeType: string; base64Data: string }
  ) => {
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: question,
      attachmentName: attachment?.name,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          attachment,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        answer?: string;
        hopLabel?: string;
        focusNodeId?: string;
        highlightedNodeIds?: string[];
        cypher?: string;
        gdsBadges?: string[];
        bullets?: ChatMessage['bullets'];
        graph?: {
          nodes?: Array<{
            id: string;
            label: string;
            type: GraphNode['type'];
            properties?: Record<string, unknown>;
          }>;
          edges?: Array<{
            id: string;
            source: string;
            target: string;
            label: string;
          }>;
        };
      };

      if (!response.ok || payload.error) {
        throw new Error(payload.error || `HTTP ${response.status}`);
      }

      if (payload.graph?.nodes && payload.graph.nodes.length > 0) {
        const total = payload.graph.nodes.length;
        const centerX = 480;
        const centerY = 300;
        const radius = Math.min(220, Math.max(120, total * 24));
        const dynamicNodes: GraphNode[] = payload.graph.nodes.map((n, idx) => {
          const angle = (2 * Math.PI * idx) / total - Math.PI / 2;
          const x = total === 1 ? centerX : Math.round(centerX + radius * Math.cos(angle));
          const y = total === 1 ? centerY : Math.round(centerY + radius * Math.sin(angle));
          const props = n.properties || {};
          return {
            id: n.id,
            type: n.type || 'Komponen',
            label: n.label,
            kode_part: String(props.kode_part || n.id),
            harga: props.harga ? `Rp ${Number(props.harga).toLocaleString('id-ID')}` : '-',
            pagerank: Number(props.pagerank || 0.5),
            komunitas: n.type || 'Komponen',
            x,
            y,
            extra: props.kota ? { kota: String(props.kota) } : undefined,
          };
        });
        const dynamicEdges: GraphEdge[] = (payload.graph.edges || []).map((e) => ({
          from: e.source,
          to: e.target,
          label: e.label,
          highlight: true,
        }));
        setNodes(dynamicNodes);
        setEdges(dynamicEdges);
      }

      if (payload.focusNodeId) {
        setSelectedNodeId(payload.focusNodeId);
      }
      if (Array.isArray(payload.highlightedNodeIds) && payload.highlightedNodeIds.length > 0) {
        setHighlightedNodeIds(payload.highlightedNodeIds);
      }
      if (payload.cypher) {
        setActiveCypher(payload.cypher);
      }

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: payload.answer || '',
        hopLabel: payload.hopLabel || 'GDS Verified',
        bullets: payload.bullets,
        cypher: payload.cypher,
        gdsBadges: payload.gdsBadges,
        focusNodeId: payload.focusNodeId,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errMessage =
        err instanceof Error ? err.message : 'Gagal terhubung ke layanan GraphRAG.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'error',
          content: errMessage,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    setHighlightedNodeIds([]);
    setNodes(INITIAL_NODES.map((n) => ({ ...n })));
    setEdges(INITIAL_EDGES.map((e) => ({ ...e })));
    setActiveCypher(RESET_CYPHER);
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-gray-50 dark:bg-dark-background">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-4 flex items-center justify-between gap-4 shrink-0">
        {/* Brand Logo & Engine Status Badge */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            {!logoError ? (
              <img
                src={LOGO_URL}
                alt="Logo ToyotaPart"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-9 h-9 rounded object-contain bg-light-surface border border-light-outline-variant dark:border-dark-outline-variant p-0.5 shrink-0"
              />
            ) : (
              <div
                aria-label="Logo ToyotaPart"
                className="w-9 h-9 rounded bg-light-primary-container dark:bg-dark-primary-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-[20px] text-light-secondary dark:text-dark-secondary">
                  directions_car
                </span>
              </div>
            )}
            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight whitespace-nowrap">
              ToyotaPart
            </span>
          </div>

          <span
            role="status"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 whitespace-nowrap"
          >
            <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm">Neo4j + GDS GraphRAG</span>
          </span>
        </div>

        {/* Global Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            id="btn-open-schema"
            type="button"
            onClick={() => setIsSchemaOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors whitespace-nowrap shrink-0"
          >
            <span
              className="material-symbols-outlined text-[16px] text-light-primary dark:text-dark-primary"
              aria-hidden="true"
            >
              schema
            </span>
            <span className="font-label text-label-lg">Skema Graf &amp; Properti</span>
          </button>

          <button
            id="btn-theme-toggle"
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label="Toggle Light/Dark Mode"
            title="Ubah Mode Terang / Gelap"
            className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Split-Screen Dashboard (65% Left Graph / 35% Right Chat) */}
      <main className="flex flex-row flex-1 overflow-hidden">
        <div className="w-[65%] h-full overflow-hidden">
          <GraphCanvas
            nodes={nodes}
            edges={edges}
            selectedNodeId={selectedNodeId}
            highlightedNodeIds={highlightedNodeIds}
            activeCypher={activeCypher}
            isDark={isDark}
            onSelectNode={setSelectedNodeId}
            onUpdateNodePosition={handleUpdateNodePosition}
            onResetPositions={handleResetPositions}
          />
        </div>

        <div className="w-[35%] h-full overflow-hidden">
          <ChatPanel
            messages={messages}
            isLoading={isLoading}
            onSendMessage={handleSendMessage}
            onResetChat={handleResetChat}
            onFocusNode={handleFocusNode}
          />
        </div>
      </main>

      <SchemaModal isOpen={isSchemaOpen} onClose={() => setIsSchemaOpen(false)} />
    </div>
  );
}

import React from 'react';

interface MarkdownRendererProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-light-on-surface dark:text-dark-on-surface">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="font-mono text-mono-sm px-1.5 py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isSeparatorRow(line: string): boolean {
  const cells = parseTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

interface PageRankBarItem {
  name: string;
  code?: string;
  score: number;
}

function extractPageRankItems(headers: string[], rows: string[][]): PageRankBarItem[] | null {
  const prIdx = headers.findIndex((h) => h.toLowerCase().includes('pagerank'));
  if (prIdx === -1) return null;

  const nameIdx = headers.findIndex((h) => h.toLowerCase().includes('nama') || h.toLowerCase().includes('komponen'));
  const codeIdx = headers.findIndex((h) => h.toLowerCase().includes('kode'));

  const items: PageRankBarItem[] = [];
  for (const row of rows) {
    const rawScore = (row[prIdx] || '').replace(',', '.').replace(/[^0-9.eE-]/g, '');
    const score = Number.parseFloat(rawScore);
    if (!Number.isFinite(score)) continue;
    const name = nameIdx !== -1 ? row[nameIdx] : row[0] || 'Komponen';
    const code = codeIdx !== -1 ? row[codeIdx] : undefined;
    items.push({ name, code, score });
  }

  return items.length > 0 ? items : null;
}

const PageRankChart: React.FC<{ items: PageRankBarItem[] }> = ({ items }) => {
  const maxScore = Math.max(...items.map((i) => i.score), 0.0001);

  return (
    <div className="mt-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
          Visualisasi Skor PageRank
        </span>
        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          GDS Centrality
        </span>
      </div>
      <div className="space-y-2">
        {items.map((item, idx) => {
          const pct = Math.max(4, Math.round((item.score / maxScore) * 100));
          return (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-body-sm">
                <span className="truncate font-medium text-light-on-surface dark:text-dark-on-surface">
                  {item.name}
                  {item.code && item.code !== '-' && (
                    <span className="ml-1.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      ({item.code})
                    </span>
                  )}
                </span>
                <span className="font-mono text-mono-sm tabular-nums text-light-primary dark:text-dark-primary shrink-0">
                  {item.score.toFixed(4)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
      const headers = parseTableRow(trimmed);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }

      const pageRankItems = extractPageRankItems(headers, rows);

      blocks.push(
        <div key={blockKey++} className="space-y-2">
          <div className="overflow-x-auto rounded-md border border-light-outline-variant dark:border-dark-outline-variant">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead className="bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface">
                <tr>
                  {headers.map((h, idx) => (
                    <th key={idx} className="px-3 py-2 font-semibold whitespace-nowrap border-b border-light-outline-variant dark:border-dark-outline-variant">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low">
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-light-on-surface dark:text-dark-on-surface">
                        {renderInline(row[cIdx] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pageRankItems && <PageRankChart items={pageRankItems} />}
        </div>
      );
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4 key={blockKey++} className="font-title text-title-sm font-semibold text-light-on-surface dark:text-dark-on-surface pt-1">
          {renderInline(headingMatch[2])}
        </h4>
      );
      i++;
      continue;
    }

    // Unordered list (- or *)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={blockKey++} className="space-y-1.5 pl-5 list-disc marker:text-light-primary dark:marker:text-dark-primary">
          {items.map((item, idx) => (
            <li key={idx} className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={blockKey++} className="space-y-1.5 pl-5 list-decimal marker:text-light-primary dark:marker:text-dark-primary">
          {items.map((item, idx) => (
            <li key={idx} className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Normal paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('|') &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={blockKey++} className="font-body text-body-md text-pretty leading-relaxed text-light-on-surface dark:text-dark-on-surface">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className="space-y-2.5">{blocks}</div>;
};

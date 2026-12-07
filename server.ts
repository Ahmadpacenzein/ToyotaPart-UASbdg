import express from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_NODES, INITIAL_EDGES } from './src/data/knowledgeGraph.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const VALID_NODE_IDS = new Set(INITIAL_NODES.map((n) => n.id));

const GRAPH_CONTEXT = JSON.stringify(
  {
    nodes: INITIAL_NODES.map((n) => ({
      id: n.id,
      type: n.type,
      label: n.label,
      kode_part: n.kode_part,
      harga: n.harga,
      pagerank: n.pagerank,
      komunitas: n.komunitas,
      extra: n.extra,
    })),
    edges: INITIAL_EDGES,
  },
  null,
  2
);

interface ChatHistoryItem {
  role: 'user' | 'assistant' | 'error';
  content: string;
}

interface AttachmentPayload {
  name: string;
  mimeType: string;
  base64Data: string;
}

interface GraphRagResult {
  answer: string;
  hopLabel: string;
  focusNodeId: string;
  highlightedNodeIds: string[];
  cypher: string;
  gdsBadges: string[];
  bullets: Array<{
    lead: string;
    text: string;
    partCode?: string;
    price?: string;
    note?: string;
  }>;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.post('/api/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY belum dikonfigurasi pada server. Silakan periksa panel Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      question?: string;
      history?: ChatHistoryItem[];
      attachment?: AttachmentPayload;
    };

    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    if (!question) {
      res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
      return;
    }

    const historyText = Array.isArray(body.history)
      ? body.history
          .filter((h) => h.role === 'user' || h.role === 'assistant')
          .slice(-6)
          .map((h) => `${h.role === 'user' ? 'Pengguna' : 'Asisten'}: ${h.content}`)
          .join('\n')
      : '';

    const systemInstruction = `Anda adalah AstraParts GraphRAG, asisten cerdas berbasis Neo4j Knowledge Graph dan Neo4j Graph Data Science (GDS) untuk ekosistem suku cadang Astra & Toyota di Indonesia.

Gunakan data Knowledge Graph berikut sebagai sumber fakta utama (grounding):
${GRAPH_CONTEXT}

Aturan respons:
1. Jawab selalu dalam Bahasa Indonesia yang ringkas, akurat, dan profesional.
2. Kutip kode_part, harga, nama pemasok, bengkel, nilai PageRank, dan cluster Louvain yang sesuai dari graf di atas. Jika pengguna menanyakan hal di luar node graf (misalnya model Toyota lain seperti Rush, Innova, Fortuner), jelaskan keterbatasan subgraf aktif sambil tetap mengaitkannya dengan struktur skema Neo4j Astra/Toyota yang tersedia.
3. Buat query Cypher Neo4j yang valid dan relevan dengan pertanyaan untuk membentuk subgraf bukti (evidence).
4. Pilih focusNodeId yang paling relevan dari daftar id node valid: ${Array.from(VALID_NODE_IDS).join(', ')}.
5. Pilih highlightedNodeIds (array id node valid yang membentuk jalur subgraf jawaban).
6. Isi bullets (0-4 poin terstruktur) jika ada daftar komponen, pemasok, atau metrik PageRank yang perlu disorot.`;

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (body.attachment?.base64Data) {
      const mime = body.attachment.mimeType || '';
      if (mime.startsWith('image/')) {
        parts.push({
          inlineData: {
            mimeType: mime,
            data: body.attachment.base64Data,
          },
        });
      } else {
        const decoded = Buffer.from(body.attachment.base64Data, 'base64').toString('utf8');
        parts.push({
          text: `Isi lampiran (${body.attachment.name}):\n${decoded.slice(0, 4000)}`,
        });
      }
    }

    const promptText = historyText
      ? `Riwayat singkat percakapan:\n${historyText}\n\nPertanyaan terbaru:\n${question}`
      : question;
    parts.push({ text: promptText });

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Ringkasan jawaban GraphRAG dalam Bahasa Indonesia.',
              },
              hopLabel: {
                type: Type.STRING,
                description:
                  'Label singkat tipe penelusuran graf, contoh: "3-hop Subgraph", "GDS PageRank", "2-hop Supply Chain".',
              },
              focusNodeId: {
                type: Type.STRING,
                description: 'ID node utama yang paling relevan untuk disorot di graf.',
              },
              highlightedNodeIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Daftar ID node dalam subgraf bukti.',
              },
              cypher: {
                type: Type.STRING,
                description: 'Query Neo4j Cypher pembentuk subgraf bukti.',
              },
              gdsBadges: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Maksimal 2 badge metrik GDS, contoh ["PageRank: 0.842", "Louvain: Cluster #04"].',
              },
              bullets: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    lead: { type: Type.STRING },
                    text: { type: Type.STRING },
                    partCode: { type: Type.STRING },
                    price: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['lead', 'text'],
                },
                description: 'Daftar poin temuan suku cadang, pemasok, atau skor GDS.',
              },
            },
            required: ['answer', 'hopLabel', 'focusNodeId', 'highlightedNodeIds', 'cypher'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model tidak mengembalikan respons teks.' });
        return;
      }

      const parsed = JSON.parse(rawText) as GraphRagResult;
      const safeFocus = VALID_NODE_IDS.has(parsed.focusNodeId)
        ? parsed.focusNodeId
        : 'n_part_04465';
      const safeHighlights = Array.isArray(parsed.highlightedNodeIds)
        ? parsed.highlightedNodeIds.filter((id) => VALID_NODE_IDS.has(id))
        : [safeFocus];

      res.json({
        answer: parsed.answer,
        hopLabel: parsed.hopLabel || 'GraphRAG Verified',
        focusNodeId: safeFocus,
        highlightedNodeIds: safeHighlights.length > 0 ? safeHighlights : [safeFocus],
        cypher: parsed.cypher,
        gdsBadges: Array.isArray(parsed.gdsBadges) ? parsed.gdsBadges.slice(0, 3) : [],
        bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi layanan Gemini.';
      console.error('Gemini GraphRAG error:', err);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ToyotaPart GraphRAG server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

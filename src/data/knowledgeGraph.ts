export type NodeType =
  | 'Perusahaan'
  | 'Merek'
  | 'Model'
  | 'Varian'
  | 'Komponen'
  | 'Kategori'
  | 'Pemasok'
  | 'Bengkel';

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  sub?: string;
  kode_part: string;
  harga: string;
  pagerank: number;
  komunitas: string;
  x: number;
  y: number;
  extra?: {
    kota?: string;
    tahun_produksi?: string;
    kode_mesin?: string;
    tier?: string;
    rating_sla?: string;
    deskripsi?: string;
  };
}

export interface GraphEdge {
  from: string;
  to: string;
  label: string;
  highlight?: boolean;
}

export interface ChatBullet {
  lead: string;
  text: string;
  partCode?: string;
  price?: string;
  note?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  attachmentName?: string;
  hopLabel?: string;
  bullets?: ChatBullet[];
  cypher?: string;
  gdsBadges?: string[];
  focusNodeId?: string;
}

export const NODE_TYPES: NodeType[] = [
  'Perusahaan',
  'Merek',
  'Model',
  'Varian',
  'Komponen',
  'Kategori',
  'Pemasok',
  'Bengkel',
];

export const TYPE_COLORS: Record<NodeType, string> = {
  Perusahaan: '#1E293B',
  Merek: '#DC2626',
  Model: '#2563EB',
  Varian: '#0891B2',
  Komponen: '#EA580C',
  Kategori: '#7C3AED',
  Pemasok: '#059669',
  Bengkel: '#D97706',
};

export const TYPE_BG_CLASS: Record<NodeType, string> = {
  Perusahaan: 'bg-node-perusahaan',
  Merek: 'bg-node-merek',
  Model: 'bg-node-model',
  Varian: 'bg-node-varian',
  Komponen: 'bg-node-komponen',
  Kategori: 'bg-node-kategori',
  Pemasok: 'bg-node-pemasok',
  Bengkel: 'bg-node-bengkel',
};

export const INITIAL_NODES: GraphNode[] = [
  {
    id: 'n_astra',
    type: 'Perusahaan',
    label: 'PT Astra International',
    kode_part: 'ORG-ASTRA-01',
    harga: '-',
    pagerank: 0.915,
    komunitas: 'Cluster #01 (Holdings)',
    x: 110,
    y: 120,
    extra: {
      kota: 'Jakarta',
      deskripsi: 'Grup induk otomotif & distribusi resmi Toyota di Indonesia',
    },
  },
  {
    id: 'n_toyota',
    type: 'Merek',
    label: 'Toyota',
    kode_part: 'BRD-TYT-01',
    harga: '-',
    pagerank: 0.892,
    komunitas: 'Cluster #01 (Holdings)',
    x: 270,
    y: 120,
    extra: {
      deskripsi: 'Merek kendaraan penumpang & niaga di bawah PT Toyota-Astra Motor',
    },
  },
  {
    id: 'n_avanza',
    type: 'Model',
    label: 'Avanza',
    kode_part: 'MDL-AVZ-G3',
    harga: '-',
    pagerank: 0.78,
    komunitas: 'Cluster #02 (MPV)',
    x: 430,
    y: 120,
    extra: {
      tahun_produksi: '2021–2026 (Generasi 3 / W101)',
      kode_mesin: '2NR-VE 1.5L Dual VVT-i',
    },
  },
  {
    id: 'n_veloz',
    type: 'Model',
    label: 'Veloz',
    kode_part: 'MDL-VLZ-G1',
    harga: '-',
    pagerank: 0.654,
    komunitas: 'Cluster #02 (MPV)',
    x: 270,
    y: 240,
    extra: {
      tahun_produksi: '2021–2026 (W101RE)',
      kode_mesin: '2NR-VE 1.5L Dual VVT-i',
    },
  },
  {
    id: 'n_var_g',
    type: 'Varian',
    label: '1.5 G CVT',
    kode_part: 'VAR-AVZ-15G',
    harga: '-',
    pagerank: 0.741,
    komunitas: 'Cluster #02 (MPV)',
    x: 590,
    y: 120,
    extra: {
      tahun_produksi: '2022–2026',
      kode_mesin: '2NR-VE 1.5L CVT',
    },
  },
  {
    id: 'n_var_q',
    type: 'Varian',
    label: '1.5 Q CVT',
    kode_part: 'VAR-VLZ-15Q',
    harga: '-',
    pagerank: 0.62,
    komunitas: 'Cluster #02 (MPV)',
    x: 430,
    y: 240,
    extra: {
      tahun_produksi: '2022–2026',
      kode_mesin: '2NR-VE 1.5L CVT TSS',
    },
  },
  {
    id: 'n_part_04465',
    type: 'Komponen',
    label: 'Kampas Rem Depan',
    sub: '04465-BZ010',
    kode_part: '04465-BZ010',
    harga: 'Rp 485.000',
    pagerank: 0.842,
    komunitas: 'Cluster #04 (Braking)',
    x: 590,
    y: 280,
    extra: {
      deskripsi: 'Toyota Genuine Parts Front Brake Pad Set (OEM)',
    },
  },
  {
    id: 'n_part_akebono',
    type: 'Komponen',
    label: 'Akebono Pad',
    sub: 'AN-804WK',
    kode_part: 'AN-804WK',
    harga: 'Rp 365.000',
    pagerank: 0.715,
    komunitas: 'Cluster #04 (Braking)',
    x: 420,
    y: 390,
    extra: {
      deskripsi: 'Kampas rem aftermarket OEM-grade kompatibel silang Avanza & Veloz',
    },
  },
  {
    id: 'n_part_oil',
    type: 'Komponen',
    label: 'Filter Oli Mesin',
    sub: '90915-YZZD2',
    kode_part: '90915-YZZD2',
    harga: 'Rp 85.000',
    pagerank: 0.79,
    komunitas: 'Cluster #05 (Engine)',
    x: 710,
    y: 190,
    extra: {
      deskripsi: 'Filter oli mesin genuine untuk seri mesin 2NR-VE',
    },
  },
  {
    id: 'n_kat_rem',
    type: 'Kategori',
    label: 'Sistem Pengereman',
    kode_part: 'CAT-BRK-01',
    harga: '-',
    pagerank: 0.688,
    komunitas: 'Cluster #04 (Braking)',
    x: 690,
    y: 410,
    extra: {
      deskripsi: 'Kategori komponen keselamatan aktif pengereman cakram & tromol',
    },
  },
  {
    id: 'n_sup_akebono',
    type: 'Pemasok',
    label: 'PT Akebono Brake Astra',
    kode_part: 'SUP-AKB-JKT',
    harga: '-',
    pagerank: 0.81,
    komunitas: 'Cluster #04 (Braking)',
    x: 220,
    y: 390,
    extra: {
      kota: 'Jakarta',
      tier: 'Tier-1 OEM Astra Group',
      rating_sla: '99.2% (SLA 24 jam)',
    },
  },
  {
    id: 'n_bengkel_a2k',
    type: 'Bengkel',
    label: 'Auto2000 Sudirman',
    kode_part: 'BKL-A2K-09',
    harga: '-',
    pagerank: 0.604,
    komunitas: 'Cluster #03 (Service)',
    x: 110,
    y: 270,
    extra: {
      kota: 'Jakarta Pusat',
      tier: 'Bengkel Resmi Astra Toyota',
      rating_sla: '4.9 / 5.0',
    },
  },
];

export const INITIAL_EDGES: GraphEdge[] = [
  { from: 'n_astra', to: 'n_toyota', label: 'MEMILIKI_MEREK' },
  { from: 'n_toyota', to: 'n_avanza', label: 'MEMPRODUKSI' },
  { from: 'n_toyota', to: 'n_veloz', label: 'MEMPRODUKSI' },
  { from: 'n_avanza', to: 'n_var_g', label: 'MEMILIKI_VARIAN' },
  { from: 'n_veloz', to: 'n_var_q', label: 'MEMILIKI_VARIAN' },
  { from: 'n_var_g', to: 'n_part_04465', label: 'MEMAKAI_KOMPONEN' },
  { from: 'n_var_g', to: 'n_part_oil', label: 'MEMAKAI_KOMPONEN' },
  { from: 'n_var_q', to: 'n_part_04465', label: 'MEMAKAI_KOMPONEN' },
  { from: 'n_part_04465', to: 'n_part_akebono', label: 'KOMPATIBEL_DENGAN', highlight: true },
  { from: 'n_part_04465', to: 'n_kat_rem', label: 'TERMASUK_DALAM' },
  { from: 'n_part_akebono', to: 'n_kat_rem', label: 'TERMASUK_DALAM' },
  { from: 'n_part_04465', to: 'n_sup_akebono', label: 'DIPASOK_OLEH' },
  { from: 'n_sup_akebono', to: 'n_bengkel_a2k', label: 'DISTRIBUSI_KE' },
];

export const DEFAULT_CYPHER =
  'MATCH (m:Model {nama: "Avanza"})-[:MEMILIKI_VARIAN]->(v:Varian {nama: "1.5 G CVT"})-[:MEMAKAI_KOMPONEN]->(k:Komponen)-[:DIPASOK_OLEH]->(p:Pemasok)\nOPTIONAL MATCH (k)-[:KOMPATIBEL_DENGAN]->(alt:Komponen) RETURN m, v, k, alt, p;';

export const RESET_CYPHER = 'MATCH (n)-[r]->(m) RETURN n, r, m LIMIT 25;';

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg_init_user',
    role: 'user',
    content:
      'Cek kompatibilitas kampas rem depan Avanza 1.5 G CVT beserta pemasok dan estimasi harganya.',
  },
  {
    id: 'msg_init_ai',
    role: 'assistant',
    hopLabel: '3-hop Subgraph',
    content:
      'Berdasarkan penelusuran graf pengetahuan untuk varian Toyota Avanza 1.5 G CVT, komponen pengereman depan utama dan alternatif kompatibelnya adalah:',
    bullets: [
      {
        lead: 'OEM Genuine:',
        text: 'Kampas Rem Depan',
        partCode: '04465-BZ010',
        price: 'Rp 485.000',
        note: '(PageRank: 0.842)',
      },
      {
        lead: 'Kompatibel Aftermarket:',
        text: 'Akebono Brake Pad',
        partCode: 'AN-804WK',
        price: 'Rp 365.000',
        note: '(Cross-fit: Veloz 1.5 Q CVT)',
      },
      {
        lead: 'Rantai Pemasok & Bengkel:',
        text: 'Dipasok oleh PT Akebono Brake Astra dan tersedia di jaringan Auto2000 Sudirman.',
      },
    ],
    cypher:
      'MATCH (m:Model {nama: "Avanza"})-[:MEMILIKI_VARIAN]->(v:Varian {nama: "1.5 G CVT"})\nMATCH (v)-[:MEMAKAI_KOMPONEN]->(k:Komponen)-[:DIPASOK_OLEH]->(p:Pemasok)\nOPTIONAL MATCH (k)-[:KOMPATIBEL_DENGAN]->(alt:Komponen)\nRETURN k.kode_part, k.harga, k.pagerank, alt.kode_part, p.nama;',
    gdsBadges: ['PageRank: 0.842', 'Louvain: Cluster #04'],
    focusNodeId: 'n_part_04465',
  },
];

export const SAMPLE_PROMPTS = [
  {
    prompt: 'Cek kompatibilitas kampas rem Avanza 1.5 G CVT',
    icon: 'auto_awesome',
    accent: 'primary' as const,
  },
  {
    prompt: 'Pemasok utama komponen mesin Toyota di Jakarta',
    icon: 'local_shipping',
    accent: 'primary' as const,
  },
  {
    prompt: 'Analisis PageRank komponen paling kritis',
    icon: 'monitoring',
    accent: 'secondary' as const,
  },
];

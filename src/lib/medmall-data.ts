export type DiscoveryPath = {
  id: string;
  document: string;
  documentMeta: string;
  plant: string;
  latin: string;
  synonyms: string[];
  family: string;
  taxonomyId: string;
  origin: string;
  compound: string;
  cid: string;
  formula: string;
  weight: string;
  target: string;
  targetDetail: string;
  confidence: number;
  quote: string;
  source: string;
  terms: string[];
};

export const DISCOVERY_PATHS: DiscoveryPath[] = [
  {
    id: "devils-claw",
    document: "1895 Kalahari Field Journal",
    documentMeta: "DOC-1895-042 · Page 42",
    plant: "Harpagophytum procumbens",
    latin: "Devil's Claw",
    synonyms: ["Sengaparile", "Devil's Claw", "Grapple Plant"],
    family: "Pedaliaceae",
    taxonomyId: "GBIF 5417346",
    origin: "Kalahari Desert · Botswana, Namibia & South Africa",
    compound: "Harpagoside",
    cid: "5481542",
    formula: "C24H30O11",
    weight: "494.5 g/mol",
    target: "COX-2 Enzyme",
    targetDetail: "Cyclooxygenase-2 · Anti-inflammatory pathway",
    confidence: 94,
    quote: "Roots boiled by local healers to cure severe rheumatism of the elders...",
    source: "Page 42, Southern African Flora Records, 1895",
    terms: ["devil", "sengaparile", "harpagophytum", "harpagoside", "cox-2", "joint", "inflammation", "rheumatism"],
  },
  {
    id: "kalahari-melon",
    document: "1911 Kalahari Botanical Notes",
    documentMeta: "DOC-1911-017 · Page 17",
    plant: "Citrullus lanatus",
    latin: "Kalahari Melon",
    synonyms: ["Tsamma", "Kalahari Melon", "Wild Watermelon"],
    family: "Cucurbitaceae",
    taxonomyId: "GBIF 2874568",
    origin: "Kalahari Basin · Southern Africa",
    compound: "Citrulline",
    cid: "9750",
    formula: "C6H13N3O3",
    weight: "175.2 g/mol",
    target: "Nitric Oxide Production",
    targetDetail: "Endothelial nitric oxide synthase · Vascular pathway",
    confidence: 89,
    quote: "The water-rich melon is carried across the dry pan and eaten to sustain travellers...",
    source: "Page 17, Kalahari Botanical Notes, 1911",
    terms: ["melon", "tsamma", "citrullus", "citrulline", "nitric", "vascular"],
  },
  {
    id: "hoodia",
    document: "1908 Namaqualand Records",
    documentMeta: "DOC-1908-063 · Page 63",
    plant: "Hoodia gordonii",
    latin: "Hoodia Gordonii",
    synonyms: ["Xhoba", "Hoodia", "Ghaap"],
    family: "Apocynaceae",
    taxonomyId: "GBIF 3168172",
    origin: "Namaqualand · Namibia & South Africa",
    compound: "P57 Compound",
    cid: "101779393",
    formula: "C47H74O15",
    weight: "879.1 g/mol",
    target: "Hypothalamus Satiety",
    targetDetail: "Appetite signalling · Hypothalamic satiety pathway",
    confidence: 82,
    quote: "A piece of the succulent stem is chewed before long journeys to lessen hunger and thirst...",
    source: "Page 63, Namaqualand Records, 1908",
    terms: ["hoodia", "xhoba", "ghaap", "p57", "hypothalamus", "satiety", "appetite", "hunger"],
  },
];

export function findDiscoveryPath(query: string): DiscoveryPath | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return DISCOVERY_PATHS[0] ?? null;
  return DISCOVERY_PATHS.find((path) => path.terms.some((term) => normalized.includes(term))) ?? null;
}

export type GraphKind = "document" | "plant" | "compound" | "target";
export type GraphNode = {
  id: string;
  pathId?: string;
  properties?: Record<string, unknown>;
  kind: GraphKind;
  label: string;
  meta: string;
  x: number;
  y: number;
};

const rowY = [150, 325, 500];

export const GRAPH_NODES: GraphNode[] = DISCOVERY_PATHS.flatMap((path, index) => {
  const y = rowY[index] ?? 150;
  return [
    { id: `${path.id}-document`, pathId: path.id, kind: "document", label: path.document, meta: path.documentMeta, x: 120, y },
    { id: `${path.id}-plant`, pathId: path.id, kind: "plant", label: path.latin, meta: path.plant, x: 385, y },
    { id: `${path.id}-compound`, pathId: path.id, kind: "compound", label: path.compound, meta: `PubChem CID ${path.cid}`, x: 650, y },
    { id: `${path.id}-target`, pathId: path.id, kind: "target", label: path.target, meta: path.targetDetail, x: 895, y },
  ];
});

export const GRAPH_EDGES = DISCOVERY_PATHS.flatMap((path) => [
  [`${path.id}-document`, `${path.id}-plant`],
  [`${path.id}-plant`, `${path.id}-compound`],
  [`${path.id}-compound`, `${path.id}-target`],
] as const);

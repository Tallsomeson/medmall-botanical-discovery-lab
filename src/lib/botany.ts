export type Compound = { name: string; formula: string; target: string; activity: string; score: number };
export type Plant = { id: string; common: string; latin: string; aliases: string[]; uses: string[]; region: string; compounds: Compound[] };

export const PLANTS: Plant[] = [
  { id: "willow", common: "White Willow", latin: "Salix alba", aliases: ["willow", "willow bark", "salix"], uses: ["pain", "fever", "inflammation"], region: "Europe",
    compounds: [{ name: "Salicin", formula: "C13H18O7", target: "COX-1 / COX-2", activity: "Anti-inflammatory", score: 0.94 }] },
  { id: "foxglove", common: "Foxglove", latin: "Digitalis purpurea", aliases: ["foxglove", "digitalis"], uses: ["dropsy", "heart", "swelling"], region: "Europe",
    compounds: [{ name: "Digoxin", formula: "C41H64O14", target: "Na+/K+-ATPase", activity: "Cardiotonic", score: 0.97 }] },
  { id: "artemisia", common: "Sweet Wormwood", latin: "Artemisia annua", aliases: ["wormwood", "artemisia", "qinghao"], uses: ["fever", "malaria", "chills"], region: "China",
    compounds: [{ name: "Artemisinin", formula: "C15H22O5", target: "PfATP6", activity: "Antimalarial", score: 0.96 }] },
  { id: "turmeric", common: "Turmeric", latin: "Curcuma longa", aliases: ["turmeric", "curcuma", "haldi"], uses: ["inflammation", "wound", "digestion"], region: "India",
    compounds: [{ name: "Curcumin", formula: "C21H20O6", target: "NF-κB", activity: "Anti-inflammatory", score: 0.81 }] },
  { id: "periwinkle", common: "Madagascar Periwinkle", latin: "Catharanthus roseus", aliases: ["periwinkle", "catharanthus", "vinca"], uses: ["diabetes", "tumor", "blood"], region: "Madagascar",
    compounds: [{ name: "Vincristine", formula: "C46H56N4O10", target: "β-Tubulin", activity: "Antineoplastic", score: 0.95 },
                { name: "Vinblastine", formula: "C46H58N4O9", target: "β-Tubulin", activity: "Antineoplastic", score: 0.93 }] },
  { id: "poppy", common: "Opium Poppy", latin: "Papaver somniferum", aliases: ["poppy", "papaver", "opium"], uses: ["pain", "sleep", "cough"], region: "Mediterranean",
    compounds: [{ name: "Morphine", formula: "C17H19NO3", target: "μ-Opioid receptor", activity: "Analgesic", score: 0.98 },
                { name: "Codeine", formula: "C18H21NO3", target: "μ-Opioid receptor", activity: "Antitussive", score: 0.9 }] },
  { id: "cinchona", common: "Cinchona", latin: "Cinchona officinalis", aliases: ["cinchona", "jesuit's bark", "quina"], uses: ["fever", "malaria"], region: "Andes",
    compounds: [{ name: "Quinine", formula: "C20H24N2O2", target: "Heme polymerase", activity: "Antimalarial", score: 0.95 }] },
  { id: "yew", common: "Pacific Yew", latin: "Taxus brevifolia", aliases: ["yew", "taxus"], uses: ["tumor", "ulcer"], region: "North America",
    compounds: [{ name: "Paclitaxel", formula: "C47H51NO14", target: "Microtubules", activity: "Antineoplastic", score: 0.96 }] },
  { id: "ginger", common: "Ginger", latin: "Zingiber officinale", aliases: ["ginger", "zingiber"], uses: ["nausea", "digestion", "inflammation"], region: "South Asia",
    compounds: [{ name: "6-Gingerol", formula: "C17H26O4", target: "TRPV1 / 5-HT3", activity: "Antiemetic", score: 0.78 }] },
  { id: "ephedra", common: "Ma Huang", latin: "Ephedra sinica", aliases: ["ephedra", "ma huang"], uses: ["asthma", "cough", "cold"], region: "China",
    compounds: [{ name: "Ephedrine", formula: "C10H15NO", target: "Adrenergic receptors", activity: "Bronchodilator", score: 0.92 }] },
];

export const ALL_COMPOUNDS = PLANTS.flatMap((p) => p.compounds.map((c) => ({ ...c, plant: p })));

export type Finding = { plant: Plant; matchedTerms: string[]; ailments: string[]; snippet: string };

export function decodeText(text: string): Finding[] {
  const lower = text.toLowerCase();
  const out: Finding[] = [];
  for (const plant of PLANTS) {
    const terms = plant.aliases.filter((a) => lower.includes(a));
    if (!terms.length) continue;
    const ailments = plant.uses.filter((u) => lower.includes(u));
    const first = terms[0] ?? "";
    const idx = lower.indexOf(first);
    const start = Math.max(0, idx - 60);
    const snippet = (start > 0 ? "…" : "") + text.slice(start, idx + first.length + 80).trim() + "…";
    out.push({ plant, matchedTerms: terms, ailments, snippet });
  }
  return out;
}

export const SAMPLE_TEXT = `From the herbal of an apothecary, anno 1785: For the dropsy and swelling of the legs, a tea of foxglove leaves is given in small measure, for the heart grows strong but much may kill. For the ague and fever, the bark of the willow is boiled and drunk thrice daily; the Jesuit's bark also serves where the willow fails. Against the cough and to bring sleep, a syrup of the poppy is prepared. Ginger root, chewed, settles nausea at sea.`;

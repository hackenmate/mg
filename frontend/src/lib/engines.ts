/**
 * Motores de IA de MG VirtualFit — port TypeScript (modo nube).
 *
 * Réplica exacta de los stubs deterministas del backend Python
 * (backend/app/engines/*). En el modo Firebase estos motores se ejecutan en
 * el cliente; cuando lleguen las implementaciones reales (MediaPipe, modelos
 * ML, LLM) se moverán a Cloud Functions o a un servicio dedicado.
 */

import type { Product } from "@/lib/types";

export type Measurements = Record<string, number | string>;

// ── Recomendación de talla ────────────────────────────────────────────────

export const SIZE_CHART: Record<string, number> = {
  XS: 84,
  S: 90,
  M: 96,
  L: 104,
  XL: 112,
  XXL: 120,
};

export function recommendSize(measurements: Measurements, product: Product) {
  const pecho = Number(measurements["pecho_cm"]) || 96;
  const fit = product.fit ?? "regular";
  const adjusted = pecho + (fit === "slim" ? 4 : fit === "oversize" ? -4 : 0);

  const available = product.sizes.filter((s) => s in SIZE_CHART);
  const pool = available.length ? available : Object.keys(SIZE_CHART);
  const best = pool.reduce((a, b) =>
    Math.abs(SIZE_CHART[b] - adjusted) < Math.abs(SIZE_CHART[a] - adjusted) ? b : a
  );
  const deviation = Math.abs(SIZE_CHART[best] - adjusted);
  const confidence = Math.round(Math.max(0.6, 0.98 - deviation * 0.015) * 100) / 100;

  const reasons = [
    `Medida de pecho del avatar: ${pecho} cm`,
    `Corte del producto: ${fit}`,
    "Calibración de tallas de la marca MG",
  ];
  if (deviation > 6) reasons.push("Tu medida queda entre dos tallas; revisa el análisis de ajuste");

  return { recommended_size: best, confidence, reasons };
}

// ── Análisis de ajuste ────────────────────────────────────────────────────

const ZONES = ["pecho", "hombros", "mangas", "cintura", "largo"] as const;
const ZONE_OFFSETS: Record<string, number> = { pecho: 0, hombros: 1, mangas: 3, cintura: -1, largo: 2 };

export function analyzeFit(measurements: Measurements, product: Product, size: string) {
  const target = SIZE_CHART[size] ?? 96;
  const pecho = Number(measurements["pecho_cm"]) || 96;
  const delta = target - pecho;

  const analysis = ZONES.map((zone) => {
    const d = delta + ZONE_OFFSETS[zone];
    if (d >= -3 && d <= 5) {
      return { zone, rating: "perfecto", detail: "Ajuste ideal para tu cuerpo" };
    }
    if (d > 5) {
      return { zone, rating: "holgado", detail: `Queda ${Math.abs(Math.round(d))} cm holgado aprox.` };
    }
    return { zone, rating: "ajustado", detail: `Queda ${Math.abs(Math.round(d))} cm ajustado aprox.` };
  });

  const perfect = analysis.filter((a) => a.rating === "perfecto").length;
  const comfort = Math.round((0.6 + (0.4 * perfect) / ZONES.length) * 100) / 100;
  return { analysis, comfort };
}

// ── Simulación de tela ────────────────────────────────────────────────────

const FABRIC_PRESETS: Record<string, Record<string, number>> = {
  algodon: { stiffness: 0.55, weight: 0.4, elasticity: 0.25, wrinkle: 0.6 },
  denim: { stiffness: 0.85, weight: 0.8, elasticity: 0.1, wrinkle: 0.3 },
  lana: { stiffness: 0.6, weight: 0.7, elasticity: 0.3, wrinkle: 0.4 },
  seda: { stiffness: 0.2, weight: 0.2, elasticity: 0.35, wrinkle: 0.8 },
  poliester: { stiffness: 0.45, weight: 0.35, elasticity: 0.5, wrinkle: 0.35 },
  cuero: { stiffness: 0.95, weight: 0.9, elasticity: 0.05, wrinkle: 0.15 },
};

export function simulationParams(product: Product) {
  const fabricType = product.fabric?.tipo ?? "algodon";
  const preset = FABRIC_PRESETS[fabricType] ?? FABRIC_PRESETS.algodon;
  return {
    fabric_type: fabricType,
    ...preset,
    gravity: 9.81,
    collision_detection: true,
    wind: 0.0,
  };
}

// ── Escaneo corporal ──────────────────────────────────────────────────────

export function extractMeasurements(
  captures: { pose: string; image_base64: string }[],
  heightCm: number | null,
  sex: string
): Measurements {
  if (!captures.length) throw new Error("Se requiere al menos una captura para el escaneo");

  // Semilla determinista a partir del contenido de las capturas (djb2)
  const material = captures.map((c) => c.pose + c.image_base64.slice(0, 64)).join("");
  let seed = 5381;
  for (let i = 0; i < material.length; i++) {
    seed = ((seed * 33) ^ material.charCodeAt(i)) >>> 0;
  }

  const vary = (base: number, spread: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return Math.round((base + (seed / 2 ** 31 - 0.5) * 2 * spread) * 10) / 10;
  };

  const fem = sex === "femenino";
  const baseAltura = fem ? 162 : 175;
  const altura = heightCm ?? vary(baseAltura, 10);
  const factor = altura / baseAltura;

  const proportions: Record<string, [number, number]> = {
    ancho_hombros_cm: [fem ? 39 : 45.5, 2.5],
    pecho_cm: [fem ? 90 : 98, 7],
    cintura_cm: [fem ? 72 : 86, 7],
    cadera_cm: [fem ? 100 : 97, 6],
    largo_brazo_cm: [fem ? 56 : 61, 3],
    largo_pierna_cm: [fem ? 76 : 82, 4],
    cuello_cm: [fem ? 33 : 38.5, 2],
    peso_estimado_kg: [fem ? 60 : 76, 9],
  };

  const shapes = fem
    ? ["reloj de arena", "triangular", "rectangular", "ovalada"]
    : ["rectangular", "trapecio", "triangular invertida", "ovalada"];

  const result: Measurements = {
    sexo: sex,
    altura_cm: Math.round(altura * 10) / 10,
  };
  for (const [key, [base, spread]] of Object.entries(proportions)) {
    result[key] = vary(base * factor, spread);
  }
  result["forma_corporal"] = shapes[seed % 4];
  result["postura"] = "natural";
  result["capturas_procesadas"] = captures.length;
  return result;
}

export function generateAvatarMesh(m: Measurements): string {
  const altura = m["altura_cm"] ?? 170;
  const pecho = m["pecho_cm"] ?? 96;
  const cadera = m["cadera_cm"] ?? 98;
  return `stub://avatar-mesh?altura=${altura}&pecho=${pecho}&cadera=${cadera}`;
}

// ── Predicción de devoluciones ────────────────────────────────────────────

export function predictReturnRisk(
  measurements: Measurements | null,
  items: { size: string; product: Product }[]
) {
  if (!items.length) return { risk: "desconocido", confidence: 0, reasons: [] };

  if (!measurements) {
    return {
      risk: "medio",
      confidence: 0.55,
      reasons: ["Sin avatar escaneado no podemos validar el ajuste de las tallas"],
    };
  }

  const mismatches = items.filter(
    (i) => i.size !== recommendSize(measurements, i.product).recommended_size
  ).length;
  const ratio = mismatches / items.length;

  if (ratio === 0) {
    return {
      risk: "bajo",
      confidence: 0.97,
      reasons: ["Todas las tallas coinciden con la recomendación de tu avatar", "Ajuste excelente"],
    };
  }
  if (ratio < 0.5) {
    return {
      risk: "medio",
      confidence: 0.8,
      reasons: [`${mismatches} artículo(s) difieren de la talla recomendada`],
    };
  }
  return {
    risk: "alto",
    confidence: 0.85,
    reasons: ["La mayoría de las tallas elegidas no coinciden con tu avatar; revisa antes de comprar"],
  };
}

// ── Estilista IA ──────────────────────────────────────────────────────────

const KEYWORD_CATEGORY: Record<string, string> = {
  zapato: "zapatos",
  calzado: "zapatos",
  pantalon: "pantalones",
  pantalón: "pantalones",
  jean: "pantalones",
  camisa: "camisas",
  camiseta: "camisetas",
  chaqueta: "chaquetas",
  vestido: "vestidos",
  formal: "formal",
  negocio: "formal",
  casual: "casual",
  deport: "deportivo",
  accesorio: "accesorios",
};

export function stylistChat(products: Product[], message: string) {
  const text = message.toLowerCase();

  const category = Object.entries(KEYWORD_CATEGORY).find(([kw]) => text.includes(kw))?.[1] ?? null;

  let budget: number | null = null;
  for (const token of text.replace(/\$/g, " ").split(/\s+/)) {
    if (/^\d+$/.test(token)) {
      budget = Number(token);
      break;
    }
  }

  let pool = products.filter((p) => p.stock > 0);
  if (category) pool = pool.filter((p) => p.category === category);
  if (budget !== null) pool = pool.filter((p) => p.price <= budget!);
  const selection = pool.slice(0, 4);

  let reply: string;
  if (selection.length) {
    const names = selection.map((p) => p.name).join(", ");
    reply = `¡Claro! Te recomiendo estas opciones: ${names}. Pruébalas en tu avatar para ver cómo te quedan.`;
  } else if (category || budget !== null) {
    reply =
      "No encontré productos que cumplan ese criterio ahora mismo. ¿Quieres que busque en otra categoría o rango de precio?";
  } else {
    reply =
      "Soy tu asistente de moda MG. Puedo recomendarte outfits, combinar colores o buscar por presupuesto. " +
      "Por ejemplo: «Muéstrame ropa casual» o «Sugiere zapatos por menos de 80».";
  }

  return { reply, suggested_product_ids: selection.map((p) => p.id) };
}

// ── Recomendaciones ───────────────────────────────────────────────────────

export function recommendProducts(
  products: Product[],
  preferredCategories: string[],
  limit: number
): Product[] {
  const inStock = products.filter((p) => p.stock > 0);
  const sorted = [...inStock].sort((a, b) => {
    if (preferredCategories.length) {
      const aPref = preferredCategories.includes(a.category) ? 1 : 0;
      const bPref = preferredCategories.includes(b.category) ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
    }
    return Number(b.id) - Number(a.id);
  });
  return sorted.slice(0, limit);
}

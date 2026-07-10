/**
 * Escaneo corporal REAL con MediaPipe Pose Landmarker (visión por computador).
 *
 * Detecta 33 puntos anatómicos (BlazePose) sobre el fotograma de la cámara,
 * valida que la persona esté completa en el encuadre y deriva medidas
 * corporales reales escalando los píxeles con la altura declarada. También
 * muestrea el tono de piel del rostro para el renderizado del avatar.
 *
 * El runtime WASM se sirve localmente (public/mediapipe/wasm) y el modelo
 * .task se descarga del CDN oficial de Google. Si el motor no puede cargarse
 * (sin conexión), el escaneo cae al modo estimado (stub determinista).
 */

import type { Measurements } from "@/lib/engines";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

// Índices BlazePose
const NOSE = 0;
const EAR_L = 7;
const EAR_R = 8;
const SHOULDER_L = 11;
const SHOULDER_R = 12;
const ELBOW_L = 13;
const WRIST_L = 15;
const HIP_L = 23;
const HIP_R = 24;
const KNEE_L = 25;
const ANKLE_L = 27;
const ANKLE_R = 28;

interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface CaptureAnalysis {
  pose: string;
  image_base64: string;
  landmarks: Landmark[];
  pixelWidth: number;
  pixelHeight: number;
  skinTone: string | null;
}

type Landmarker = {
  detect: (image: HTMLCanvasElement) => { landmarks: Landmark[][] };
};

let landmarkerPromise: Promise<Landmarker | null> | null = null;

/** Carga perezosa del motor (una sola vez). Devuelve null si no hay soporte/red. */
export function loadPoseEngine(): Promise<Landmarker | null> {
  landmarkerPromise ??= (async () => {
    try {
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const create = (delegate: "GPU" | "CPU") =>
        PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: "IMAGE",
          numPoses: 1,
        });
      try {
        return (await create("GPU")) as unknown as Landmarker;
      } catch {
        return (await create("CPU")) as unknown as Landmarker;
      }
    } catch {
      return null;
    }
  })();
  return landmarkerPromise;
}

// Umbral tolerante: preferimos capturar con datos parciales antes que frustrar
const visible = (l: Landmark | undefined) => (l?.visibility ?? 0) > 0.35;

export interface Framing {
  person: boolean;
  fullBody: boolean;
  engineMissing: boolean;
}

/**
 * Detección rápida y ligera para el bucle automático (fotograma reducido).
 * Solo responde "¿hay alguien?" — nunca bloquea el escaneo.
 */
export async function quickDetect(video: HTMLVideoElement): Promise<Framing> {
  const engine = await loadPoseEngine();
  if (!engine) return { person: true, fullBody: false, engineMissing: true };
  try {
    const canvas = document.createElement("canvas");
    const w = 192;
    canvas.width = w;
    canvas.height = Math.round((w * (video.videoHeight || 480)) / (video.videoWidth || 640));
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const landmarks = engine.detect(canvas).landmarks?.[0] ?? [];
    const person =
      landmarks.length > 0 &&
      (visible(landmarks[NOSE]) || visible(landmarks[SHOULDER_L]) || visible(landmarks[SHOULDER_R]));
    const fullBody = person && (visible(landmarks[ANKLE_L]) || visible(landmarks[ANKLE_R]));
    return { person, fullBody, engineMissing: false };
  } catch {
    return { person: true, fullBody: false, engineMissing: true };
  }
}

/**
 * Captura y analiza el fotograma actual. Nunca rechaza: si no hay landmarks,
 * la captura queda en modo estimado y el flujo continúa.
 */
export async function analyzeFrame(video: HTMLVideoElement, poseKey: string): Promise<CaptureAnalysis> {
  const engine = await loadPoseEngine();

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { pose: poseKey, image_base64: "", landmarks: [], pixelWidth: 0, pixelHeight: 0, skinTone: null };
  }
  ctx.drawImage(video, 0, 0);

  // Miniatura ligera para el payload (no se almacenan imágenes completas)
  const thumb = document.createElement("canvas");
  thumb.width = 160;
  thumb.height = Math.round((160 * canvas.height) / canvas.width);
  thumb.getContext("2d")?.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  const image_base64 = thumb.toDataURL("image/jpeg", 0.6);

  let landmarks: Landmark[] = [];
  if (engine) {
    try {
      landmarks = engine.detect(canvas).landmarks?.[0] ?? [];
    } catch {
      landmarks = [];
    }
  }

  return {
    pose: poseKey,
    image_base64,
    landmarks,
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    skinTone: landmarks.length ? sampleSkinTone(ctx, landmarks, canvas.width, canvas.height) : null,
  };
}

/** Muestrea el tono de piel promedio en la zona de la mejilla/nariz. */
function sampleSkinTone(
  ctx: CanvasRenderingContext2D,
  landmarks: Landmark[],
  w: number,
  h: number
): string | null {
  try {
    const nose = landmarks[NOSE];
    const px = Math.round(nose.x * w);
    const py = Math.round(nose.y * h);
    const size = Math.max(4, Math.round(w * 0.015));
    const data = ctx.getImageData(px - size / 2, py - size / 2, size, size).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n++;
    }
    if (!n) return null;
    const hex = (v: number) => Math.round(v / n).toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  } catch {
    return null;
  }
}

/**
 * Deriva medidas corporales reales a partir de los landmarks de la captura
 * frontal, escalando con la altura declarada (antropometría estándar).
 */
export function computeRealMeasurements(
  front: CaptureAnalysis,
  heightCm: number | null,
  sex: string
): Measurements | null {
  const L = front.landmarks;
  if (!L?.length) return null;

  const fem = sex === "femenino";
  const altura = heightCm ?? (fem ? 162 : 175);
  const factor = altura / (fem ? 162 : 175);

  const vis = (i: number) => (L[i]?.visibility ?? 0) > 0.35;
  const px = (i: number) => ({ x: L[i].x * front.pixelWidth, y: L[i].y * front.pixelHeight });
  const dist = (a: number, b: number) => {
    const pa = px(a);
    const pb = px(b);
    return Math.hypot(pa.x - pb.x, pa.y - pb.y);
  };
  const midY = (a: number, b: number) =>
    vis(a) && vis(b) ? (px(a).y + px(b).y) / 2 : vis(a) ? px(a).y : px(b).y;

  // Escala cm/píxel con el mejor tramo disponible (tolerante a cuerpo parcial):
  // nariz≈93%H, cadera≈53%H, tobillos≈4%H, hombros≈82%H
  let scale: number | null = null;
  const noseY = vis(NOSE) ? px(NOSE).y : null;
  if (noseY !== null && (vis(ANKLE_L) || vis(ANKLE_R))) {
    scale = (altura * 0.89) / Math.max(1, midY(ANKLE_L, ANKLE_R) - noseY);
  } else if (noseY !== null && (vis(HIP_L) || vis(HIP_R))) {
    scale = (altura * 0.4) / Math.max(1, midY(HIP_L, HIP_R) - noseY);
  } else if ((vis(SHOULDER_L) || vis(SHOULDER_R)) && (vis(HIP_L) || vis(HIP_R))) {
    scale = (altura * 0.29) / Math.max(1, midY(HIP_L, HIP_R) - midY(SHOULDER_L, SHOULDER_R));
  }
  if (scale === null || scale <= 0 || !Number.isFinite(scale)) return null;

  const round1 = (v: number) => Math.round(v * 10) / 10;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

  // Circunferencias estimadas por perímetro elíptico (Ramanujan) con
  // profundidad antropométrica típica (≈72% del ancho)
  const ellipse = (widthCm: number) => {
    const a = widthCm / 2;
    const b = a * 0.72;
    return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  };

  // Cada medida usa landmarks si están visibles; si no, el estándar
  // antropométrico por sexo escalado a la altura
  const shoulderJoint =
    vis(SHOULDER_L) && vis(SHOULDER_R) ? dist(SHOULDER_L, SHOULDER_R) * scale : (fem ? 34 : 40) * factor;
  const hipJoint = vis(HIP_L) && vis(HIP_R) ? dist(HIP_L, HIP_R) * scale : (fem ? 24 : 22) * factor;
  const earWidth = vis(EAR_L) && vis(EAR_R) ? dist(EAR_L, EAR_R) * scale : 14 * factor;

  const anchoHombros = clamp(shoulderJoint * 1.12, 30, 65);
  const anchoCadera = clamp(hipJoint * 1.55, 25, 70);
  const pecho = clamp(ellipse(shoulderJoint * 0.95), 70, 140);
  const cadera = clamp(ellipse(anchoCadera), 75, 150);
  const cintura = clamp(pecho * (fem ? 0.8 : 0.88), 55, 130);

  const brazo =
    vis(SHOULDER_L) && vis(ELBOW_L) && vis(WRIST_L)
      ? clamp((dist(SHOULDER_L, ELBOW_L) + dist(ELBOW_L, WRIST_L)) * scale, 40, 80)
      : round1((fem ? 56 : 61) * factor);
  const pierna =
    vis(HIP_L) && vis(KNEE_L) && vis(ANKLE_L)
      ? clamp((dist(HIP_L, KNEE_L) + dist(KNEE_L, ANKLE_L)) * scale, 55, 110)
      : round1((fem ? 76 : 82) * factor);
  const cuello = clamp(earWidth * Math.PI * 0.85, 25, 50);
  // Estimación de peso por volumen aproximado (regresión simple)
  const peso = clamp(((pecho + cadera) / 2) * altura * 0.0047, 35, 160);

  const measurements: Measurements = {
    sexo: sex,
    metodo: "mediapipe",
    altura_cm: round1(altura),
    ancho_hombros_cm: round1(anchoHombros),
    pecho_cm: round1(pecho),
    cintura_cm: round1(cintura),
    cadera_cm: round1(cadera),
    largo_brazo_cm: round1(brazo),
    largo_pierna_cm: round1(pierna),
    cuello_cm: round1(cuello),
    peso_estimado_kg: round1(peso),
    forma_corporal:
      cintura / cadera < 0.75 ? "reloj de arena" : cintura / cadera < 0.85 ? "triangular" : "rectangular",
    postura: "natural",
    capturas_procesadas: 4,
  };
  if (front.skinTone) measurements["tono_piel"] = front.skinTone;
  return measurements;
}

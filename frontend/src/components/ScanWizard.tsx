"use client";

/**
 * Asistente de escaneo corporal MANOS LIBRES.
 *
 * El cliente configura sexo y altura una sola vez, pulsa «Comenzar» y se
 * aleja: la visión IA (MediaPipe) lo detecta automáticamente, anuncia cada
 * pose por voz, cuenta 3-2-1 en pantalla grande y captura sola las 4 poses,
 * dejando tiempo para girar entre una y otra. Al terminar genera el avatar
 * sin tocar nada.
 *
 * Filosofía tolerante: si la detección no encuentra a la persona en unos
 * segundos, captura igualmente y usa la mejor estimación disponible.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  analyzeFrame,
  computeRealMeasurements,
  loadPoseEngine,
  quickDetect,
  type CaptureAnalysis,
} from "@/lib/poseScan";
import type { Avatar } from "@/lib/types";

const POSES = [
  { key: "frente", label: "Frente", voice: "Ponte de frente a la cámara, de cuerpo completo" },
  { key: "derecha", label: "Perfil derecho", voice: "Ahora gira mostrando tu lado derecho" },
  { key: "espalda", label: "Espalda", voice: "Ahora date la vuelta, de espaldas" },
  { key: "izquierda", label: "Perfil izquierdo", voice: "Por último, tu lado izquierdo" },
];

const SEXES = [
  { key: "femenino", label: "Femenino", icon: "👩", detail: "Silueta, peinado y tallas femeninas" },
  { key: "masculino", label: "Masculino", icon: "👨", detail: "Silueta, peinado y tallas masculinas" },
];

const SEARCH_TIMEOUT_MS = 8000; // tras esto capturamos igual (modo tolerante)

function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "es-ES";
    u.rate = 1.05;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* sin soporte de voz: la UI en pantalla es suficiente */
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function ScanWizard({ onComplete }: { onComplete: (avatar: Avatar) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [phase, setPhase] = useState<"setup" | "scan" | "sending">("setup");
  const [sexo, setSexo] = useState<string>("femenino");
  const [heightCm, setHeightCm] = useState<string>("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [engineStatus, setEngineStatus] = useState<"cargando" | "listo" | "no-disponible">("cargando");

  const [step, setStep] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Precarga del motor de visión desde el primer momento
  useEffect(() => {
    loadPoseEngine().then((engine) => setEngineStatus(engine ? "listo" : "no-disponible"));
  }, []);

  // Cámara activa durante configuración y escaneo (así el cliente se ve y se acomoda)
  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { width: 640, height: 480 } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() =>
        setCameraError(
          "No se pudo acceder a la cámara. Revisa los permisos del navegador e inténtalo de nuevo."
        )
      );
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const submit = useCallback(
    async (captures: CaptureAnalysis[]) => {
      setPhase("sending");
      setStatusMsg("Generando tu avatar...");
      speak("Escaneo completo. Generando tu avatar");
      try {
        const front = captures.find((c) => c.pose === "frente");
        const measurements = front
          ? computeRealMeasurements(front, heightCm ? Number(heightCm) : null, sexo)
          : null;

        const avatar = await api.post<Avatar>("/api/avatars/scan", {
          captures: captures.map((c) => ({ pose: c.pose, image_base64: c.image_base64 })),
          height_cm: heightCm ? Number(heightCm) : null,
          sex: sexo,
          measurements,
        });
        onComplete(avatar);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al procesar el escaneo");
        setPhase("setup");
      }
    },
    [heightCm, sexo, onComplete]
  );

  // ── Bucle automático del escaneo ──
  useEffect(() => {
    if (phase !== "scan") return;
    let cancelled = false;
    const captures: CaptureAnalysis[] = [];

    (async () => {
      for (let i = 0; i < POSES.length && !cancelled; i++) {
        setStep(i);
        setStatusMsg(POSES[i].voice);
        speak(POSES[i].voice);
        // Tiempo para colocarse / girar
        await sleep(i === 0 ? 2500 : 3500);
        if (cancelled) return;

        // Búsqueda tolerante: en cuanto te ve (o pasa el tiempo), continúa
        setStatusMsg("Buscándote en la cámara...");
        const t0 = Date.now();
        while (!cancelled && Date.now() - t0 < SEARCH_TIMEOUT_MS) {
          const video = videoRef.current;
          if (video) {
            const framing = await quickDetect(video);
            if (framing.person || framing.engineMissing) break;
          }
          await sleep(400);
        }
        if (cancelled) return;

        // Cuenta regresiva grande y hablada
        setStatusMsg(`Mantén la pose: ${POSES[i].label}`);
        for (let c = 3; c > 0 && !cancelled; c--) {
          setCountdown(c);
          speak(String(c));
          await sleep(900);
        }
        setCountdown(null);
        if (cancelled) return;

        // Captura automática
        const video = videoRef.current;
        if (video) {
          captures.push(await analyzeFrame(video, POSES[i].key));
          setFlash(true);
          setTimeout(() => setFlash(false), 250);
          speak("Listo");
          await sleep(500);
        }
      }
      if (!cancelled) await submit(captures);
    })();

    return () => {
      cancelled = true;
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* sin soporte */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (cameraError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-600">{cameraError}</div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Vista de cámara con overlays */}
      <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-navy shadow-sm">
        <video ref={videoRef} autoPlay playsInline muted className="h-full min-h-72 w-full object-cover" />
        {flash && <div className="absolute inset-0 bg-white/80" />}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[10rem] font-bold text-white drop-shadow-lg">{countdown}</span>
          </div>
        )}
        <span
          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-medium ${
            engineStatus === "listo"
              ? "bg-emerald-500/90 text-white"
              : engineStatus === "cargando"
                ? "bg-white/80 text-navy"
                : "bg-amber-400/90 text-navy"
          }`}
        >
          {engineStatus === "listo"
            ? "● Visión IA activa (MediaPipe)"
            : engineStatus === "cargando"
              ? "Cargando visión IA..."
              : "Visión IA no disponible — modo estimado"}
        </span>
        {phase === "scan" && (
          <div className="absolute inset-x-0 bottom-0 bg-navy/70 p-3 text-center text-sm font-medium text-white">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Panel derecho */}
      <div className="flex flex-col justify-center gap-4">
        {phase === "setup" && (
          <>
            <h2 className="text-2xl font-bold text-navy">Escaneo automático</h2>
            <p className="text-zinc-500">
              Configura una vez, pulsa comenzar y aléjate 2–3 metros: la IA te guiará por voz y
              capturará las 4 poses sola, sin que toques nada.
            </p>

            <div className="grid grid-cols-2 gap-3">
              {SEXES.map((s) => (
                <button
                  key={s.key}
                  onClick={() => setSexo(s.key)}
                  className={`rounded-2xl border p-4 text-center transition ${
                    sexo === s.key
                      ? "border-blush-400 bg-blush-50 shadow-sm"
                      : "border-zinc-200 bg-white hover:border-blush-300"
                  }`}
                >
                  <div className="text-3xl">{s.icon}</div>
                  <p className="mt-1 font-semibold text-navy">{s.label}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">{s.detail}</p>
                </button>
              ))}
            </div>

            <label className="text-sm text-zinc-500">
              Altura (cm, opcional — mejora la precisión de las medidas):
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="p. ej. 172"
                className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-navy focus:border-blush-400 focus:outline-none"
              />
            </label>

            <button
              onClick={() => {
                setError(null);
                setPhase("scan");
              }}
              className="rounded-full bg-blush-400 px-6 py-3 font-semibold text-white transition hover:bg-blush-500"
            >
              ▶ Comenzar escaneo automático
            </button>
            {error && <p className="text-sm text-red-500">{error}</p>}
          </>
        )}

        {phase === "scan" && (
          <>
            <div className="flex gap-2">
              {POSES.map((pose, i) => (
                <span
                  key={pose.key}
                  className={`h-2 flex-1 rounded-full ${
                    i < step ? "bg-blush-400" : i === step ? "bg-blush-200" : "bg-zinc-200"
                  }`}
                />
              ))}
            </div>
            <h2 className="text-2xl font-bold text-navy">
              Pose {step + 1} de {POSES.length}: {POSES[step].label}
            </h2>
            <p className="text-zinc-500">
              Sigue las instrucciones de voz. La captura es automática — no necesitas tocar nada.
            </p>
            <button
              onClick={() => setPhase("setup")}
              className="w-fit rounded-full border border-zinc-300 px-5 py-2 text-sm text-zinc-600 hover:border-navy"
            >
              Cancelar
            </button>
          </>
        )}

        {phase === "sending" && (
          <>
            <h2 className="text-2xl font-bold text-navy">¡Escaneo completo! 🎉</h2>
            <p className="text-zinc-500">Generando tu avatar con tus medidas reales...</p>
          </>
        )}
      </div>
    </div>
  );
}

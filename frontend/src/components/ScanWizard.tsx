"use client";

/**
 * Asistente de escaneo corporal guiado por cámara.
 *
 * Captura 4 poses (frente, espalda, izquierda, derecha) con la cámara del
 * dispositivo y las envía al motor de escaneo del backend. La detección de
 * pose en vivo (MediaPipe) llegará en la siguiente fase; por ahora el
 * usuario captura manualmente cada pose siguiendo las instrucciones.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Avatar } from "@/lib/types";

const POSES = [
  { key: "frente", label: "Frente", hint: "Colócate de frente a la cámara, brazos ligeramente separados." },
  { key: "espalda", label: "Espalda", hint: "Gira y da la espalda a la cámara." },
  { key: "izquierda", label: "Lado izquierdo", hint: "Gira 90° mostrando tu perfil izquierdo." },
  { key: "derecha", label: "Lado derecho", hint: "Gira 90° mostrando tu perfil derecho." },
];

type Capture = { pose: string; image_base64: string };

const SEXES = [
  { key: "femenino", label: "Femenino", icon: "👩", detail: "Silueta, peinado y tallas femeninas" },
  { key: "masculino", label: "Masculino", icon: "👨", detail: "Silueta, peinado y tallas masculinas" },
];

export default function ScanWizard({ onComplete }: { onComplete: (avatar: Avatar) => void }) {
  const [sexo, setSexo] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [heightCm, setHeightCm] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sexo) return;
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
  }, [sexo]);

  const capturePose = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const image = canvas.toDataURL("image/jpeg", 0.8);
    setCaptures((prev) => [...prev, { pose: POSES[step].key, image_base64: image }]);
    setStep((s) => s + 1);
  }, [step]);

  const submit = useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      const avatar = await api.post<Avatar>("/api/avatars/scan", {
        captures,
        height_cm: heightCm ? Number(heightCm) : null,
        sex: sexo ?? "masculino",
      });
      onComplete(avatar);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al procesar el escaneo");
    } finally {
      setSending(false);
    }
  }, [captures, heightCm, onComplete]);

  if (!sexo) {
    return (
      <div className="mx-auto max-w-xl">
        <h2 className="text-center text-2xl font-bold text-navy">¿Cómo es tu avatar?</h2>
        <p className="mt-2 text-center text-zinc-500">
          Elegimos la silueta y la tabla de tallas adecuada para ti.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {SEXES.map((s) => (
            <button
              key={s.key}
              onClick={() => setSexo(s.key)}
              className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-sm transition hover:border-blush-400 hover:shadow-md"
            >
              <div className="text-5xl">{s.icon}</div>
              <p className="mt-3 text-lg font-semibold text-navy">{s.label}</p>
              <p className="mt-1 text-xs text-zinc-400">{s.detail}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (cameraError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-600">
        {cameraError}
      </div>
    );
  }

  const done = step >= POSES.length;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-navy shadow-sm">
        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
      </div>

      <div className="flex flex-col justify-center gap-4">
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

        {!done ? (
          <>
            <h2 className="text-2xl font-bold text-navy">
              Paso {step + 1} de {POSES.length}: {POSES[step].label}
            </h2>
            <p className="text-zinc-500">{POSES[step].hint}</p>
            <button
              onClick={capturePose}
              className="rounded-full bg-blush-400 px-6 py-3 font-semibold text-white transition hover:bg-blush-500"
            >
              Capturar {POSES[step].label.toLowerCase()}
            </button>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-navy">¡Capturas completas! 🎉</h2>
            <label className="text-sm text-zinc-500">
              Altura (cm, opcional — mejora la precisión):
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="p. ej. 172"
                className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-navy focus:border-blush-400 focus:outline-none"
              />
            </label>
            <button
              onClick={submit}
              disabled={sending}
              className="rounded-full bg-blush-400 px-6 py-3 font-semibold text-white transition hover:bg-blush-500 disabled:opacity-50"
            >
              {sending ? "Generando tu avatar..." : "Generar mi avatar"}
            </button>
            {error && <p className="text-sm text-red-500">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

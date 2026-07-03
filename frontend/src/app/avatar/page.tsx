"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import ScanWizard from "@/components/ScanWizard";
import { api, getToken } from "@/lib/api";
import type { Avatar } from "@/lib/types";

const AvatarViewer = dynamic(() => import("@/components/AvatarViewer"), { ssr: false });

const MODES = [
  { key: "realista", label: "Realista" },
  { key: "minimalista", label: "Minimalista" },
  { key: "estilizado", label: "Estilizado" },
  { key: "privacidad", label: "Privacidad" },
];

const MEASUREMENT_LABELS: Record<string, string> = {
  sexo: "Sexo",
  altura_cm: "Altura",
  ancho_hombros_cm: "Hombros",
  pecho_cm: "Pecho",
  cintura_cm: "Cintura",
  cadera_cm: "Cadera",
  largo_brazo_cm: "Largo de brazo",
  largo_pierna_cm: "Largo de pierna",
  cuello_cm: "Cuello",
  peso_estimado_kg: "Peso estimado",
  forma_corporal: "Forma corporal",
};

export default function AvatarPage() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    setLoggedIn(Boolean(token));
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<Avatar>("/api/avatars/me")
      .then(setAvatar)
      .catch(() => setAvatar(null))
      .finally(() => setLoading(false));
  }, []);

  const changeMode = async (mode: string) => {
    if (!avatar) return;
    const updated = await api.patch<Avatar>("/api/avatars/me", { display_mode: mode });
    setAvatar(updated);
  };

  const deleteAvatar = async () => {
    if (!confirm("¿Eliminar tu avatar y todos sus datos? Esta acción no se puede deshacer.")) return;
    await api.delete("/api/avatars/me");
    setAvatar(null);
  };

  if (loading) return <p className="text-zinc-500">Cargando...</p>;

  if (!loggedIn) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
        <div className="text-5xl">🧍</div>
        <h1 className="mt-4 text-3xl font-bold text-navy">Tu avatar te espera</h1>
        <p className="mt-3 text-zinc-500">
          Inicia sesión para crear tu identidad digital y empezar a probarte ropa.
        </p>
        <Link
          href="/cuenta"
          className="mt-6 inline-block rounded-full bg-blush-400 px-8 py-3 font-semibold text-white hover:bg-blush-500"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  if (scanning || !avatar) {
    return (
      <div>
        <h1 className="mb-2 text-3xl font-bold text-navy">Escaneo corporal</h1>
        <p className="mb-8 text-zinc-500">
          Necesitamos 4 capturas para generar tu avatar 3D. Tus imágenes se procesan de forma
          segura y no se almacenan sin tu consentimiento.
        </p>
        <ScanWizard
          onComplete={(a) => {
            setAvatar(a);
            setScanning(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <AvatarViewer avatar={avatar} product={null} />
        <div className="mt-4 flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => changeMode(m.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                avatar.display_mode === m.key
                  ? "bg-navy text-white"
                  : "border border-zinc-300 bg-white text-zinc-600 hover:border-navy"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h1 className="text-3xl font-bold text-navy">Mi avatar</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Versión {avatar.version} · Token seguro: {avatar.token.slice(0, 12)}…
        </p>

        <h2 className="mt-6 font-semibold text-navy">Medidas detectadas</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          {Object.entries(avatar.measurements)
            .filter(([k]) => MEASUREMENT_LABELS[k])
            .map(([k, v]) => (
              <div key={k} className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
                <dt className="text-xs text-zinc-400">{MEASUREMENT_LABELS[k]}</dt>
                <dd className="font-semibold text-navy">
                  {typeof v === "number"
                    ? `${v} ${k.endsWith("_kg") ? "kg" : "cm"}`
                    : String(v)}
                </dd>
              </div>
            ))}
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            onClick={() => setScanning(true)}
            className="rounded-full bg-blush-400 px-6 py-2.5 font-semibold text-white hover:bg-blush-500"
          >
            Volver a escanear
          </button>
          <Link
            href="/probador"
            className="rounded-full border border-navy px-6 py-2.5 font-semibold text-navy hover:bg-navy hover:text-white"
          >
            Ir al vestidor
          </Link>
          <button
            onClick={deleteAvatar}
            className="rounded-full border border-red-300 px-6 py-2.5 font-semibold text-red-500 hover:bg-red-50"
          >
            Eliminar avatar
          </button>
        </div>
      </div>
    </div>
  );
}

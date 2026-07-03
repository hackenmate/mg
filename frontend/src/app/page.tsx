"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProductCard from "@/components/ProductCard";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";

const STEPS = [
  { icon: "📷", title: "Escanea tu cuerpo", text: "La IA te guía con la cámara de tu dispositivo." },
  { icon: "🧍", title: "Obtén tu avatar 3D", text: "Un gemelo digital con tus medidas reales." },
  { icon: "👗", title: "Pruébate todo", text: "Cada prenda se ajusta a tu avatar al instante." },
  { icon: "🛍️", title: "Compra segura", text: "Tu talla ideal recomendada por IA, menos devoluciones." },
];

export default function HomePage() {
  const [recommended, setRecommended] = useState<Product[]>([]);
  const [apiOffline, setApiOffline] = useState(false);

  useEffect(() => {
    api
      .get<Product[]>("/api/recommendations?limit=4")
      .then(setRecommended)
      .catch(() => setApiOffline(true));
  }, []);

  return (
    <div className="space-y-16">
      <section className="rounded-3xl bg-gradient-to-br from-blush-100 via-white to-surface px-8 py-16 text-center shadow-sm">
        <p className="text-sm font-medium tracking-[0.25em] text-blush-500">MG STYLE CLOSET</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-bold leading-tight text-navy md:text-5xl">
          Tu armario virtual, <span className="text-blush-500">tu mejor elección</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-zinc-500">
          Pruébate ropa virtualmente con tu avatar 3D, descubre tu estilo y compra tus prendas
          favoritas con la talla perfecta recomendada por IA.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          <Link
            href="/avatar"
            className="rounded-full bg-blush-400 px-8 py-3 font-semibold text-white shadow-sm transition hover:bg-blush-500"
          >
            Crear mi avatar
          </Link>
          <Link
            href="/catalogo"
            className="rounded-full border border-navy px-8 py-3 font-semibold text-navy transition hover:bg-navy hover:text-white"
          >
            Ver tienda
          </Link>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-4">
        {STEPS.map((step) => (
          <div
            key={step.title}
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blush-100 text-2xl">
              {step.icon}
            </div>
            <h3 className="mt-3 font-semibold text-navy">{step.title}</h3>
            <p className="mt-1 text-sm text-zinc-500">{step.text}</p>
          </div>
        ))}
      </section>

      <section>
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="text-2xl font-bold text-navy">Outfits recomendados para ti</h2>
          <Link href="/catalogo" className="text-sm font-medium text-blush-500 hover:underline">
            Ver todo →
          </Link>
        </div>
        {apiOffline ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-700">
            El backend no está disponible. Arranca los servicios con <code>docker compose up</code>{" "}
            para ver el catálogo.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

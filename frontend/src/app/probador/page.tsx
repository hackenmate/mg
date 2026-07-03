"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, getToken } from "@/lib/api";
import type { Avatar, Product, TryOnResult } from "@/lib/types";

const AvatarViewer = dynamic(() => import("@/components/AvatarViewer"), { ssr: false });

const RATING_STYLE: Record<string, string> = {
  perfecto: "bg-mint/15 text-emerald-600",
  holgado: "bg-amber-100 text-amber-600",
  ajustado: "bg-blush-100 text-blush-600",
};

const RATING_LABEL: Record<string, string> = {
  perfecto: "Ajuste perfecto",
  holgado: "Holgado",
  ajustado: "Ajustado",
};

function ProbadorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [result, setResult] = useState<TryOnResult | null>(null);
  const [status, setStatus] = useState<"loading" | "no-auth" | "no-avatar" | "ready">("loading");
  const [cartMessage, setCartMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      setStatus("no-auth");
      return;
    }
    Promise.all([
      api.get<Avatar>("/api/avatars/me").catch(() => null),
      api.get<Product[]>("/api/products"),
    ]).then(([av, prods]) => {
      setProducts(prods);
      if (!av) {
        setStatus("no-avatar");
        return;
      }
      setAvatar(av);
      setStatus("ready");
      const preselect = searchParams.get("producto");
      const initial = preselect
        ? prods.find((p) => p.id === Number(preselect))
        : undefined;
      if (initial) tryOn(initial);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tryOn = async (product: Product) => {
    setSelected(product);
    setCartMessage(null);
    try {
      const res = await api.post<TryOnResult>("/api/tryon", { product_id: product.id });
      setResult(res);
    } catch {
      setResult(null);
    }
  };

  const addToCart = async () => {
    if (!selected || !result) return;
    await api.post("/api/cart/items", {
      product_id: selected.id,
      size: result.size_recommendation.recommended_size,
      color: selected.colors[0] ?? "",
      quantity: 1,
    });
    setCartMessage(`Añadido en talla ${result.size_recommendation.recommended_size} ✔`);
  };

  if (status === "loading") return <p className="text-zinc-500">Cargando vestidor...</p>;

  if (status === "no-auth")
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
        <h1 className="text-3xl font-bold text-navy">Vestidor virtual</h1>
        <p className="mt-3 text-zinc-500">Inicia sesión para usar el vestidor.</p>
        <button
          onClick={() => router.push("/cuenta")}
          className="mt-6 rounded-full bg-blush-400 px-8 py-3 font-semibold text-white hover:bg-blush-500"
        >
          Iniciar sesión
        </button>
      </div>
    );

  if (status === "no-avatar")
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
        <h1 className="text-3xl font-bold text-navy">Vestidor virtual</h1>
        <p className="mt-3 text-zinc-500">Primero necesitas crear tu avatar 3D.</p>
        <Link
          href="/avatar"
          className="mt-6 inline-block rounded-full bg-blush-400 px-8 py-3 font-semibold text-white hover:bg-blush-500"
        >
          Crear mi avatar
        </Link>
      </div>
    );

  return (
    <div>
      <h1 className="text-3xl font-bold text-navy">Vestidor virtual</h1>
      <p className="mt-1 text-zinc-500">
        Selecciona una prenda del carrusel y mírala puesta en tu avatar al instante.
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <AvatarViewer avatar={avatar} product={selected} />

          {/* Carrusel de prendas */}
          <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
            {products.map((p) => (
              <button
                key={p.id}
                onClick={() => tryOn(p)}
                className={`min-w-36 rounded-2xl border p-3 text-left transition ${
                  selected?.id === p.id
                    ? "border-blush-400 bg-blush-50 shadow-sm"
                    : "border-zinc-200 bg-white hover:border-blush-300"
                }`}
              >
                <p className="truncate text-sm font-semibold text-navy">{p.name}</p>
                <p className="text-xs capitalize text-zinc-400">{p.category}</p>
                <p className="mt-1 text-sm font-semibold text-blush-500">
                  ${p.price.toFixed(2)}
                </p>
              </button>
            ))}
          </div>
        </div>

        <aside>
          {!selected && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-500 shadow-sm">
              Selecciona una prenda del carrusel para ver el resultado del ajuste con IA.
            </div>
          )}

          {selected && result && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-navy">{selected.name}</h2>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-blush-500">
                    {result.size_recommendation.recommended_size}
                  </span>
                  <span className="text-sm text-zinc-500">
                    talla recomendada · {(result.size_recommendation.confidence * 100).toFixed(0)}%
                    de confianza
                  </span>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-zinc-400">
                  {result.size_recommendation.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 font-semibold text-navy">Resultado del ajuste</h3>
                {result.fit_analysis.map((zone) => (
                  <div key={zone.zone} className="flex items-center justify-between py-1.5">
                    <span className="capitalize text-zinc-500">{zone.zone}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        RATING_STYLE[zone.rating] ?? "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {RATING_LABEL[zone.rating] ?? zone.rating}
                    </span>
                  </div>
                ))}
                <div className="mt-3 border-t border-zinc-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-600">Índice de comodidad</span>
                    <span className="font-bold text-emerald-600">
                      {(result.comfort_score * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={addToCart}
                className="w-full rounded-full bg-blush-400 py-3 font-semibold text-white hover:bg-blush-500"
              >
                Agregar al carrito · talla {result.size_recommendation.recommended_size}
              </button>
              {cartMessage && (
                <p className="text-center text-sm font-medium text-emerald-600">{cartMessage}</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function ProbadorPage() {
  return (
    <Suspense fallback={<p className="text-zinc-500">Cargando vestidor...</p>}>
      <ProbadorContent />
    </Suspense>
  );
}

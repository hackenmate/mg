"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, getToken } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function ProductoPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [size, setSize] = useState<string>("");
  const [color, setColor] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Product>(`/api/products/${id}`)
      .then((p) => {
        setProduct(p);
        setSize(p.sizes[0] ?? "");
        setColor(p.colors[0] ?? "");
      })
      .catch(() => setError("Producto no encontrado"));
  }, [id]);

  const addToCart = async () => {
    if (!getToken()) {
      router.push("/cuenta");
      return;
    }
    setMessage(null);
    setError(null);
    try {
      await api.post("/api/cart/items", { product_id: Number(id), size, color, quantity: 1 });
      setMessage("Añadido al carrito ✔");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo añadir al carrito");
    }
  };

  if (error && !product) return <p className="text-red-500">{error}</p>;
  if (!product) return <p className="text-zinc-500">Cargando...</p>;

  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="flex h-96 items-center justify-center rounded-3xl border border-zinc-200 bg-white text-9xl shadow-sm">
        {product.category === "vestidos" ? "👗" : product.category === "zapatos" ? "👟" : "👕"}
      </div>

      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-blush-500">
          {product.brand} · {product.category}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-navy">{product.name}</h1>
        <p className="mt-2 text-2xl font-semibold text-navy">${product.price.toFixed(2)}</p>
        <p className="mt-4 text-zinc-500">{product.description}</p>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-navy">Talla</h3>
          <div className="mt-2 flex gap-2">
            {product.sizes.map((s) => (
              <button
                key={s}
                onClick={() => setSize(s)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  size === s
                    ? "bg-blush-400 text-white"
                    : "border border-zinc-300 bg-white text-zinc-600 hover:border-blush-400"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {product.colors.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-navy">Color</h3>
            <div className="mt-2 flex gap-2">
              {product.colors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition ${
                    color === c
                      ? "bg-navy text-white"
                      : "border border-zinc-300 bg-white text-zinc-600 hover:border-navy"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-4 text-sm text-zinc-400">
          Tela: {product.fabric.composicion ?? product.fabric.tipo ?? "—"} · Corte: {product.fit} ·
          Stock: {product.stock}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={`/probador?producto=${product.id}`}
            className="rounded-full bg-blush-400 px-6 py-3 font-semibold text-white hover:bg-blush-500"
          >
            Probar en vestidor
          </Link>
          <button
            onClick={addToCart}
            className="rounded-full border border-navy px-6 py-3 font-semibold text-navy hover:bg-navy hover:text-white"
          >
            Agregar al carrito
          </button>
        </div>
        {message && <p className="mt-3 text-sm font-medium text-mint">{message}</p>}
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      </div>
    </div>
  );
}

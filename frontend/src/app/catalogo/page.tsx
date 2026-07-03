"use client";

import { useEffect, useState } from "react";
import ProductCard from "@/components/ProductCard";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function CatalogoPage() {
  const [categories, setCategories] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<string[]>("/api/products/categories").then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selected) params.set("category", selected);
    if (search) params.set("search", search);
    api
      .get<Product[]>(`/api/products?${params.toString()}`)
      .then((p) => {
        setProducts(p);
        setError(null);
      })
      .catch(() => setError("No se pudo cargar el catálogo. ¿Está el backend en marcha?"));
  }, [selected, search]);

  return (
    <div>
      <h1 className="text-3xl font-bold text-navy">Tienda</h1>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelected(null)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            selected === null
              ? "bg-navy text-white"
              : "border border-zinc-300 bg-white text-zinc-600 hover:border-navy"
          }`}
        >
          Todas
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelected(cat === selected ? null : cat)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${
              selected === cat
                ? "bg-navy text-white"
                : "border border-zinc-300 bg-white text-zinc-600 hover:border-navy"
            }`}
          >
            {cat}
          </button>
        ))}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar prendas, marcas..."
          className="ml-auto rounded-full border border-zinc-300 bg-white px-4 py-1.5 text-sm text-navy placeholder:text-zinc-400 focus:border-blush-400 focus:outline-none"
        />
      </div>

      {error && (
        <p className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>

      {!error && products.length === 0 && (
        <p className="mt-8 text-zinc-400">No hay productos que coincidan con tu búsqueda.</p>
      )}
    </div>
  );
}

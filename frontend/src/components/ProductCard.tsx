import Link from "next/link";
import type { Product } from "@/lib/types";

const CATEGORY_EMOJI: Record<string, string> = {
  camisetas: "👕",
  camisas: "👔",
  pantalones: "👖",
  chaquetas: "🧥",
  vestidos: "👗",
  zapatos: "👟",
  accesorios: "🧢",
  deportivo: "🏃",
  formal: "💼",
};

export default function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      href={`/producto/${product.id}`}
      className="group rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-blush-300 hover:shadow-md"
    >
      <div className="mb-3 flex h-36 items-center justify-center rounded-xl bg-surface text-6xl transition group-hover:scale-105">
        {CATEGORY_EMOJI[product.category] ?? "🛍️"}
      </div>
      <p className="text-xs font-medium uppercase tracking-wide text-blush-500">
        {product.category}
      </p>
      <h3 className="font-semibold text-navy">{product.name}</h3>
      <div className="mt-1 flex items-center justify-between">
        <span className="font-semibold text-zinc-700">${product.price.toFixed(2)}</span>
        <span className="text-xs text-zinc-400">{product.sizes.join(" · ")}</span>
      </div>
    </Link>
  );
}

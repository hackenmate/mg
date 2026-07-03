"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, getToken } from "@/lib/api";
import type { Cart, Order } from "@/lib/types";

const RISK_STYLE: Record<string, string> = {
  bajo: "border-emerald-200 bg-emerald-50 text-emerald-700",
  medio: "border-amber-200 bg-amber-50 text-amber-700",
  alto: "border-red-200 bg-red-50 text-red-600",
};

export default function CarritoPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  const refresh = () =>
    api
      .get<Cart>("/api/cart")
      .then(setCart)
      .catch(() => setError("No se pudo cargar el carrito"));

  useEffect(() => {
    const has = Boolean(getToken());
    setLoggedIn(has);
    if (has) refresh();
  }, []);

  const removeItem = async (id: number | string) => {
    const updated = await api.delete<Cart>(`/api/cart/items/${id}`);
    setCart(updated);
  };

  const checkout = async () => {
    setError(null);
    try {
      const o = await api.post<Order>("/api/cart/checkout");
      setOrder(o);
      setCart({ items: [], total: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error en el checkout");
    }
  };

  if (loggedIn === null) return <p className="text-zinc-500">Cargando...</p>;

  if (!loggedIn)
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
        <h1 className="text-3xl font-bold text-navy">Tu carrito</h1>
        <p className="mt-3 text-zinc-500">Inicia sesión para ver tu carrito.</p>
        <Link
          href="/cuenta"
          className="mt-6 inline-block rounded-full bg-blush-400 px-8 py-3 font-semibold text-white hover:bg-blush-500"
        >
          Iniciar sesión
        </Link>
      </div>
    );

  if (order)
    return (
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl">
          ✅
        </div>
        <h1 className="mt-4 text-3xl font-bold text-navy">¡Compra realizada con éxito!</h1>
        <p className="mt-2 text-zinc-500">
          Tu pedido <span className="font-semibold text-navy">#MG{order.id.toString().padStart(5, "0")}</span>{" "}
          ha sido registrado correctamente · Total ${order.total.toFixed(2)}
        </p>

        <div
          className={`mt-6 rounded-2xl border p-5 text-left ${
            RISK_STYLE[order.return_prediction.risk] ?? "border-zinc-200 bg-white text-zinc-600"
          }`}
        >
          <h2 className="font-semibold">
            Riesgo de devolución: <span className="capitalize">{order.return_prediction.risk}</span>{" "}
            ({(order.return_prediction.confidence * 100).toFixed(0)}% confianza)
          </h2>
          <ul className="mt-2 space-y-1 text-sm opacity-90">
            {order.return_prediction.reasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/catalogo"
            className="rounded-full bg-blush-400 px-8 py-3 font-semibold text-white hover:bg-blush-500"
          >
            Seguir comprando
          </Link>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold text-navy">
        Tu carrito{cart && cart.items.length > 0 ? ` (${cart.items.length})` : ""}
      </h1>

      {error && <p className="mt-4 text-red-500">{error}</p>}

      {cart && cart.items.length === 0 && (
        <div className="mt-8 rounded-3xl border border-zinc-200 bg-white p-10 text-center text-zinc-500 shadow-sm">
          <p>Tu carrito está vacío.</p>
          <Link
            href="/probador"
            className="mt-4 inline-block font-semibold text-blush-500 hover:underline"
          >
            Ir al vestidor virtual →
          </Link>
        </div>
      )}

      <div className="mt-6 space-y-3">
        {cart?.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <div>
              <p className="font-semibold text-navy">{item.product.name}</p>
              <p className="text-sm text-zinc-400">
                Talla {item.size}
                {item.color ? ` · Color: ${item.color}` : ""} · x{item.quantity}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-semibold text-navy">
                ${(item.product.price * item.quantity).toFixed(2)}
              </span>
              <button
                onClick={() => removeItem(item.id)}
                className="text-sm text-red-500 hover:underline"
              >
                Quitar
              </button>
            </div>
          </div>
        ))}
      </div>

      {cart && cart.items.length > 0 && (
        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex justify-between text-lg">
            <span className="text-zinc-600">Total</span>
            <span className="font-bold text-navy">${cart.total.toFixed(2)}</span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            🔒 Transacción 100% segura · La IA estimará el riesgo de devolución de tu pedido.
          </p>
          <button
            onClick={checkout}
            className="mt-4 w-full rounded-full bg-blush-400 py-3 font-semibold text-white hover:bg-blush-500"
          >
            Pagar ${cart.total.toFixed(2)}
          </button>
        </div>
      )}
    </div>
  );
}

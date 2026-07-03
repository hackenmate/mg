"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";

interface Message {
  role: "user" | "assistant";
  text: string;
  products?: Product[];
}

const SUGGESTIONS = [
  "Muéstrame ropa casual",
  "Recomienda zapatos",
  "Crea un outfit de negocios",
  "Sugiere ropa por menos de 50",
];

export default function AsistentePage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "¡Hola! Soy tu estilista personal de MG Style Closet. Pregúntame por outfits, combinaciones o presupuestos. 😊",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (text: string) => {
    if (!text.trim() || sending) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setSending(true);
    try {
      const res = await api.post<{ reply: string; suggested_product_ids: number[] }>(
        "/api/stylist/chat",
        { message: text }
      );
      const products = await Promise.all(
        res.suggested_product_ids.map((id) => api.get<Product>(`/api/products/${id}`))
      );
      setMessages((m) => [...m, { role: "assistant", text: res.reply, products }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Ups, no pude responder. ¿Está el backend en marcha?" },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto flex h-[70vh] max-w-2xl flex-col">
      <h1 className="text-3xl font-bold text-navy">Estilista IA</h1>

      <div className="mt-6 flex-1 space-y-4 overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm">
        {messages.map((msg, i) => (
          <div key={i} className={msg.role === "user" ? "text-right" : "text-left"}>
            <div
              className={`inline-block max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                msg.role === "user"
                  ? "bg-navy text-white"
                  : "bg-blush-50 text-navy"
              }`}
            >
              {msg.text}
            </div>
            {msg.products && msg.products.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {msg.products.map((p) => (
                  <Link
                    key={p.id}
                    href={`/producto/${p.id}`}
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-navy shadow-sm hover:border-blush-400"
                  >
                    {p.name} · ${p.price.toFixed(2)}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => send(s)}
            className="rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-600 hover:border-blush-400 hover:text-blush-500"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-3 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu consulta de moda..."
          className="flex-1 rounded-full border border-zinc-300 bg-white px-5 py-3 text-navy placeholder:text-zinc-400 focus:border-blush-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending}
          className="rounded-full bg-blush-400 px-6 py-3 font-semibold text-white hover:bg-blush-500 disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}

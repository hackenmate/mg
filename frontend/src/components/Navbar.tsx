"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getToken, setToken } from "@/lib/api";

const LINKS = [
  { href: "/catalogo", label: "Tienda" },
  { href: "/probador", label: "Vestidor" },
  { href: "/avatar", label: "Mi avatar" },
  { href: "/asistente", label: "Estilista IA" },
  { href: "/carrito", label: "Carrito" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setLoggedIn(Boolean(getToken()));
  }, [pathname]);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-baseline gap-1.5">
          <span className="text-xl font-bold tracking-tight text-navy">MG</span>
          <span className="text-sm font-medium tracking-[0.2em] text-blush-500">
            STYLE CLOSET
          </span>
        </Link>
        <div className="flex items-center gap-1 text-sm">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-full px-3 py-1.5 font-medium transition ${
                pathname.startsWith(link.href)
                  ? "bg-navy text-white"
                  : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {link.label}
            </Link>
          ))}
          {loggedIn ? (
            <button
              onClick={() => {
                setToken(null);
                setLoggedIn(false);
                window.location.href = "/";
              }}
              className="ml-2 rounded-full px-3 py-1.5 font-medium text-zinc-500 hover:bg-zinc-100"
            >
              Salir
            </button>
          ) : (
            <Link
              href="/cuenta"
              className="ml-2 rounded-full bg-blush-400 px-4 py-1.5 font-semibold text-white transition hover:bg-blush-500"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}

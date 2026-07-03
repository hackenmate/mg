"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, setToken } from "@/lib/api";

export default function CuentaPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const body =
        mode === "login" ? { email, password } : { email, password, full_name: fullName };
      const { access_token } = await api.post<{ access_token: string }>(
        `/api/auth/${mode}`,
        body
      );
      setToken(access_token);
      router.push("/avatar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de autenticación");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-navy placeholder:text-zinc-400 focus:border-blush-400 focus:outline-none";

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
      <div className="text-center">
        <p className="text-sm font-medium tracking-[0.25em] text-blush-500">MG STYLE CLOSET</p>
        <h1 className="mt-2 text-3xl font-bold text-navy">
          {mode === "login" ? "Inicia sesión" : "Crea tu cuenta"}
        </h1>
        <p className="mt-2 text-zinc-500">
          {mode === "login"
            ? "Tu armario virtual te espera."
            : "Completa tus datos para personalizar tu experiencia."}
        </p>
      </div>

      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === "register" && (
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nombre completo"
            required
            className={inputClass}
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Correo electrónico"
          required
          className={inputClass}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          required
          minLength={6}
          className={inputClass}
        />
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-blush-400 py-3 font-semibold text-white transition hover:bg-blush-500 disabled:opacity-50"
        >
          {loading ? "Procesando..." : mode === "login" ? "Iniciar sesión" : "Crear cuenta"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        {mode === "login" ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
        <button
          onClick={() => setMode(mode === "login" ? "register" : "login")}
          className="font-semibold text-blush-500 hover:underline"
        >
          {mode === "login" ? "Crear cuenta" : "Iniciar sesión"}
        </button>
      </p>

      <p className="mt-4 text-center text-xs text-zinc-400">
        Inicio con Google, Apple y Facebook disponible próximamente.
      </p>
    </div>
  );
}

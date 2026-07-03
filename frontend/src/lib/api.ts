const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// Detección del modo nube SIN importar el SDK: así Firebase solo entra al
// bundle (como chunk aparte, bajo demanda) cuando realmente está configurado.
const firebaseEnabled = Boolean(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID
);

const TOKEN_KEY = "mg_vf_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    if (firebaseEnabled) {
      // Cierra también la sesión de Firebase (sin bloquear la UI)
      import("@/lib/firebaseAdapter").then((m) => m.signOutUser()).catch(() => {});
    }
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  // Modo nube: si hay configuración de Firebase, el "backend" es Auth + Firestore
  if (firebaseEnabled) {
    const { handleRequest } = await import("@/lib/firebaseAdapter");
    return handleRequest(method, path, body) as Promise<T>;
  }

  // Modo local: API REST (FastAPI en Docker)
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
    } catch {
      /* cuerpo no JSON */
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, "POST", body),
  patch: <T>(path: string, body: unknown) => request<T>(path, "PATCH", body),
  delete: <T>(path: string) => request<T>(path, "DELETE"),
};

// Consola de desarrollo: permite probar el backend activo desde DevTools
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__mgApi = { api, setToken };
}

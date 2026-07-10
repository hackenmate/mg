/**
 * Adaptador Firebase — backend en la nube.
 *
 * Implementa los mismos endpoints que la API REST local (FastAPI) sobre
 * Firebase Auth + Firestore, de modo que las páginas no cambian: lib/api.ts
 * enruta aquí automáticamente cuando hay configuración de Firebase.
 *
 * Modelo de datos en Firestore:
 *   users/{uid}                → perfil (full_name, email, auth_provider)
 *   users/{uid}/state/avatar   → avatar activo (medidas, token, versión)
 *   users/{uid}/cart/{itemId}  → artículos del carrito
 *   users/{uid}/orders/{id}    → pedidos con predicción de devolución
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { ApiError } from "@/lib/api";
import { CATALOG, findProduct } from "@/lib/catalog";
import {
  analyzeFit,
  extractMeasurements,
  generateAvatarMesh,
  predictReturnRisk,
  recommendProducts,
  recommendSize,
  simulationParams,
  stylistChat,
  type Measurements,
} from "@/lib/engines";
import { authReady, fbAuth, fbDb } from "@/lib/firebase";
import type { Product } from "@/lib/types";

const DISPLAY_MODES = new Set(["realista", "minimalista", "estilizado", "privacidad"]);

const AUTH_ERRORS: Record<string, [number, string]> = {
  "auth/email-already-in-use": [409, "El correo ya está registrado"],
  "auth/invalid-credential": [401, "Credenciales inválidas"],
  "auth/user-not-found": [401, "Credenciales inválidas"],
  "auth/wrong-password": [401, "Credenciales inválidas"],
  "auth/weak-password": [422, "La contraseña debe tener al menos 6 caracteres"],
  "auth/invalid-email": [422, "Correo electrónico inválido"],
  "auth/too-many-requests": [429, "Demasiados intentos; espera un momento"],
};

function mapAuthError(e: unknown): never {
  const code = (e as { code?: string })?.code ?? "";
  const fallback: [number, string] = [
    500,
    `Error de Firebase (${code || (e as Error)?.message || "desconocido"}). ` +
      "Verifica en la consola que Authentication (correo/contraseña) y Firestore estén habilitados.",
  ];
  const [status, message] = AUTH_ERRORS[code] ?? fallback;
  throw new ApiError(status, message);
}

async function requireUser() {
  const user = await authReady();
  const current = fbAuth().currentUser ?? user;
  if (!current) throw new ApiError(401, "Se requiere iniciar sesión");
  return current;
}

function avatarRef(uid: string) {
  return doc(fbDb(), "users", uid, "state", "avatar");
}

async function getAvatar(uid: string) {
  const snapshot = await getDoc(avatarRef(uid));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

async function readCart(uid: string) {
  const snapshot = await getDocs(collection(fbDb(), "users", uid, "cart"));
  const items = snapshot.docs
    .map((d) => {
      const data = d.data();
      const product = findProduct(data.product_id);
      if (!product) return null;
      return { id: d.id, product, size: data.size, color: data.color, quantity: data.quantity };
    })
    .filter(Boolean) as { id: string; product: Product; size: string; color: string; quantity: number }[];
  const total = Math.round(items.reduce((s, i) => s + i.product.price * i.quantity, 0) * 100) / 100;
  return { items, total };
}

// ── Router ────────────────────────────────────────────────────────────────

export async function handleRequest(
  method: string,
  path: string,
  body?: unknown
): Promise<unknown> {
  const url = new URL(path, "http://firebase.local");
  const p = url.pathname;
  const params = url.searchParams;
  const payload = (body ?? {}) as Record<string, unknown>;

  // ---- Autenticación ----
  if (method === "POST" && p === "/api/auth/register") {
    try {
      const cred = await createUserWithEmailAndPassword(
        fbAuth(),
        String(payload.email),
        String(payload.password)
      );
      await updateProfile(cred.user, { displayName: String(payload.full_name ?? "") });
      await setDoc(doc(fbDb(), "users", cred.user.uid), {
        full_name: String(payload.full_name ?? ""),
        email: String(payload.email),
        auth_provider: "email",
        created_at: new Date().toISOString(),
      });
      return { access_token: `firebase:${cred.user.uid}`, token_type: "bearer" };
    } catch (e) {
      if (e instanceof ApiError) throw e;
      mapAuthError(e);
    }
  }

  if (method === "POST" && p === "/api/auth/login") {
    try {
      const cred = await signInWithEmailAndPassword(
        fbAuth(),
        String(payload.email),
        String(payload.password)
      );
      return { access_token: `firebase:${cred.user.uid}`, token_type: "bearer" };
    } catch (e) {
      mapAuthError(e);
    }
  }

  if (method === "GET" && p === "/api/auth/me") {
    const user = await requireUser();
    return {
      id: user.uid,
      email: user.email,
      full_name: user.displayName ?? "",
      auth_provider: "email",
    };
  }

  // ---- Catálogo ----
  if (method === "GET" && p === "/api/products/categories") {
    return [...new Set(CATALOG.map((c) => c.category))].sort();
  }

  const productMatch = p.match(/^\/api\/products\/(\d+)$/);
  if (method === "GET" && productMatch) {
    const product = findProduct(productMatch[1]);
    if (!product) throw new ApiError(404, "Producto no encontrado");
    return product;
  }

  if (method === "GET" && p === "/api/products") {
    let result = [...CATALOG];
    const category = params.get("category");
    const search = params.get("search");
    const maxPrice = params.get("max_price");
    if (category) result = result.filter((x) => x.category === category);
    if (search) result = result.filter((x) => x.name.toLowerCase().includes(search.toLowerCase()));
    if (maxPrice) result = result.filter((x) => x.price <= Number(maxPrice));
    return result;
  }

  // ---- Avatares ----
  if (method === "POST" && p === "/api/avatars/scan") {
    const user = await requireUser();
    const captures = (payload.captures ?? []) as { pose: string; image_base64: string }[];
    if (!captures.length) throw new ApiError(422, "Se requieren capturas del escaneo");
    const sex = String(payload.sex ?? "masculino");
    if (!["masculino", "femenino"].includes(sex)) {
      throw new ApiError(422, "Sexo inválido; usa masculino o femenino");
    }

    // Medidas reales calculadas en el dispositivo con MediaPipe; si no llegan
    // o son inválidas, se usa el motor estimado (stub determinista)
    const client = payload.measurements as Measurements | null | undefined;
    const clientValid =
      client &&
      typeof client === "object" &&
      ["altura_cm", "pecho_cm", "cintura_cm", "cadera_cm"].every((k) => {
        const v = Number(client[k]);
        return Number.isFinite(v) && v >= 25 && v <= 250;
      });
    const measurements = clientValid
      ? { ...client, sexo: sex }
      : extractMeasurements(captures, payload.height_cm ? Number(payload.height_cm) : null, sex);
    const previous = (await getAvatar(user.uid)) as { version?: number } | null;
    const avatar = {
      token: crypto.randomUUID().replace(/-/g, ""),
      measurements,
      mesh_url: generateAvatarMesh(measurements),
      display_mode: "realista",
      version: (previous?.version ?? 0) + 1,
      created_at: new Date().toISOString(),
    };
    await setDoc(avatarRef(user.uid), avatar);
    return { id: user.uid, ...avatar };
  }

  if (p === "/api/avatars/me") {
    const user = await requireUser();
    const avatar = await getAvatar(user.uid);

    if (method === "GET") {
      if (!avatar) throw new ApiError(404, "Aún no has creado tu avatar");
      return avatar;
    }
    if (method === "PATCH") {
      if (!avatar) throw new ApiError(404, "Aún no has creado tu avatar");
      const mode = payload.display_mode ? String(payload.display_mode) : null;
      if (mode) {
        if (!DISPLAY_MODES.has(mode)) {
          throw new ApiError(422, `Modo inválido; usa uno de: ${[...DISPLAY_MODES].sort().join(", ")}`);
        }
        await updateDoc(avatarRef(user.uid), { display_mode: mode });
        return { ...avatar, display_mode: mode };
      }
      return avatar;
    }
    if (method === "DELETE") {
      await deleteDoc(avatarRef(user.uid));
      return undefined;
    }
  }

  // ---- Probador virtual ----
  if (method === "POST" && p === "/api/tryon") {
    const user = await requireUser();
    const product = findProduct(Number(payload.product_id));
    if (!product) throw new ApiError(404, "Producto no encontrado");
    const avatar = (await getAvatar(user.uid)) as { measurements?: Measurements } | null;
    if (!avatar) throw new ApiError(409, "Crea tu avatar antes de usar el probador virtual");

    const measurements = avatar.measurements ?? {};
    const recommendation = recommendSize(measurements, product);
    const size = payload.size ? String(payload.size) : recommendation.recommended_size;
    const { analysis, comfort } = analyzeFit(measurements, product, size);

    return {
      product_id: product.id,
      size_recommendation: recommendation,
      fit_analysis: analysis,
      comfort_score: comfort,
      simulation_params: simulationParams(product),
    };
  }

  // ---- Recomendaciones ----
  if (method === "GET" && p === "/api/recommendations") {
    const limit = Number(params.get("limit") ?? 8);
    const user = await authReady();
    let preferred: string[] = [];
    if (user) {
      const orders = await getDocs(collection(fbDb(), "users", user.uid, "orders"));
      const categories = orders.docs.flatMap((d) =>
        ((d.data().items ?? []) as { product?: { category?: string } }[]).map(
          (i) => i.product?.category ?? ""
        )
      );
      preferred = [...new Set(categories.filter(Boolean))];
    }
    return recommendProducts(CATALOG, preferred, limit);
  }

  // ---- Estilista ----
  if (method === "POST" && p === "/api/stylist/chat") {
    return stylistChat(CATALOG, String(payload.message ?? ""));
  }

  // ---- Carrito ----
  if (method === "GET" && p === "/api/cart") {
    const user = await requireUser();
    return readCart(user.uid);
  }

  if (method === "POST" && p === "/api/cart/items") {
    const user = await requireUser();
    const product = findProduct(Number(payload.product_id));
    if (!product) throw new ApiError(404, "Producto no encontrado");
    const quantity = Number(payload.quantity ?? 1);
    if (product.stock < quantity) throw new ApiError(409, "Stock insuficiente");
    if (!product.sizes.includes(String(payload.size))) {
      throw new ApiError(422, "Talla no disponible para este producto");
    }
    await addDoc(collection(fbDb(), "users", user.uid, "cart"), {
      product_id: product.id,
      size: String(payload.size),
      color: String(payload.color ?? ""),
      quantity,
      created_at: new Date().toISOString(),
    });
    return readCart(user.uid);
  }

  const cartItemMatch = p.match(/^\/api\/cart\/items\/([^/]+)$/);
  if (method === "DELETE" && cartItemMatch) {
    const user = await requireUser();
    await deleteDoc(doc(fbDb(), "users", user.uid, "cart", cartItemMatch[1]));
    return readCart(user.uid);
  }

  if (method === "POST" && p === "/api/cart/checkout") {
    const user = await requireUser();
    const cart = await readCart(user.uid);
    if (!cart.items.length) throw new ApiError(409, "El carrito está vacío");

    const avatar = (await getAvatar(user.uid)) as { measurements?: Measurements } | null;
    const risk = predictReturnRisk(
      avatar?.measurements ?? null,
      cart.items.map((i) => ({ size: i.size, product: i.product }))
    );

    const order = {
      total: cart.total,
      status: "creado",
      return_prediction: risk,
      created_at: new Date().toISOString(),
      items: cart.items.map((i) => ({
        product: i.product,
        size: i.size,
        color: i.color,
        quantity: i.quantity,
        unit_price: i.product.price,
      })),
    };
    const ref = await addDoc(collection(fbDb(), "users", user.uid, "orders"), order);
    await Promise.all(
      cart.items.map((i) => deleteDoc(doc(fbDb(), "users", user.uid, "cart", i.id)))
    );
    return { id: ref.id, ...order };
  }

  // ---- Pedidos ----
  if (method === "GET" && p === "/api/orders") {
    const user = await requireUser();
    const snapshot = await getDocs(
      query(collection(fbDb(), "users", user.uid, "orders"), orderBy("created_at", "desc"))
    );
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  throw new ApiError(404, `Endpoint no implementado en el modo Firebase: ${method} ${p}`);
}

export async function signOutUser() {
  await signOut(fbAuth());
}

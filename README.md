# MG VirtualFit AI

Plataforma de probador virtual con IA para la tienda MG: los clientes crean un avatar 3D
mediante un escaneo corporal guiado, se prueban ropa virtualmente, reciben su talla
recomendada por IA y compran con menos incertidumbre y menos devoluciones.

> **Estado actual:** andamiaje full-stack (Fase 0). Toda la arquitectura está en su sitio
> y funciona de extremo a extremo, pero los motores de IA son **stubs deterministas** que
> exponen la misma interfaz que tendrán las implementaciones reales (ver
> `backend/app/engines/`). Cada stub documenta qué tecnología lo reemplazará.

## Estructura

```
├── frontend/           Next.js 15 + TypeScript + Tailwind + Three.js (react-three-fiber)
│   └── src/
│       ├── app/        Páginas: inicio, cuenta, avatar, catálogo, producto, probador, carrito, asistente
│       ├── components/ Navbar, ProductCard, AvatarViewer (visor 3D), ScanWizard (escaneo con cámara)
│       └── lib/        Cliente API tipado y tipos compartidos
├── backend/            FastAPI + SQLAlchemy 2 + PostgreSQL
│   └── app/
│       ├── api/routes/ auth, avatars, products, tryon, recommendations, stylist, cart, orders
│       ├── engines/    Motores de IA (stubs): escaneo, avatar, tallas, ajuste, tela, recomendaciones, estilista, devoluciones
│       ├── models/     Modelos SQLAlchemy (users, avatars, products, cart, orders, outfits)
│       ├── schemas/    Esquemas Pydantic
│       └── db/         Sesión, seed del catálogo
├── db/schema.sql       Esquema PostgreSQL de referencia (documentación / base para Alembic)
└── docker-compose.yml  PostgreSQL 16 + Redis 7 + backend
```

## Puesta en marcha

La app funciona con **dos backends intercambiables** (detección automática):

| Modo | Servicios | Cuándo usarlo |
| --- | --- | --- |
| ☁️ **Nube (Firebase)** | Firebase Auth + Firestore (plan gratuito) | Producción / demo sin Docker |
| 🖥️ **Local (Docker)** | FastAPI + PostgreSQL + Redis | Desarrollo del backend Python |

### Modo nube (Firebase)

1. En la [consola de Firebase](https://console.firebase.google.com) (proyecto `vigiarutaapp`):
   - **Authentication → Sign-in method** → habilita *Correo electrónico/contraseña*.
   - **Firestore Database → Crear base de datos** (modo producción, ubicación más cercana).
   - **Firestore → Reglas** → pega el contenido de [`firestore.rules`](firestore.rules) y publica.
   - **⚙ Configuración del proyecto → General → Tus apps → </> (Web)** → registra la app
     y copia el objeto `firebaseConfig`.
2. Copia `frontend/.env.local.example` a `frontend/.env.local` y pega los valores.
3. `cd frontend && npm install && npm run dev` → http://localhost:3000 (sin Docker).

En este modo, los motores de IA (stubs) corren en el cliente ([engines.ts](frontend/src/lib/engines.ts))
y los datos del usuario viven en Firestore bajo `users/{uid}` ([firebaseAdapter.ts](frontend/src/lib/firebaseAdapter.ts)).
La clave de la *cuenta de servicio* (Admin SDK) **no se necesita ni debe compartirse**.

### Modo local (Docker)

Requisitos: Docker Desktop y Node.js 20+.

**1. Backend + base de datos** (el backend crea las tablas y siembra el catálogo al arrancar):

```bash
docker compose up -d --build
```

- API: http://localhost:8000 — documentación interactiva en http://localhost:8000/docs

**2. Frontend:**

```bash
cd frontend
npm install
npm run dev
```

- Tienda: http://localhost:3000

## Flujo de demostración

1. Regístrate en **Entrar** (email + contraseña).
2. En **Mi avatar**, permite el acceso a la cámara y captura las 4 poses; el motor de
   escaneo (stub) genera medidas deterministas y tu avatar 3D.
3. En **Probador virtual**, toca prendas del carrusel: el maniquí 3D se viste al
   instante y la IA muestra talla recomendada, análisis de ajuste por zonas e índice
   de comodidad.
4. Añade al carrito y finaliza la compra: la IA estima el **riesgo de devolución** del pedido.
5. Prueba el **Asistente IA**: «Muéstrame ropa casual», «Sugiere zapatos por menos de 80».

## Variables de entorno

Copia `.env.example` a `.env` y ajusta si es necesario. Valores por defecto pensados
para desarrollo local (no usar en producción).

## Próximos pasos (hoja de ruta del PRD)

| Módulo | Stub actual | Implementación real prevista |
| --- | --- | --- |
| Escaneo corporal | Medidas deterministas | MediaPipe Pose + OpenCV + estimación de profundidad |
| Generación de avatar | Maniquí procedural en Three.js | Reconstrucción de malla (SMPL-X) + GLB en object storage |
| Recomendación de talla | Tabla de tallas + heurística | LightGBM con historial de compras/devoluciones |
| Simulación de tela | Presets físicos por tejido | Position-based dynamics en el cliente 3D |
| Asistente de moda | Reglas por palabra clave | LLM (API de Claude) con contexto de catálogo y avatar |
| Autenticación social | Solo email | OAuth2 con Google / Apple / Facebook |
| Migraciones | `create_all` al arrancar | Alembic |

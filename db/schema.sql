-- Esquema PostgreSQL de referencia — MG VirtualFit AI
-- Nota: en desarrollo las tablas las crea SQLAlchemy (Base.metadata.create_all)
-- al arrancar el backend; este archivo documenta el diseño y sirve como base
-- para las futuras migraciones con Alembic.

CREATE TABLE users (
    id              SERIAL PRIMARY KEY,
    email           VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    full_name       VARCHAR(255) NOT NULL,
    auth_provider   VARCHAR(32)  NOT NULL DEFAULT 'email', -- email | google | apple | facebook
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Identidad digital: cada escaneo genera una nueva versión; solo una activa por usuario
CREATE TABLE avatars (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token        VARCHAR(64) UNIQUE NOT NULL,          -- token seguro reutilizable
    measurements JSONB NOT NULL DEFAULT '{}',          -- medidas corporales en cm
    mesh_url     VARCHAR(512) NOT NULL DEFAULT '',     -- malla 3D en object storage
    display_mode VARCHAR(32) NOT NULL DEFAULT 'realista',
    version      INTEGER NOT NULL DEFAULT 1,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_avatars_user ON avatars(user_id);

CREATE TABLE products (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    category     VARCHAR(64) NOT NULL,
    brand        VARCHAR(128) NOT NULL DEFAULT 'MG',
    price        NUMERIC(10,2) NOT NULL,
    sizes        JSONB NOT NULL DEFAULT '[]',
    colors       JSONB NOT NULL DEFAULT '[]',
    fabric       JSONB NOT NULL DEFAULT '{}',          -- tipo de tela y parámetros físicos
    fit          VARCHAR(32) NOT NULL DEFAULT 'regular', -- slim | regular | oversize
    image_url    VARCHAR(512) NOT NULL DEFAULT '',
    model_3d_url VARCHAR(512) NOT NULL DEFAULT '',
    stock        INTEGER NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_category ON products(category);

CREATE TABLE cart_items (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size       VARCHAR(16) NOT NULL,
    color      VARCHAR(64) NOT NULL DEFAULT '',
    quantity   INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_cart_items_user ON cart_items(user_id);

CREATE TABLE orders (
    id                SERIAL PRIMARY KEY,
    user_id           INTEGER NOT NULL REFERENCES users(id),
    total             NUMERIC(10,2) NOT NULL,
    status            VARCHAR(32) NOT NULL DEFAULT 'creado', -- creado | pagado | enviado | entregado | devuelto
    return_prediction JSONB NOT NULL DEFAULT '{}',           -- riesgo estimado al hacer checkout
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_user ON orders(user_id);

CREATE TABLE order_items (
    id         SERIAL PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    size       VARCHAR(16) NOT NULL,
    color      VARCHAR(64) NOT NULL DEFAULT '',
    quantity   INTEGER NOT NULL DEFAULT 1,
    unit_price NUMERIC(10,2) NOT NULL
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

CREATE TABLE outfits (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(255) NOT NULL,
    items      JSONB NOT NULL DEFAULT '[]',  -- [{product_id, size, color}]
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_outfits_user ON outfits(user_id);

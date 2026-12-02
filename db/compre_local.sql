-- ============================================================================
-- COMPRE LOCAL — Esquema PostgreSQL + PostGIS (Rosario, Santa Fe, Argentina)
-- 6 tablas en español. Sin barrios, sin créditos/puntos, sin tabla de personal.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLAS (6 tablas obligatorias)
-- ----------------------------------------------------------------------------

CREATE TABLE rubros (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE,
  icono VARCHAR(50) NOT NULL,
  color VARCHAR(20) NOT NULL
);

CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  telefono VARCHAR(25) NOT NULL UNIQUE,
  nombre VARCHAR(100),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE comercios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  direccion VARCHAR(200) NOT NULL,
  rubro_id INT NOT NULL REFERENCES rubros(id),
  latitud DOUBLE PRECISION NOT NULL,
  longitud DOUBLE PRECISION NOT NULL,
  ubicacion GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(longitud, latitud), 4326)::geography
  ) STORED,
  email VARCHAR(150) NOT NULL UNIQUE,
  clave_hash TEXT NOT NULL,
  pin_caja_hash TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'activo'
    CHECK (estado IN ('activo', 'suspendido')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_comercios_ubicacion ON comercios USING GIST (ubicacion);

CREATE TABLE cupones (
  id SERIAL PRIMARY KEY,
  comercio_id INT NOT NULL REFERENCES comercios(id),
  rubro_id INT NOT NULL REFERENCES rubros(id),
  producto VARCHAR(160) NOT NULL CHECK (char_length(trim(producto)) >= 3),
  tipo_beneficio VARCHAR(20) NOT NULL
    CHECK (tipo_beneficio IN ('2x1', 'precio_cerrado', 'porcentaje')),
  valor NUMERIC(12, 2),
  cupo_diario INT NOT NULL CHECK (cupo_diario > 0),
  inicio TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fin TIMESTAMPTZ NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'activo'
    CHECK (estado IN ('activo', 'pausado', 'eliminado')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_beneficio_valor CHECK (
    (tipo_beneficio = '2x1' AND valor IS NULL) OR
    (tipo_beneficio = 'precio_cerrado' AND valor > 0) OR
    (tipo_beneficio = 'porcentaje' AND valor > 0 AND valor <= 100)
  ),
  CONSTRAINT chk_vigencia CHECK (fin > inicio)
);

CREATE INDEX idx_cupones_activos ON cupones (estado, fin) WHERE estado = 'activo';

CREATE TABLE cupones_emitidos (
  id SERIAL PRIMARY KEY,
  cupon_id INT NOT NULL REFERENCES cupones(id),
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  codigo VARCHAR(12) NOT NULL UNIQUE,
  emitido_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  vence_en TIMESTAMPTZ NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'emitido'
    CHECK (estado IN ('emitido', 'canjeado')),
  canjeado_en TIMESTAMPTZ,
  monto_venta NUMERIC(12, 2) CHECK (monto_venta IS NULL OR monto_venta >= 0),
  cliente_nuevo BOOLEAN,
  CONSTRAINT uq_usuario_por_cupon UNIQUE (cupon_id, usuario_id)
);

CREATE INDEX idx_emitidos_cupon_fecha ON cupones_emitidos (cupon_id, emitido_en);

CREATE TABLE reportes (
  id SERIAL PRIMARY KEY,
  cupon_emitido_id INT NOT NULL REFERENCES cupones_emitidos(id),
  usuario_id INT NOT NULL REFERENCES usuarios(id),
  motivo VARCHAR(30) NOT NULL
    CHECK (motivo IN ('no_respetado', 'precio_distinto', 'cerrado', 'otro')),
  detalle TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'abierto'
    CHECK (estado IN ('abierto', 'revisado', 'descartado')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. FUNCIONES Y VISTAS DE NEGOCIO
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION generar_codigo()
RETURNS VARCHAR AS $$
DECLARE
  alfabeto CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  resultado TEXT;
  i INT;
BEGIN
  LOOP
    resultado := 'CL-';
    FOR i IN 1..6 LOOP
      resultado := resultado || substr(alfabeto, 1 + floor(random() * length(alfabeto))::INT, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM cupones_emitidos WHERE codigo = resultado);
  END LOOP;
  RETURN resultado;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION cupos_disponibles(p_cupon_id INT)
RETURNS INT AS $$
DECLARE
  v_cupo_diario INT;
  v_emitidos_hoy INT;
BEGIN
  SELECT cupo_diario INTO v_cupo_diario
  FROM cupones
  WHERE id = p_cupon_id AND estado = 'activo' AND NOW() < fin;

  IF v_cupo_diario IS NULL THEN
    RETURN 0;
  END IF;

  SELECT COUNT(*) INTO v_emitidos_hoy
  FROM cupones_emitidos
  WHERE cupon_id = p_cupon_id
    AND (emitido_en AT TIME ZONE 'America/Argentina/Buenos_Aires')::DATE =
        (NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires')::DATE;

  RETURN GREATEST(0, v_cupo_diario - v_emitidos_hoy);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION emitir_cupon(p_cupon_id INT, p_usuario_id INT)
RETURNS TABLE (
  cupon_emitido_id INT,
  codigo VARCHAR,
  emitido_en TIMESTAMPTZ,
  vence_en TIMESTAMPTZ,
  ya_existia BOOLEAN
) AS $$
DECLARE
  v_cupon RECORD;
  v_existente RECORD;
  v_disponibles INT;
  v_nuevo_codigo VARCHAR;
  v_vence TIMESTAMPTZ;
  v_nuevo_id INT;
  v_emitido TIMESTAMPTZ;
BEGIN
  SELECT c.*, co.estado AS estado_comercio
  INTO v_cupon
  FROM cupones c
  JOIN comercios co ON co.id = c.comercio_id
  WHERE c.id = p_cupon_id
  FOR UPDATE OF c;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'La promoción no existe';
  END IF;

  SELECT * INTO v_existente
  FROM cupones_emitidos
  WHERE cupon_id = p_cupon_id AND usuario_id = p_usuario_id;

  IF FOUND THEN
    IF v_existente.estado = 'emitido' AND v_existente.vence_en > NOW() THEN
      RETURN QUERY SELECT v_existente.id, v_existente.codigo, v_existente.emitido_en, v_existente.vence_en, TRUE;
      RETURN;
    ELSE
      RAISE EXCEPTION 'Ya generaste o usaste esta promoción anteriormente';
    END IF;
  END IF;

  IF v_cupon.estado <> 'activo' OR v_cupon.estado_comercio <> 'activo' THEN
    RAISE EXCEPTION 'La promoción no está disponible';
  END IF;

  IF NOW() < v_cupon.inicio OR NOW() >= v_cupon.fin THEN
    RAISE EXCEPTION 'La promoción está vencida';
  END IF;

  v_disponibles := cupos_disponibles(p_cupon_id);
  IF v_disponibles <= 0 THEN
    RAISE EXCEPTION 'Se agotó el cupo disponible por hoy';
  END IF;

  v_nuevo_codigo := generar_codigo();
  v_vence := LEAST(NOW() + INTERVAL '2 hours', v_cupon.fin);

  INSERT INTO cupones_emitidos (cupon_id, usuario_id, codigo, vence_en)
  VALUES (p_cupon_id, p_usuario_id, v_nuevo_codigo, v_vence)
  RETURNING id, cupones_emitidos.emitido_en INTO v_nuevo_id, v_emitido;

  RETURN QUERY SELECT v_nuevo_id, v_nuevo_codigo, v_emitido, v_vence, FALSE;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION canjear_cupon(
  p_codigo VARCHAR,
  p_comercio_id INT,
  p_monto_venta NUMERIC DEFAULT NULL,
  p_cliente_nuevo BOOLEAN DEFAULT NULL
)
RETURNS TABLE (
  ok BOOLEAN,
  mensaje TEXT,
  cupon_emitido_id INT,
  producto VARCHAR
) AS $$
DECLARE
  v_reg RECORD;
BEGIN
  SELECT ce.id, ce.estado, ce.vence_en, c.comercio_id, c.producto
  INTO v_reg
  FROM cupones_emitidos ce
  JOIN cupones c ON c.id = ce.cupon_id
  WHERE ce.codigo = UPPER(TRIM(p_codigo))
  FOR UPDATE OF ce;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Código inexistente'::TEXT, NULL::INT, NULL::VARCHAR;
    RETURN;
  END IF;

  IF v_reg.comercio_id <> p_comercio_id THEN
    RETURN QUERY SELECT FALSE, 'Pertenece a otro comercio'::TEXT, NULL::INT, NULL::VARCHAR;
    RETURN;
  END IF;

  IF v_reg.estado = 'canjeado' THEN
    RETURN QUERY SELECT FALSE, 'Ya fue canjeado'::TEXT, v_reg.id, v_reg.producto;
    RETURN;
  END IF;

  IF v_reg.vence_en <= NOW() THEN
    RETURN QUERY SELECT FALSE, 'Vencido'::TEXT, v_reg.id, v_reg.producto;
    RETURN;
  END IF;

  UPDATE cupones_emitidos
  SET estado = 'canjeado',
      canjeado_en = NOW(),
      monto_venta = p_monto_venta,
      cliente_nuevo = p_cliente_nuevo
  WHERE id = v_reg.id;

  RETURN QUERY SELECT TRUE, 'Canjeado'::TEXT, v_reg.id, v_reg.producto;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE VIEW metricas_comercio AS
SELECT
  c.comercio_id,
  c.id AS cupon_id,
  c.producto,
  c.tipo_beneficio,
  c.valor,
  c.estado AS estado_cupon,
  COUNT(ce.id)::INT AS generados,
  COUNT(ce.id) FILTER (WHERE ce.estado = 'canjeado')::INT AS canjeados,
  CASE
    WHEN COUNT(ce.id) = 0 THEN 0
    ELSE ROUND((COUNT(ce.id) FILTER (WHERE ce.estado = 'canjeado')::NUMERIC / COUNT(ce.id)) * 100, 1)
  END AS porcentaje_conversion,
  COALESCE(SUM(ce.monto_venta) FILTER (WHERE ce.estado = 'canjeado'), 0)::NUMERIC(12,2) AS ventas_acumuladas,
  COUNT(ce.id) FILTER (WHERE ce.estado = 'canjeado' AND ce.cliente_nuevo IS TRUE)::INT AS clientes_nuevos
FROM cupones c
LEFT JOIN cupones_emitidos ce ON ce.cupon_id = c.id
GROUP BY c.comercio_id, c.id, c.producto, c.tipo_beneficio, c.valor, c.estado;

-- ----------------------------------------------------------------------------
-- 3. DATOS DE PRUEBA (ROSARIO — 5 RUBROS, 12 COMERCIOS)
-- ----------------------------------------------------------------------------

INSERT INTO rubros (nombre, icono, color) VALUES
  ('Gastronomía', 'utensils', '#FF5500'),
  ('Indumentaria', 'shirt', '#7C3AED'),
  ('Tecnología', 'laptop', '#0284C7'),
  ('Estética', 'sparkles', '#DB2777'),
  ('Servicios', 'wrench', '#059669');

INSERT INTO comercios (nombre, direccion, rubro_id, latitud, longitud, email, clave_hash, pin_caja_hash) VALUES
  ('La Brasa Burger', 'Av. Pellegrini 1420, Rosario', 1, -32.9562, -60.6448, 'brasa@demo.com', crypt('demo1234', gen_salt('bf')), crypt('1234', gen_salt('bf'))),
  ('Café del Pasaje', 'Córdoba 1154, Rosario', 1, -32.9465, -60.6382, 'cafe@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Pizzería Don Tito', 'Mendoza 3910, Rosario', 1, -32.9498, -60.6785, 'dontito@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Heladería Río', 'Av. Wheelwright 1680, Rosario', 1, -32.9365, -60.6445, 'rio@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Indumentaria Sur', 'San Luis 1640, Rosario', 2, -32.9489, -60.6461, 'sur@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Pichincha Denim', 'Jujuy 2340, Rosario', 2, -32.9378, -60.6542, 'denim@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('TecnoRosario Fix', 'Sarmiento 845, Rosario', 3, -32.9479, -60.6359, 'tecno@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Mundo Gamer 341', 'Bv. Oroño 920, Rosario', 3, -32.9461, -60.6531, 'gamer@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Barbería El Clásico', 'Salta 2110, Rosario', 4, -32.9394, -60.6512, 'barber@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Estética Calma', '3 de Febrero 1580, Rosario', 4, -32.9519, -60.6469, 'calma@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Lavadero Express Centro', 'Corrientes 1320, Rosario', 5, -32.9528, -60.6414, 'lavadero@demo.com', crypt('demo1234', gen_salt('bf')), NULL),
  ('Bicicletería Parque', 'Bv. Oroño 1850, Rosario', 5, -32.9574, -60.6558, 'bici@demo.com', crypt('demo1234', gen_salt('bf')), NULL);

INSERT INTO cupones (comercio_id, rubro_id, producto, tipo_beneficio, valor, cupo_diario, inicio, fin) VALUES
  (1, 1, 'Hamburguesa Doble Cheddar con Papas', '2x1', NULL, 25, NOW() - INTERVAL '1 day', NOW() + INTERVAL '7 days'),
  (2, 1, 'Café de Especialidad + 2 Medialunas', 'precio_cerrado', 5800.00, 15, NOW() - INTERVAL '1 day', NOW() + INTERVAL '3 hours'),
  (3, 1, 'Pizza Muzzarella Grande al Molde', 'porcentaje', 25, 20, NOW() - INTERVAL '1 day', NOW() + INTERVAL '10 days'),
  (4, 1, 'Cuarto de Helado Artesanal', '2x1', NULL, 18, NOW() - INTERVAL '1 day', NOW() + INTERVAL '5 days'),
  (5, 2, 'Camperas Puffer de Invierno', 'porcentaje', 20, 3, NOW() - INTERVAL '1 day', NOW() + INTERVAL '5 days'),
  (6, 2, 'Jean Recto Clásico Unisex', 'precio_cerrado', 28900.00, 12, NOW() - INTERVAL '1 day', NOW() + INTERVAL '14 days'),
  (7, 3, 'Cambio de Vidrio Templado + Limpieza de Pin', 'precio_cerrado', 8500.00, 10, NOW() - INTERVAL '1 day', NOW() + INTERVAL '12 days'),
  (8, 3, 'Auriculares Inalámbricos Bluetooth', 'porcentaje', 15, 8, NOW() - INTERVAL '1 day', NOW() + INTERVAL '8 days'),
  (9, 4, 'Corte de Pelo + Perfilado de Barba', 'precio_cerrado', 12000.00, 10, NOW() - INTERVAL '1 day', NOW() + INTERVAL '9 days'),
  (10, 4, 'Limpieza Facial Profunda', '2x1', NULL, 6, NOW() - INTERVAL '1 day', NOW() + INTERVAL '6 days'),
  (11, 5, 'Lavado Completo Exterior e Interior Auto', 'porcentaje', 30, 12, NOW() - INTERVAL '1 day', NOW() + INTERVAL '15 days'),
  (12, 5, 'Service Completo de Frenos y Cambios', 'precio_cerrado', 14500.00, 8, NOW() - INTERVAL '1 day', NOW() + INTERVAL '11 days');

INSERT INTO usuarios (telefono, nombre) VALUES
  ('+5493415550101', 'Martín'),
  ('+5493415550102', 'Lucía');

INSERT INTO cupones_emitidos (cupon_id, usuario_id, codigo, emitido_en, vence_en, estado, canjeado_en, monto_venta, cliente_nuevo) VALUES
  (1, 1, 'CL-7K4M9P', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '1 hour', 'canjeado', NOW() - INTERVAL '2 hours', 18500.00, TRUE),
  (5, 1, 'CL-8N2R5X', NOW() - INTERVAL '20 minutes', NOW() + INTERVAL '100 minutes', 'emitido', NULL, NULL, NULL),
  (5, 2, 'CL-3W9T6H', NOW() - INTERVAL '10 minutes', NOW() + INTERVAL '110 minutes', 'emitido', NULL, NULL, NULL);

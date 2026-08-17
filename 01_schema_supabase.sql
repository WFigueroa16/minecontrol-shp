-- Script de Base de Datos para Supabase / PostgreSQL
-- Sistema de Monitoreo de Bombas (Planta Magnética)

-- 1. Tabla de Equipos de Bombeo
CREATE TABLE IF NOT EXISTS equipos_bombeo (
    codigo_shp VARCHAR(50) PRIMARY KEY, -- Código del equipo (ej. 213-121)
    planta VARCHAR(100),
    proceso VARCHAR(100),
    linea VARCHAR(50),
    codigo_sap VARCHAR(50),
    descripcion_equipo TEXT,
    tamano VARCHAR(50),
    standby_de VARCHAR(50),
    marca VARCHAR(100),
    capacidad_hp NUMERIC,
    voltaje_v VARCHAR(50),
    corriente_a VARCHAR(50),
    velocidad_rpm NUMERIC,
    frame VARCHAR(50),
    rodamiento_ll VARCHAR(50),
    rodamiento_la VARCHAR(50),
    frecuencia_cambio_dias INTEGER DEFAULT 1080,
    fecha_ultimo_cambio DATE,
    condicion VARCHAR(20) DEFAULT 'NORMAL', -- NORMAL, PRECAUCION, ALERTA
    motor_spare BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indices para optimizar búsquedas frecuentes
CREATE INDEX IF NOT EXISTS idx_equipos_condicion ON equipos_bombeo(condicion);
CREATE INDEX IF NOT EXISTS idx_equipos_proceso ON equipos_bombeo(proceso);

-- 2. Tabla de Inspecciones Diarias (Mantenimiento Predictivo)
CREATE TABLE IF NOT EXISTS inspecciones (
    id BIGSERIAL PRIMARY KEY,
    equipo_codigo VARCHAR(50) REFERENCES equipos_bombeo(codigo_shp) ON DELETE CASCADE,
    fecha_inspeccion TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    temperatura NUMERIC,      -- En °C
    vibracion_h NUMERIC,      -- Vibración Horizontal (mm/s)
    vibracion_v NUMERIC,      -- Vibración Vertical (mm/s)
    vibracion_a NUMERIC,      -- Vibración Axial (mm/s)
    fuga_aceite BOOLEAN DEFAULT FALSE,
    fuga_pulpa BOOLEAN DEFAULT FALSE,
    nivel_aceite VARCHAR(20) DEFAULT 'NORMAL', -- NORMAL, BAJO, CRITICO
    observaciones TEXT,
    inspector VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indices para inspecciones
CREATE INDEX IF NOT EXISTS idx_inspecciones_equipo ON inspecciones(equipo_codigo);
CREATE INDEX IF NOT EXISTS idx_inspecciones_fecha ON inspecciones(fecha_inspeccion);

-- 3. Vista para calcular automáticamente el próximo cambio y días restantes
CREATE OR REPLACE VIEW v_equipos_estado AS
SELECT 
    e.*,
    (e.fecha_ultimo_cambio + (e.frecuencia_cambio_dias * INTERVAL '1 day'))::DATE AS proximo_cambio_programado,
    CASE 
        WHEN e.fecha_ultimo_cambio IS NULL THEN NULL
        ELSE ((e.fecha_ultimo_cambio + (e.frecuencia_cambio_dias * INTERVAL '1 day'))::DATE - CURRENT_DATE)
    END::INTEGER AS dias_para_proximo_cambio
FROM equipos_bombeo e;

-- 4. Habilitar Seguridad a Nivel de Fila (RLS) en Supabase
ALTER TABLE equipos_bombeo ENABLE ROW LEVEL SECURITY;
ALTER TABLE inspecciones ENABLE ROW LEVEL SECURITY;

-- 5. Crear políticas de acceso (Lectura pública para demo / Escritura abierta para inspecciones rápidas)
CREATE POLICY "Permitir lectura pública de equipos" 
ON equipos_bombeo FOR SELECT 
USING (true);

CREATE POLICY "Permitir lectura pública de inspecciones" 
ON inspecciones FOR SELECT 
USING (true);

CREATE POLICY "Permitir inserción pública de inspecciones" 
ON inspecciones FOR INSERT 
WITH CHECK (true);

-- 6. Trigger para actualizar el campo updated_at en equipos_bombeo
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp_equipos
BEFORE UPDATE ON equipos_bombeo
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

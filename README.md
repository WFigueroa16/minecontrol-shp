# Sistema de Monitoreo de Bombas (Planta Magnética)

Este repositorio contiene el sistema de monitoreo y mantenimiento predictivo de bombas industriales para la Planta Magnética.

## 1. Objetivo del proyecto

Sistema de monitoreo y mantenimiento predictivo de bombas industriales para Planta Magnética (empresa minera, procesos de bombeo de concentrado, relaves, finos, recuperación de agua, etc.). El sistema debe:
- Reemplazar la captura manual en Excel por un flujo digital.
- Mostrar un dashboard con ficha técnica por bomba (historial, condición, próximos mantenimientos).
- Tener un QR físico pegado en cada bomba en planta que abra directamente su ficha desde el celular.
- Incluir un asistente de IA conversacional dentro del dashboard para preguntas en vivo (ej. "¿cuándo toca el próximo mantenimiento de la 213-121?").
- Servir como proyecto de innovación para presentar a gerencia.

## 2. Ruta crítica y estado actual

1. **Base de datos maestra** — Consolidada a partir de datos reales.
2. **Diseño de esquema en la nube (Supabase/Postgres)** — Script SQL listo, pendiente que el usuario cree el proyecto en supabase.com y lo ejecute.
3. **Backend/API** — Siguiente paso. Supabase ya expone REST/API automática una vez creada la tabla; falta definir capa intermedia si se requiere lógica adicional.
4. **Dashboard (frontend)** — Ya existe un prototipo funcional con datos reales embebidos. Falta conectarlo a Supabase real en vez de datos estáticos.
5. **Códigos QR físicos** — Pendiente. El prototipo ya tiene el espacio de UI reservado para esto.
6. **Módulo de IA conversacional** — Pendiente, no iniciado.
7. **Piloto y presentación a gerencia** — Pendiente.

## 3. Estructura de Archivos Esperada

- `Maestro_Bombas_Motores.xlsx` — Excel maestro con las 167 filas, fórmulas de próximo cambio, semáforo de condición y hoja resumen.
- `01_schema_supabase.sql` — Script SQL listo para pegar en Supabase (tabla `equipos_bombeo`, tabla `inspecciones`, vista `v_equipos_estado`).
- `02_equipos_bombeo_datos.csv` — Los 167 registros limpios y con nombres de columna en snake_case.
- `dashboard_bombas.jsx` — Prototipo funcional del dashboard en React.

## 4. Diseño Estético y Visual
- **Fondo**: `#0A0E14` (grafito casi negro), paneles `#121826` / `#171F2E`.
- **Acento de datos**: cian `#22D3C7`.
- **Estados**: Normal `#34D399`, Precaución `#FBBF24`, Alerta `#F87171`.
- **Tipografías**: `Oswald` (títulos/nameplates), `Inter` (cuerpo), `JetBrains Mono` (códigos y datos técnicos).

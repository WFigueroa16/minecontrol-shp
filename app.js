// MINETRAK PRO — Lógica de Control e Integración Gráfica
// Planta Magnética — Sistema de Monitoreo Predictivo y Control Operacional

let dbData = []; // Datos activos en memoria
let supabaseClient = null;

// Instancias de Chart.js para evitar fugas de memoria y solapamientos
let chartCondition = null;
let chartTimeline = null;
let chartProcesses = null;
let pumpTrendChart = null;

// Instancias de Chart.js para gráficos históricos
let chartHistoryCriticism = null;
let chartHistoryCompliance = null;
let chartHistoryMtbf = null;

// Bases de datos simuladas para Mantenimiento y Seguridad
let maintenanceTasks = [];
let lotoLogs = [];
let attachedPhotoBase64 = null; // Almacén de foto en base64 para anomalías

// Inicialización de la aplicación al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

// Inicializar la aplicación y cargar datos (Supabase o Fallback Local)
async function initApp() {
    const supUrl = localStorage.getItem('supabase_url');
    const supKey = localStorage.getItem('supabase_key');
    const statusBadge = document.getElementById('connection-status');
    const statusText = statusBadge.querySelector('.status-text');

    if (supUrl && supKey) {
        try {
            supabaseClient = supabase.createClient(supUrl, supKey);
            statusText.textContent = "Conectando...";
            
            const { data, error } = await supabaseClient
                .from('v_equipos_estado')
                .select('*')
                .order('codigo_shp', { ascending: true });

            if (error) throw error;

            dbData = data;
            statusBadge.className = "status-badge online";
            statusText.textContent = "Supabase Cloud";
            console.log("Datos cargados desde Supabase:", dbData.length, "registros");
        } catch (err) {
            console.warn("Fallo de conexión a Supabase, cargando local:", err);
            loadLocalData();
            statusBadge.className = "status-badge offline";
            statusText.textContent = "Local (Offline)";
        }
    } else {
        loadLocalData();
        statusBadge.className = "status-badge offline";
        statusText.textContent = "Local (Offline)";
    }

    // Generar bases de datos de prueba asociadas a los equipos activos
    generateMockData();

    // Procesar datos e inicializar UI
    calculateKPIs(dbData);
    populateProcessFilter(dbData);
    renderPumpCards(dbData);
    
    // Inicializar gráficos en la pestaña por defecto (Dashboard)
    renderGlobalCharts(dbData);
    
    lucide.createIcons();

    // Comprobar parámetros de URL (Redirección física QR)
    const urlParams = new URLSearchParams(window.location.search);
    const targetBomba = urlParams.get('bomba');
    if (targetBomba) {
        setTimeout(() => {
            openPumpDetails(targetBomba);
        }, 300);
    }
}

// Cargar datos locales del maestro (Fallback offline)
function loadLocalData() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    dbData = BOMBAS_DATA.map(bomba => {
        let proximo_cambio_programado = null;
        let dias_para_proximo_cambio = null;

        if (bomba.fecha_ultimo_cambio) {
            const [year, month, day] = bomba.fecha_ultimo_cambio.split('-').map(Number);
            const fechaUltimo = new Date(year, month - 1, day);
            
            const proximo = new Date(fechaUltimo);
            proximo.setDate(fechaUltimo.getDate() + (bomba.frecuencia_cambio_dias || 1080));
            
            const yyyy = proximo.getFullYear();
            const mm = String(proximo.getMonth() + 1).padStart(2, '0');
            const dd = String(proximo.getDate()).padStart(2, '0');
            proximo_cambio_programado = `${yyyy}-${mm}-${dd}`;

            const diffTime = proximo.getTime() - today.getTime();
            dias_para_proximo_cambio = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }

        return {
            ...bomba,
            proximo_cambio_programado,
            dias_para_proximo_cambio
        };
    });

    console.log("Base de datos local activa:", dbData.length, "registros");
}

// Generador de datos de prueba dinámicos (Mantenimiento y Seguridad LOTO)
function generateMockData() {
    const codePumps = dbData.map(b => b.codigo_shp);
    const alertPumps = dbData.filter(b => b.condicion === 'ALERTA').map(b => b.codigo_shp);
    const cautionPumps = dbData.filter(b => b.condicion === 'PRECAUCION').map(b => b.codigo_shp);
    const normalPumps = dbData.filter(b => b.condicion === 'NORMAL').map(b => b.codigo_shp);

    // 1. ÓRDENES DE TRABAJO (MANTENIMIENTO)
    maintenanceTasks = [
        {
            ot: "OT-8901",
            bomba: alertPumps[0] || "213-101",
            trabajo: "Reemplazo inmediato de rodamiento LA (Alta Temperatura)",
            fecha: "2026-08-15",
            tecnico: "Pedro Pérez",
            prioridad: "CRÍTICA",
            estado: "ATRASADO"
        },
        {
            ot: "OT-8902",
            bomba: cautionPumps[0] || "213-108",
            trabajo: "Engrase y lubricación predictiva de rodamientos",
            fecha: "2026-08-16",
            tecnico: "Carlos Ramos",
            prioridad: "ALTA",
            estado: "PROGRAMADO"
        },
        {
            ot: "OT-8903",
            bomba: cautionPumps[1] || "213-113",
            trabajo: "Alineamiento láser de acoplamiento de motor",
            fecha: "2026-08-17",
            tecnico: "Juan Gomez",
            prioridad: "ALTA",
            estado: "PROGRAMADO"
        },
        {
            ot: "OT-8904",
            bomba: normalPumps[0] || "213-121",
            trabajo: "Inspección termográfica de borneras eléctricas",
            fecha: "2026-08-12",
            tecnico: "Luis Torres",
            prioridad: "MEDIA",
            estado: "COMPLETADO"
        },
        {
            ot: "OT-8905",
            bomba: alertPumps[1] || "213-135",
            trabajo: "Alineamiento térmico e inspección de vibración axial",
            fecha: "2026-08-14",
            tecnico: "Pedro Pérez",
            prioridad: "CRÍTICA",
            estado: "ATRASADO"
        },
        {
            ot: "OT-8906",
            bomba: cautionPumps[2] || "213-114",
            trabajo: "Cambio preventivo de rodamiento LL (Programado)",
            fecha: "2026-08-18",
            tecnico: "Carlos Ramos",
            prioridad: "ALTA",
            estado: "PROGRAMADO"
        },
        {
            ot: "OT-8907",
            bomba: normalPumps[1] || "213-122",
            trabajo: "Ajuste de pernos de anclaje de base portacojinete",
            fecha: "2026-08-13",
            tecnico: "Juan Gomez",
            prioridad: "BAJA",
            estado: "COMPLETADO"
        },
        {
            ot: "OT-8908",
            bomba: cautionPumps[3] || "213-231",
            trabajo: "Inspección predictiva de holgura mecánica",
            fecha: "2026-08-19",
            tecnico: "Luis Torres",
            prioridad: "MEDIA",
            estado: "PROGRAMADO"
        },
        {
            ot: "OT-8909",
            bomba: normalPumps[2] || "213-211",
            trabajo: "Mantenimiento preventivo anual (Overhaul parcial)",
            fecha: "2026-08-10",
            tecnico: "Pedro Pérez",
            prioridad: "MEDIA",
            estado: "COMPLETADO"
        },
        {
            ot: "OT-8910",
            bomba: normalPumps[3] || "213-212",
            trabajo: "Monitoreo de descargas parciales y aislamiento",
            fecha: "2026-08-22",
            tecnico: "Carlos Ramos",
            prioridad: "BAJA",
            estado: "PROGRAMADO"
        }
    ];

    // 2. BLOQUEOS LOTO (SEGURIDAD)
    lotoLogs = [
        {
            tarjeta: "LOTO-045",
            bomba: alertPumps[0] || "213-101",
            punto: "Interruptor de Fuerza Tablero T-21",
            candado: "Rojo / Lock-88 (Dep. Mecánica)",
            responsable: "Pedro Pérez",
            hora: "08:15 AM - 15/08",
            estado: "BLOQUEADO"
        },
        {
            tarjeta: "LOTO-046",
            bomba: alertPumps[1] || "213-135",
            punto: "Válvula de Entrada Pulpa de Concentrado",
            candado: "Rojo / Lock-44 (Dep. Mecánica)",
            responsable: "Pedro Pérez",
            hora: "09:00 AM - 15/08",
            estado: "BLOQUEADO"
        },
        {
            tarjeta: "LOTO-047",
            bomba: cautionPumps[1] || "213-113",
            punto: "Interruptor Eléctrico Subestación SE-03",
            candado: "Azul / Lock-12 (Dep. Eléctrica)",
            responsable: "Juan Gomez",
            hora: "10:30 AM - 15/08",
            estado: "BLOQUEADO"
        },
        {
            tarjeta: "LOTO-048",
            bomba: normalPumps[0] || "213-121",
            punto: "Interruptor Eléctrico Subestación SE-03",
            candado: "Verde / Liberado (Sin candado)",
            responsable: "Luis Torres",
            hora: "11:45 AM - 14/08",
            estado: "LIBERADO"
        }
    ];
}

// Enlazar listeners de eventos
function setupEventListeners() {
    // Filtros de búsqueda y combos
    document.getElementById('search-input').addEventListener('input', filterData);
    document.getElementById('filter-proceso').addEventListener('change', filterData);
    document.getElementById('filter-condicion').addEventListener('change', filterData);

    // Barra de búsqueda global en cabecera superior
    document.getElementById('global-search-input').addEventListener('input', (e) => {
        const val = e.target.value;
        document.getElementById('search-input').value = val;
        filterData();
    });

    // Pestañas del Sidebar izquierdo
    document.getElementById('tab-btn-charts').addEventListener('click', () => switchTab('charts'));
    document.getElementById('tab-btn-list').addEventListener('click', () => switchTab('list'));
    document.getElementById('tab-btn-maintenance').addEventListener('click', () => switchTab('maintenance'));
    document.getElementById('tab-btn-safety').addEventListener('click', () => switchTab('safety'));
    document.getElementById('tab-btn-history').addEventListener('click', () => switchTab('history'));

    // Pestañas de la Barra Inferior Móvil
    document.getElementById('mobile-btn-charts').addEventListener('click', () => switchTab('charts'));
    document.getElementById('mobile-btn-list').addEventListener('click', () => switchTab('list'));
    document.getElementById('mobile-btn-maintenance').addEventListener('click', () => switchTab('maintenance'));
    document.getElementById('mobile-btn-safety').addEventListener('click', () => switchTab('safety'));
    document.getElementById('mobile-btn-history').addEventListener('click', () => switchTab('history'));



    // Botón de parada de emergencia (Header)
    document.getElementById('btn-emergency').addEventListener('click', () => {
        alert("SIMULADOR DE ALARMA: Parada técnica general enviada al módulo de PLC de Planta Magnética. En producción real, esto gatilla enclavamientos de seguridad en motores.");
    });

    // Botón para exportar CSV
    document.getElementById('btn-export-csv').addEventListener('click', exportDataToCsv);

    // Buscador interno de la pestaña de Mantenimiento
    document.getElementById('maintenance-search-input').addEventListener('input', renderMaintenanceTable);

    // Abrir/Cerrar Asistente de IA (Slide-over Flotante)
    document.getElementById('btn-toggle-chat').addEventListener('click', () => {
        document.getElementById('ai-chat-slideover').classList.add('open');
    });
    document.getElementById('btn-close-chat').addEventListener('click', closeChat);
    document.getElementById('ai-chat-close-backdrop').addEventListener('click', closeChat);

    // Asistente de IA (Chat Form submit)
    document.getElementById('ai-input-form').addEventListener('submit', handleAiMessage);
    
    // Consultas rápidas en el chat
    document.getElementById('ai-chat-history').addEventListener('click', (e) => {
        if (e.target.classList.contains('quick-query')) {
            const query = e.target.textContent;
            const input = document.getElementById('ai-user-input');
            input.value = query;
            input.focus();
        }
    });



    // Modales de configuración y paneles
    document.getElementById('btn-settings').addEventListener('click', openSettingsModal);
    document.getElementById('btn-close-settings').addEventListener('click', closeSettingsModal);
    document.getElementById('settings-form').addEventListener('submit', saveSettings);
    document.getElementById('btn-clear-settings').addEventListener('click', clearSettings);

    document.getElementById('btn-close-slideover').addEventListener('click', closeSlideover);
    document.getElementById('slideover-close-backdrop').addEventListener('click', closeSlideover);

    // Eventos para el Reporte de Anomalías
    document.getElementById('btn-report-anomaly').addEventListener('click', () => {
        const code = document.getElementById('detail-code-badge').textContent;
        document.getElementById('anomaly-pump-code').value = code;
        
        // Reset del formulario de reporte
        document.getElementById('anomaly-form').reset();
        document.getElementById('photo-preview-container').style.display = 'none';
        document.getElementById('photo-preview-img').src = '';
        document.getElementById('photo-upload-zone').style.display = 'flex';
        attachedPhotoBase64 = null;

        closeSlideover();
        document.getElementById('anomaly-modal').classList.add('open');
    });

    const closeAnomalyModal = () => {
        document.getElementById('anomaly-modal').classList.remove('open');
    };
    document.getElementById('btn-close-anomaly').addEventListener('click', closeAnomalyModal);
    document.getElementById('btn-cancel-anomaly').addEventListener('click', closeAnomalyModal);

    document.getElementById('photo-upload-zone').addEventListener('click', () => {
        document.getElementById('anomaly-photo').click();
    });

    document.getElementById('anomaly-photo').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            attachedPhotoBase64 = event.target.result;
            document.getElementById('photo-preview-img').src = attachedPhotoBase64;
            document.getElementById('photo-preview-container').style.display = 'block';
            document.getElementById('photo-upload-zone').style.display = 'none';
        };
        reader.readAsDataURL(file);
    });

    document.getElementById('btn-remove-photo').addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('anomaly-photo').value = '';
        document.getElementById('photo-preview-container').style.display = 'none';
        document.getElementById('photo-preview-img').src = '';
        document.getElementById('photo-upload-zone').style.display = 'flex';
        attachedPhotoBase64 = null;
    });

    document.getElementById('anomaly-form').addEventListener('submit', sendAnomalyReport);
}

// ==========================================
// FILTROS Y RENDERIZADO (MINETRAK CARD STYLE)
// ==========================================

function populateProcessFilter(data) {
    const filter = document.getElementById('filter-proceso');
    const procesos = [...new Set(data.map(b => b.proceso).filter(Boolean))].sort();
    
    filter.innerHTML = '<option value="ALL">Todos los procesos</option>';
    procesos.forEach(proc => {
        const option = document.createElement('option');
        option.value = proc;
        option.textContent = proc;
        filter.appendChild(option);
    });
}

function calculateKPIs(data) {
    const total = data.length;
    const normal = data.filter(b => b.condicion === 'NORMAL').length;
    const caution = data.filter(b => b.condicion === 'PRECAUCION').length;
    const alert = data.filter(b => b.condicion === 'ALERTA').length;

    // Actualizar valores
    document.getElementById('val-kpi-total').textContent = total;
    document.getElementById('val-kpi-normal').textContent = normal;
    document.getElementById('val-kpi-caution').textContent = caution;
    document.getElementById('val-kpi-alert').textContent = alert;

    // Actualizar porcentajes / leyendas
    const pctNormal = total > 0 ? ((normal / total) * 100).toFixed(0) : 0;
    document.getElementById('pct-kpi-normal').textContent = `↗ ${pctNormal}%`;
}

function filterData() {
    const searchVal = document.getElementById('search-input').value.toLowerCase().trim();
    const procesoVal = document.getElementById('filter-proceso').value;
    const condicionVal = document.getElementById('filter-condicion').value;

    const filtered = dbData.filter(b => {
        const matchSearch = !searchVal || 
            (b.codigo_shp && b.codigo_shp.toLowerCase().includes(searchVal)) ||
            (b.descripcion_equipo && b.descripcion_equipo.toLowerCase().includes(searchVal)) ||
            (b.codigo_sap && b.codigo_sap.toLowerCase().includes(searchVal));

        const matchProceso = procesoVal === 'ALL' || b.proceso === procesoVal;
        const matchCondicion = condicionVal === 'ALL' || b.condicion === condicionVal;

        return matchSearch && matchProceso && matchCondicion;
    });

    renderPumpCards(filtered);
}

function renderPumpCards(data) {
    const grid = document.getElementById('pump-cards-grid');
    const countText = document.getElementById('pump-count-text');
    
    countText.textContent = `Mostrando ${data.length} equipo${data.length === 1 ? '' : 's'}`;

    if (data.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <i data-lucide="alert-circle" style="width: 28px; height: 28px; color: var(--color-secondary);"></i>
                <p>No se encontraron equipos bajo los filtros aplicados.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    grid.innerHTML = '';
    data.forEach(b => {
        const card = document.createElement('div');
        const cond = b.condicion || 'NORMAL';
        const condClass = `cond-${cond.toLowerCase()}`;
        card.className = `nameplate-card ${condClass}`;
        card.setAttribute('data-code', b.codigo_shp);
        
        // Etiqueta legible según condición
        const condLabel = cond === 'NORMAL' ? 'Normal' : (cond === 'PRECAUCION' ? 'Precaución' : 'Alerta Crítica');

        // Valores de parámetros simulados de forma consistente
        let seed = 0;
        for (let i = 0; i < b.codigo_shp.length; i++) {
            seed += b.codigo_shp.charCodeAt(i);
        }
        const randVib = (seed % 10) / 10;
        const randTemp = (seed % 15);
        
        let cardVib = "N/D";
        let cardTemp = "N/D";
        
        if (cond === 'NORMAL') {
            cardVib = `${(1.1 + randVib * 0.7).toFixed(1)} mm/s`;
            cardTemp = `${(36 + randTemp * 0.5).toFixed(0)} °C`;
        } else if (cond === 'PRECAUCION') {
            cardVib = `${(2.4 + randVib * 1.1).toFixed(1)} mm/s`;
            cardTemp = `${(47 + randTemp * 0.8).toFixed(0)} °C`;
        } else { // ALERTA
            cardVib = `${(5.2 + randVib * 3.4).toFixed(1)} mm/s`;
            cardTemp = `${(75 + randTemp * 1.1).toFixed(0)} °C`;
        }

        // Estructura idéntica al mockup
        card.innerHTML = `
            <div class="nameplate-header">
                <span class="nameplate-badge">${condLabel}</span>
                <i data-lucide="activity" class="card-icon"></i>
            </div>
            <h4 class="nameplate-title">Pump ${b.codigo_shp}</h4>
            <p class="nameplate-subtitle">${b.proceso || 'BOMBA INDUSTRIAL'}</p>
            
            <div class="card-parameter-grid">
                <div class="parameter-box">
                    <span class="param-label">Vibración</span>
                    <span class="param-val">${cardVib}</span>
                </div>
                <div class="parameter-box">
                    <span class="param-label">Temperatura</span>
                    <span class="param-val">${cardTemp}</span>
                </div>
            </div>
            
            <button class="btn-card-details">Ver Detalles</button>
        `;

        // Permitir clic en toda la tarjeta o en el botón
        card.addEventListener('click', () => openPumpDetails(b.codigo_shp));
        grid.appendChild(card);
    });

    lucide.createIcons();
}

// ==========================================
// RENDERIZADO DE TABLAS DE NUEVAS PESTAÑAS
// ==========================================

// Pestaña Mantenimiento: Renderizar tabla de OTs
function renderMaintenanceTable() {
    const query = document.getElementById('maintenance-search-input').value.toLowerCase().trim();
    const tbody = document.getElementById('maintenance-table-body');
    
    const filtered = maintenanceTasks.filter(t => {
        return !query || 
            t.ot.toLowerCase().includes(query) ||
            t.bomba.toLowerCase().includes(query) ||
            t.trabajo.toLowerCase().includes(query) ||
            t.tecnico.toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                    No se encontraron órdenes de trabajo activas.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = '';
    filtered.forEach(t => {
        const tr = document.createElement('tr');
        
        let priorityClass = 'priority-low';
        if (t.prioridad === 'CRÍTICA') priorityClass = 'priority-high';
        else if (t.prioridad === 'ALTA') priorityClass = 'priority-medium';

        let statusClass = 'status-ot-programado';
        if (t.estado === 'COMPLETADO') statusClass = 'status-ot-completado';
        else if (t.estado === 'ATRASADO') statusClass = 'status-ot-atrasado';

        tr.innerHTML = `
            <td style="padding: 0.75rem 1rem; font-family: var(--font-mono); font-weight: 600; color: var(--text-primary);">${t.ot}</td>
            <td style="padding: 0.75rem 1rem;">
                <a href="#" class="table-link" onclick="openPumpDetails('${t.bomba}'); return false;">${t.bomba}</a>
            </td>
            <td style="padding: 0.75rem 1rem; color: var(--text-secondary); font-weight: 500;">${t.trabajo}</td>
            <td style="padding: 0.75rem 1rem; font-family: var(--font-mono);">${fmtDate(t.fecha)}</td>
            <td style="padding: 0.75rem 1rem; color: var(--text-secondary);">${t.tecnico}</td>
            <td style="padding: 0.75rem 1rem;" class="${priorityClass}">${t.prioridad}</td>
            <td style="padding: 0.75rem 1rem;">
                <span class="status-badge-table ${statusClass}">${t.estado}</span>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Pestaña Seguridad: Renderizar KPIs y tabla de bloqueos LOTO
function renderSafetySection() {
    const tbody = document.getElementById('loto-table-body');
    const activeLotosCount = lotoLogs.filter(l => l.estado === 'BLOQUEADO').length;

    // Actualizar KPI de bloqueos activos en la vista de Seguridad
    document.getElementById('safety-active-loto').textContent = activeLotosCount;

    tbody.innerHTML = '';
    lotoLogs.forEach(l => {
        const tr = document.createElement('tr');
        
        let statusClass = 'status-loto-bloqueado';
        if (l.estado === 'LIBERADO') statusClass = 'status-loto-liberado';

        tr.innerHTML = `
            <td style="padding: 0.75rem 1rem; font-family: var(--font-mono); font-weight: 600; color: var(--text-primary);">${l.tarjeta}</td>
            <td style="padding: 0.75rem 1rem;">
                <a href="#" class="table-link" onclick="openPumpDetails('${l.bomba}'); return false;">${l.bomba}</a>
            </td>
            <td style="padding: 0.75rem 1rem; color: var(--text-secondary);">${l.punto}</td>
            <td style="padding: 0.75rem 1rem; font-family: var(--font-mono); color: var(--text-secondary);">${l.candado}</td>
            <td style="padding: 0.75rem 1rem; color: var(--text-secondary);">${l.responsable}</td>
            <td style="padding: 0.75rem 1rem; font-family: var(--font-mono);">${l.hora}</td>
            <td style="padding: 0.75rem 1rem;">
                <span class="status-badge-table ${statusClass}">${l.estado}</span>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ==========================================
// EXPORTAR REPORTE A CSV (UTILIDAD REAL)
// ==========================================
function exportDataToCsv() {
    const headers = ["codigo_shp", "planta", "proceso", "linea", "codigo_sap", "descripcion_equipo", "tamano", "marca", "capacidad_hp", "velocidad_rpm", "condicion", "fecha_ultimo_cambio", "proximo_cambio_programado", "dias_para_proximo_cambio"];
    let csvContent = "\uFEFF"; // BOM para asegurar codificación UTF-8 en Excel
    csvContent += headers.join(",") + "\n";
    
    // Obtener los datos filtrados actualmente
    const searchVal = document.getElementById('search-input').value.toLowerCase().trim();
    const procesoVal = document.getElementById('filter-proceso').value;
    const condicionVal = document.getElementById('filter-condicion').value;

    const filtered = dbData.filter(b => {
        const matchSearch = !searchVal || 
            (b.codigo_shp && b.codigo_shp.toLowerCase().includes(searchVal)) ||
            (b.descripcion_equipo && b.descripcion_equipo.toLowerCase().includes(searchVal)) ||
            (b.codigo_sap && b.codigo_sap.toLowerCase().includes(searchVal));
        const matchProceso = procesoVal === 'ALL' || b.proceso === procesoVal;
        const matchCondition = condicionVal === 'ALL' || b.condicion === condicionVal;
        return matchSearch && matchProceso && matchCondition;
    });

    filtered.forEach(item => {
        const row = headers.map(header => {
            let val = item[header] !== null && item[header] !== undefined ? String(item[header]) : "";
            // Escapar comillas dobles y envolver cadenas en comillas
            if (val.includes(",") || val.includes('"') || val.includes("\n")) {
                val = `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        });
        csvContent += row.join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `reporte_monitoreo_bombas_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ==========================================
// DETAILS SLIDE-OVER (FICHA TECNICA CLARA)
// ==========================================

let qrCodeGenerator = null;

function openPumpDetails(codigo) {
    const bomba = dbData.find(b => b.codigo_shp === codigo);
    if (!bomba) return;

    document.getElementById('detail-code-badge').textContent = bomba.codigo_shp;
    document.getElementById('detail-title').textContent = `Pump ${bomba.codigo_shp}`;
    document.getElementById('detail-subtitle').textContent = bomba.descripcion_equipo || 'Detalle técnico';

    // Banner de Condición
    const banner = document.getElementById('detail-condition-banner');
    const valCond = document.getElementById('detail-condition-value');
    valCond.textContent = bomba.condicion === 'NORMAL' ? 'NORMAL' : (bomba.condicion === 'PRECAUCION' ? 'PRECAUCIÓN' : 'ALERTA CRÍTICA');
    banner.className = `detail-banner slide-${(bomba.condicion || 'NORMAL').toLowerCase()}`;

    // Rodamientos
    const lastChangeText = bomba.fecha_ultimo_cambio ? fmtDate(bomba.fecha_ultimo_cambio) : 'No Registrado';
    const nextChangeText = bomba.proximo_cambio_programado ? fmtDate(bomba.proximo_cambio_programado) : 'No Calculado';
    
    document.getElementById('detail-last-change').textContent = lastChangeText;
    document.getElementById('detail-next-change').textContent = nextChangeText;

    // Progreso
    const progressBar = document.getElementById('detail-maintenance-progress');
    const daysRemainingText = document.getElementById('detail-days-remaining');

    if (bomba.dias_para_proximo_cambio !== null && bomba.frecuencia_cambio_dias) {
        const total = bomba.frecuencia_cambio_dias;
        const remaining = bomba.dias_para_proximo_cambio;
        const elapsed = Math.max(0, total - remaining);
        const pct = Math.min(100, Math.max(0, (elapsed / total) * 100));

        progressBar.style.width = `${pct}%`;
        
        if (remaining < 30) {
            progressBar.style.backgroundColor = 'var(--color-red)';
            daysRemainingText.innerHTML = `<span class="text-red">¡CAMBIO REQUERIDO! Quedan ${remaining} días.</span>`;
        } else if (remaining < 90) {
            progressBar.style.backgroundColor = 'var(--color-yellow)';
            daysRemainingText.innerHTML = `<span class="text-yellow">Precaución operacional. Quedan ${remaining} días.</span>`;
        } else {
            progressBar.style.backgroundColor = 'var(--color-green)';
            daysRemainingText.innerHTML = `<span class="text-green">Estable. Quedan ${remaining} días.</span>`;
        }
    } else {
        progressBar.style.width = '0%';
        progressBar.style.backgroundColor = 'var(--color-secondary)';
        daysRemainingText.textContent = 'Sin historial de fecha de cambio para cálculos.';
    }

    // Datos Ficha
    document.getElementById('detail-marca').textContent = val(bomba.marca);
    document.getElementById('detail-capacidad').textContent = bomba.capacidad_hp ? `${bomba.capacidad_hp} HP` : 'No tiene';
    document.getElementById('detail-voltaje').textContent = val(bomba.voltaje_v);
    document.getElementById('detail-corriente').textContent = val(bomba.corriente_a);
    document.getElementById('detail-rpm').textContent = bomba.velocidad_rpm ? `${bomba.velocidad_rpm} RPM` : 'No tiene';
    document.getElementById('detail-frame').textContent = val(bomba.frame);
    document.getElementById('detail-rod-ll').textContent = val(bomba.rodamiento_ll);
    document.getElementById('detail-rod-la').textContent = val(bomba.rodamiento_la);

    document.getElementById('detail-planta').textContent = val(bomba.planta);
    document.getElementById('detail-proceso').textContent = val(bomba.proceso);
    document.getElementById('detail-linea').textContent = val(bomba.linea);
    document.getElementById('detail-tamano').textContent = val(bomba.tamano);
    document.getElementById('detail-sap').textContent = val(bomba.codigo_sap);
    document.getElementById('detail-standby').textContent = val(bomba.standby_de);
    document.getElementById('detail-spare').textContent = bomba.motor_spare === true ? 'Sí' : (bomba.motor_spare === false ? 'No' : 'No Registrado');

    // QR
    const qrContainer = document.getElementById('qr-code-canvas');
    qrContainer.innerHTML = '';
    
    const baseUrl = window.location.href.split('?')[0];
    const qrUrl = `${baseUrl}?bomba=${bomba.codigo_shp}`;

    try {
        qrCodeGenerator = new QRCode(qrContainer, {
            text: qrUrl,
            width: 115,
            height: 115,
            colorDark : "#004A99",
            colorLight : "#FFFFFF",
            correctLevel : QRCode.CorrectLevel.H
        });
    } catch (err) {
        console.error("Fallo al generar QR:", err);
        qrContainer.innerHTML = `<span style="font-size: 0.7rem; color: var(--text-muted);">Error de QR</span>`;
    }

    // Renderizar gráfico específico
    renderPumpTrendChart(bomba);

    document.getElementById('details-slideover').classList.add('open');
}

function closeSlideover() {
    document.getElementById('details-slideover').classList.remove('open');
}

// ==========================================
// CONFIGURACION (MODALES SETTINGS)
// ==========================================

function openSettingsModal() {
    document.getElementById('sup-url').value = localStorage.getItem('supabase_url') || '';
    document.getElementById('sup-anon-key').value = localStorage.getItem('supabase_key') || '';
    document.getElementById('sup-alert-email').value = localStorage.getItem('alert_email') || '';
    document.getElementById('sup-emailjs-service').value = localStorage.getItem('emailjs_service') || '';
    document.getElementById('sup-emailjs-template').value = localStorage.getItem('emailjs_template') || '';
    document.getElementById('sup-emailjs-key').value = localStorage.getItem('emailjs_key') || '';
    document.getElementById('settings-modal').classList.add('open');
}

function closeSettingsModal() {
    document.getElementById('settings-modal').classList.remove('open');
}

function saveSettings(e) {
    e.preventDefault();
    const url = document.getElementById('sup-url').value.trim();
    const key = document.getElementById('sup-anon-key').value.trim();
    const email = document.getElementById('sup-alert-email').value.trim();
    const eService = document.getElementById('sup-emailjs-service').value.trim();
    const eTemplate = document.getElementById('sup-emailjs-template').value.trim();
    const eKey = document.getElementById('sup-emailjs-key').value.trim();

    if (url && key) {
        localStorage.setItem('supabase_url', url);
        localStorage.setItem('supabase_key', key);
    } else {
        localStorage.removeItem('supabase_url');
        localStorage.removeItem('supabase_key');
    }

    if (email) {
        localStorage.setItem('alert_email', email);
    } else {
        localStorage.removeItem('alert_email');
    }

    if (eService && eTemplate && eKey) {
        localStorage.setItem('emailjs_service', eService);
        localStorage.setItem('emailjs_template', eTemplate);
        localStorage.setItem('emailjs_key', eKey);
    } else {
        localStorage.removeItem('emailjs_service');
        localStorage.removeItem('emailjs_template');
        localStorage.removeItem('emailjs_key');
    }

    closeSettingsModal();
    initApp();
}

function clearSettings() {
    localStorage.removeItem('supabase_url');
    localStorage.removeItem('supabase_key');
    localStorage.removeItem('alert_email');
    localStorage.removeItem('emailjs_service');
    localStorage.removeItem('emailjs_template');
    localStorage.removeItem('emailjs_key');
    
    document.getElementById('sup-url').value = '';
    document.getElementById('sup-anon-key').value = '';
    document.getElementById('sup-alert-email').value = '';
    document.getElementById('sup-emailjs-service').value = '';
    document.getElementById('sup-emailjs-template').value = '';
    document.getElementById('sup-emailjs-key').value = '';
    
    closeSettingsModal();
    initApp();
}

window.openPumpDetails = openPumpDetails;

// ==========================================
// LOGICA DE PESTAÑAS (TAB SWITCHING COMPLETO)
// ==========================================
function switchTab(tabName) {
    // Todos los de la barra lateral (desktop) y barra inferior (mobile)
    const tabs = ['charts', 'list', 'maintenance', 'safety', 'history'];
    
    // Desactivar todos los botones y ocultar vistas
    tabs.forEach(t => {
        const btn = document.getElementById(`tab-btn-${t}`);
        const mobBtn = document.getElementById(`mobile-btn-${t}`);
        const view = document.getElementById(`view-${t === 'list' ? 'list' : (t === 'charts' ? 'charts' : t)}`);
        
        if (btn) btn.classList.remove('active');
        if (mobBtn) mobBtn.classList.remove('active');
        if (view) view.classList.remove('active');
    });

    // Activar botón seleccionado y mostrar vista correspondiente
    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    const activeMobBtn = document.getElementById(`mobile-btn-${tabName}`);
    const activeView = document.getElementById(`view-${tabName === 'list' ? 'list' : (tabName === 'charts' ? 'charts' : tabName)}`);
    
    if (activeBtn) activeBtn.classList.add('active');
    if (activeMobBtn) activeMobBtn.classList.add('active');
    if (activeView) activeView.classList.add('active');

    // Desencadenar lógica específica según la pestaña cargada
    if (tabName === 'charts') {
        renderGlobalCharts(dbData);
    } else if (tabName === 'maintenance') {
        renderMaintenanceTable();
    } else if (tabName === 'safety') {
        renderSafetySection();
    } else if (tabName === 'history') {
        renderHistoryCharts();
    }
}

// ==========================================
// RENDERIZADO DE GRAFICOS GLOBALES (LIGHT THEME)
// ==========================================
function renderGlobalCharts(data) {
    if (typeof Chart === 'undefined') {
        console.warn("Chart.js no está cargado.");
        return;
    }

    const normal = data.filter(b => b.condicion === 'NORMAL').length;
    const caution = data.filter(b => b.condicion === 'PRECAUCION').length;
    const alert = data.filter(b => b.condicion === 'ALERTA').length;

    if (chartCondition) {
        chartCondition.destroy();
    }
    
    const ctxCond = document.getElementById('chart-condition').getContext('2d');
    chartCondition = new Chart(ctxCond, {
        type: 'doughnut',
        data: {
            labels: ['Normal', 'Precaución', 'Alerta'],
            datasets: [{
                data: [normal, caution, alert],
                backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
                borderColor: '#FFFFFF',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#475569',
                        font: { family: 'Inter', size: 11, weight: '500' }
                    }
                }
            },
            cutout: '72%'
        }
    });

    const monthsNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const today = new Date();
    const next12Months = [];

    for (let i = 0; i < 12; i++) {
        const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
        const yStr = d.getFullYear();
        const mStr = String(d.getMonth() + 1).padStart(2, '0');
        const label = `${monthsNames[d.getMonth()]} ${String(yStr).substring(2)}`;
        next12Months.push({
            year: d.getFullYear(),
            month: d.getMonth(),
            label: label,
            key: `${yStr}-${mStr}`,
            count: 0
        });
    }

    data.forEach(b => {
        if (b.proximo_cambio_programado) {
            const [y, m] = b.proximo_cambio_programado.split('-');
            const match = next12Months.find(mObj => mObj.key === `${y}-${m}`);
            if (match) {
                match.count++;
            }
        }
    });

    if (chartTimeline) {
        chartTimeline.destroy();
    }

    const ctxTime = document.getElementById('chart-timeline').getContext('2d');
    chartTimeline = new Chart(ctxTime, {
        type: 'bar',
        data: {
            labels: next12Months.map(m => m.label),
            datasets: [{
                label: 'Reemplazos Programados',
                data: next12Months.map(m => m.count),
                backgroundColor: 'rgba(0, 74, 153, 0.65)',
                borderColor: '#004A99',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#475569', font: { family: 'Inter', size: 10 } }
                },
                y: {
                    grid: { color: 'rgba(0, 0, 0, 0.04)' },
                    ticks: { color: '#475569', font: { family: 'Inter', size: 10 } }
                }
            }
        }
    });

    const procesos = [...new Set(data.map(b => b.proceso).filter(Boolean))];
    const processStats = procesos.map(proc => {
        const pData = data.filter(b => b.proceso === proc);
        return {
            name: proc,
            total: pData.length,
            normal: pData.filter(b => b.condicion === 'NORMAL').length,
            caution: pData.filter(b => b.condicion === 'PRECAUCION').length,
            alert: pData.filter(b => b.condicion === 'ALERTA').length
        };
    }).sort((a, b) => b.alert - a.alert || b.caution - a.caution || b.total - a.total);

    const topProcesses = processStats.slice(0, 8);

    if (chartProcesses) {
        chartProcesses.destroy();
    }

    const ctxProc = document.getElementById('chart-processes').getContext('2d');
    chartProcesses = new Chart(ctxProc, {
        type: 'bar',
        data: {
            labels: topProcesses.map(p => p.name.length > 25 ? p.name.substring(0, 25) + '...' : p.name),
            datasets: [
                {
                    label: 'Alerta Crítica',
                    data: topProcesses.map(p => p.alert),
                    backgroundColor: '#EF4444'
                },
                {
                    label: 'Precaución',
                    data: topProcesses.map(p => p.caution),
                    backgroundColor: '#F59E0B'
                },
                {
                    label: 'Normal',
                    data: topProcesses.map(p => p.normal),
                    backgroundColor: '#10B981'
                }
            ]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#475569', font: { family: 'Inter', size: 10, weight: '500' } }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    grid: { color: 'rgba(0, 0, 0, 0.04)' },
                    ticks: { color: '#475569' }
                },
                y: {
                    stacked: true,
                    grid: { display: false },
                    ticks: { color: '#475569', font: { family: 'Inter', size: 10 } }
                }
            }
        }
    });
}

// ==========================================
// RENDERIZADO DE GRAFICOS DE ANALISIS HISTORICO
// ==========================================
function renderHistoryCharts() {
    if (typeof Chart === 'undefined') {
        console.warn("Chart.js no está cargado.");
        return;
    }

    const months = ["Mar", "Abr", "May", "Jun", "Jul", "Ago"];

    // 1. Evolución de Criticidades
    if (chartHistoryCriticism) {
        chartHistoryCriticism.destroy();
    }
    const ctxCrit = document.getElementById('chart-history-criticism').getContext('2d');
    chartHistoryCriticism = new Chart(ctxCrit, {
        type: 'line',
        data: {
            labels: months,
            datasets: [
                {
                    label: 'Alerta Crítica',
                    data: [14, 9, 6, 4, 2, 0], // Muestra una reducción clara
                    borderColor: '#EF4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.05)',
                    borderWidth: 2,
                    tension: 0.2,
                    fill: true
                },
                {
                    label: 'Precaución',
                    data: [28, 25, 22, 16, 15, 20],
                    borderColor: '#F59E0B',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    tension: 0.2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#475569', font: { size: 10, family: 'Inter' } } }
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: '#475569' } },
                y: { grid: { color: 'rgba(0, 0, 0, 0.04)' }, ticks: { color: '#475569' } }
            }
        }
    });

    // 2. Cumplimiento del Plan Preventivo (PM Compliance %)
    if (chartHistoryCompliance) {
        chartHistoryCompliance.destroy();
    }
    const ctxComp = document.getElementById('chart-history-compliance').getContext('2d');
    chartHistoryCompliance = new Chart(ctxComp, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Cumplimiento (%)',
                data: [78, 83, 85, 89, 94, 98], // Incremento debido a la digitalización
                borderColor: '#004A99',
                backgroundColor: 'rgba(0, 74, 153, 0.08)',
                borderWidth: 2.5,
                tension: 0.15,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: '#475569' } },
                y: { 
                    grid: { color: 'rgba(0, 0, 0, 0.04)' }, 
                    ticks: { color: '#475569' },
                    min: 60,
                    max: 100
                }
            }
        }
    });

    // 3. MTBF (Mean Time Between Failures) por Proceso
    if (chartHistoryMtbf) {
        chartHistoryMtbf.destroy();
    }
    const ctxMtbf = document.getElementById('chart-history-mtbf').getContext('2d');
    chartHistoryMtbf = new Chart(ctxMtbf, {
        type: 'bar',
        data: {
            labels: ["BOMBEO DE CONCENTRADO", "BOMBEO DE RELAVES", "BOMBEO DE FINOS", "AGUA DE SELLO RELAVES"],
            datasets: [{
                label: 'MTBF (Horas)',
                data: [4200, 3900, 3200, 5400],
                backgroundColor: 'rgba(0, 74, 153, 0.7)',
                borderColor: '#004A99',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: '#475569', font: { size: 9 } } },
                y: { grid: { color: 'rgba(0, 0, 0, 0.04)' }, ticks: { color: '#475569' } }
            }
        }
    });
}

// ==========================================
// RENDERIZADO DE CURVA DE SALUD ESPECIFICA
// ==========================================
function renderPumpTrendChart(bomba) {
    if (typeof Chart === 'undefined') {
        console.warn("Chart.js no está cargado.");
        return;
    }

    if (pumpTrendChart) {
        pumpTrendChart.destroy();
    }

    let seed = 0;
    const code = bomba.codigo_shp || '213-000';
    for (let i = 0; i < code.length; i++) {
        seed += code.charCodeAt(i);
    }
    
    function seededRandom() {
        let x = Math.sin(seed++) * 10000;
        return x - Math.floor(x);
    }

    const labels = [];
    const tempPoints = [];
    const vibPoints = [];
    const today = new Date();
    
    for (let i = 9; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const dayStr = String(d.getDate()).padStart(2, '0');
        const monthStr = String(d.getMonth() + 1).padStart(2, '0');
        labels.push(`${dayStr}/${monthStr}`);
    }

    const cond = bomba.condicion || 'NORMAL';
    const baseTemp = 35;
    const baseVib = 1.0;

    for (let i = 0; i < 10; i++) {
        const rand1 = seededRandom();
        const rand2 = seededRandom();
        
        if (cond === 'NORMAL') {
            tempPoints.push(parseFloat((baseTemp + rand1 * 4).toFixed(1)));
            vibPoints.push(parseFloat((baseVib + rand2 * 0.6).toFixed(2)));
        } else if (cond === 'PRECAUCION') {
            const progress = i / 9;
            const temp = baseTemp + 4 + progress * 14 + rand1 * 3;
            const vib = baseVib + 0.6 + progress * 1.6 + rand2 * 0.4;
            tempPoints.push(parseFloat(temp.toFixed(1)));
            vibPoints.push(parseFloat(vib.toFixed(2)));
        } else { // ALERTA
            const progress = i / 9;
            const temp = baseTemp + 8 + Math.pow(progress, 2.5) * 36 + rand1 * 3;
            const vib = baseVib + 1.0 + Math.pow(progress, 2.5) * 6.5 + rand2 * 0.5;
            tempPoints.push(parseFloat(temp.toFixed(1)));
            vibPoints.push(parseFloat(vib.toFixed(2)));
        }
    }

    const ctxTrend = document.getElementById('pump-trend-chart').getContext('2d');
    
    let vibLineColor = '#10B981'; 
    if (cond === 'PRECAUCION') vibLineColor = '#F59E0B'; 
    if (cond === 'ALERTA') vibLineColor = '#EF4444'; 

    pumpTrendChart = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Vibraciones (mm/s)',
                    data: vibPoints,
                    borderColor: vibLineColor,
                    backgroundColor: 'rgba(255, 255, 255, 0.01)',
                    borderWidth: 2.5,
                    yAxisID: 'yVib',
                    tension: 0.15,
                    pointBackgroundColor: vibLineColor,
                    pointRadius: 3
                },
                {
                    label: 'Temperatura (°C)',
                    data: tempPoints,
                    borderColor: '#004A99',
                    backgroundColor: 'transparent',
                    borderWidth: 1.5,
                    borderDash: [3, 3],
                    yAxisID: 'yTemp',
                    tension: 0.15,
                    pointBackgroundColor: '#004A99',
                    pointRadius: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: '#475569', boxWidth: 10, font: { size: 9, family: 'Inter', weight: '500' } }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#475569', font: { size: 9 } }
                },
                yVib: {
                    type: 'linear',
                    position: 'left',
                    min: 0,
                    max: 10,
                    grid: { color: 'rgba(0, 0, 0, 0.04)' },
                    ticks: { color: '#475569', font: { size: 9 } },
                    title: { display: true, text: 'Vib (mm/s)', color: '#475569', font: { size: 8, weight: '600' } }
                },
                yTemp: {
                    type: 'linear',
                    position: 'right',
                    min: 20,
                    max: 100,
                    grid: { display: false },
                    ticks: { color: '#004A99', font: { size: 9 } },
                    title: { display: true, text: 'Temp (°C)', color: '#004A99', font: { size: 8, weight: '600' } }
                }
            }
        }
    });
}

// ==========================================
// FUNCIONES UTILITARIAS GENERALES
// ==========================================

// Formatear fecha YYYY-MM-DD a DD/MM/YYYY
function fmtDate(dateStr) {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// Retornar valor o guión si no existe
function val(value) {
    if (value === null || value === undefined || value === '' || value === 'no se tiene' || value === 'NO SE TIENE') {
        return '-';
    }
    return value;
}

// Cerrar Asistente de IA
function closeChat() {
    document.getElementById('ai-chat-slideover').classList.remove('open');
}

// ==========================================
// ASISTENTE DE IA (MOTOR LOCAL EXCLUSIVO)
// ==========================================

function handleAiMessage(e) {
    e.preventDefault();
    const input = document.getElementById('ai-user-input');
    const text = input.value.trim();
    if (!text) return;

    appendMessage(text, 'user');
    input.value = '';

    const history = document.getElementById('ai-chat-history');
    const thinkingMessage = document.createElement('div');
    thinkingMessage.className = 'chat-message ai thinking';
    thinkingMessage.innerHTML = 'Buscando parámetros...';
    history.appendChild(thinkingMessage);
    history.scrollTop = history.scrollHeight;

    setTimeout(() => {
        try {
            thinkingMessage.remove();
            const response = processAiQuery(text);
            appendMessage(response, 'ai');
        } catch (err) {
            console.error("Error en asistente de IA:", err);
            thinkingMessage.remove();
            appendMessage("Lo siento, ocurrió un error interno al procesar su consulta. Por favor, intente con otra pregunta o simplifique el término.", 'ai');
        }
    }, 500);
}

function appendMessage(text, sender) {
    const history = document.getElementById('ai-chat-history');
    const msg = document.createElement('div');
    msg.className = `chat-message ${sender}`;
    msg.innerHTML = text;
    history.appendChild(msg);
    history.scrollTop = history.scrollHeight;
}

function processAiQuery(rawQuery) {
    const query = rawQuery.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g,"");

    const codeMatch = rawQuery.match(/213-\d{3}/i) || rawQuery.match(/213\d{3}/) || rawQuery.match(/\b\d{3}\b/);
    let targetCode = null;
    
    if (codeMatch) {
        let codeStr = codeMatch[0];
        if (codeStr.length === 3) {
            targetCode = `213-${codeStr}`;
        } else if (codeStr.startsWith('213') && codeStr.length === 6) {
            targetCode = `213-${codeStr.substring(3)}`;
        } else {
            targetCode = codeStr;
        }
    }

    const bomba = targetCode ? dbData.find(b => b.codigo_shp === targetCode) : null;

    if (bomba) {
        if (query.includes('mantenimiento') || query.includes('cambio') || query.includes('rodamiento') || query.includes('cuando') || query.includes('toca') || query.includes('dias')) {
            const last = bomba.fecha_ultimo_cambio ? fmtDate(bomba.fecha_ultimo_cambio) : 'no registrado';
            const next = bomba.proximo_cambio_programado ? fmtDate(bomba.proximo_cambio_programado) : 'sin calcular';
            const days = bomba.dias_para_proximo_cambio;

            let html = `<strong>Bomba <a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${bomba.codigo_shp}'); return false;">${bomba.codigo_shp}</a></strong>:<br>`;
            html += `• Último cambio: ${last}<br>`;
            html += `• Próximo cambio programado: ${next}<br>`;
            
            if (days !== null) {
                if (days < 0) {
                    html += `• Estado: <span class="text-red"><strong>VENCIDO hace ${Math.abs(days)} días</strong></span>`;
                } else if (days < 30) {
                    html += `• Estado: <span class="text-red"><strong>${days} días restantes (CRÍTICO)</strong></span>`;
                } else if (days < 90) {
                    html += `• Estado: <span class="text-yellow">${days} días restantes (PRECAUCIÓN)</span>`;
                } else {
                    html += `• Estado: <span class="text-green">${days} días restantes (NORMAL)</span>`;
                }
            } else {
                html += `• Historial: Sin datos de rodamiento.`;
            }
            
            html += `<br>• Rodamientos: LL: ${bomba.rodamiento_ll} / LA: ${bomba.rodamiento_la}`;
            return html;
        }
        
        if (query.includes('motor') || query.includes('especificacion') || query.includes('hp') || query.includes('voltaje') || query.includes('corriente') || query.includes('datos') || query.includes('ficha')) {
            let html = `<strong>Ficha Técnica de <a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${bomba.codigo_shp}'); return false;">${bomba.codigo_shp}</a></strong>:<br>`;
            html += `• Descripción: ${bomba.descripcion_equipo}<br>`;
            html += `• Condición: <strong class="${bomba.condicion === 'ALERTA' ? 'text-red' : (bomba.condicion === 'PRECAUCION' ? 'text-yellow' : 'text-green')}">${bomba.condicion}</strong><br>`;
            html += `• Motor: ${bomba.marca} - ${bomba.capacidad_hp || '?'} HP<br>`;
            html += `• Parámetros: ${bomba.voltaje_v || '?'} V / ${bomba.corriente_a || '?'} A<br>`;
            html += `• Rodamiento LL/LA: ${bomba.rodamiento_ll} / ${bomba.rodamiento_la}`;
            return html;
        }

        let html = `He localizado la bomba <strong><a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${bomba.codigo_shp}'); return false;">${bomba.codigo_shp}</a></strong>:<br>`;
        html += `• Ubicación/Proceso: ${bomba.proceso || 'N/D'}<br>`;
        html += `• Condición: <strong class="${bomba.condicion === 'ALERTA' ? 'text-red' : (bomba.condicion === 'PRECAUCION' ? 'text-yellow' : 'text-green')}">${bomba.condicion}</strong><br>`;
        html += `• Próximo Cambio: ${bomba.dias_para_proximo_cambio !== null ? bomba.dias_para_proximo_cambio + ' días restantes' : 'Sin fecha registrada'}<br>`;
        html += `<br><em>Haga clic en el enlace para desplegar sus curvas e historial.</em>`;
        return html;
    }

    if (query.includes('alerta') || query.includes('critico') || query.includes('fallando') || query.includes('rojo')) {
        const filtradas = dbData.filter(b => b.condicion === 'ALERTA');
        if (filtradas.length === 0) return "Excelente. No hay ningún equipo de bombeo en estado de <strong>ALERTA CRÍTICA</strong>.";
        
        let html = `Hay <strong>${filtradas.length} equipos en ALERTA CRÍTICA</strong>:<br><br>`;
        filtradas.forEach(b => {
            html += `• <strong><a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${b.codigo_shp}'); return false;">${b.codigo_shp}</a></strong> - ${b.proceso} (Vence en: ${b.dias_para_proximo_cambio !== null ? b.dias_para_proximo_cambio + ' d' : 'S/D'})<br>`;
        });
        return html;
    }

    if (query.includes('precaucion') || query.includes('amarillo')) {
        const filtradas = dbData.filter(b => b.condicion === 'PRECAUCION');
        if (filtradas.length === 0) return "No hay equipos de bombeo en estado de **PRECAUCIÓN**.";
        
        let html = `Hay <strong>${filtradas.length} equipos en PRECAUCIÓN</strong>:<br><br>`;
        filtradas.forEach(b => {
            html += `• <strong><a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${b.codigo_shp}'); return false;">${b.codigo_shp}</a></strong> - ${b.proceso} (Vence en: ${b.dias_para_proximo_cambio !== null ? b.dias_para_proximo_cambio + ' d' : 'S/D'})<br>`;
        });
        return html;
    }

    let matchedProceso = null;
    const procesosDisponibles = [...new Set(dbData.map(b => b.proceso).filter(Boolean))];
    for (let proc of procesosDisponibles) {
        const normalizedProc = proc.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (query.includes(normalizedProc) || normalizedProc.includes(query)) {
            matchedProceso = proc;
            break;
        }
    }

    if (!matchedProceso) {
        if (query.includes('concentrado')) matchedProceso = "BOMBEO DE CONCENTRADO";
        else if (query.includes('relaves')) matchedProceso = "BOMBEO DE RELAVES";
        else if (query.includes('finos')) matchedProceso = "BOMBEO DE FINOS";
        else if (query.includes('sello')) matchedProceso = "ABASTECIMIENTO DE AGUA DE SELLO RELAVES";
    }

    if (matchedProceso) {
        const filtradas = dbData.filter(b => b.proceso === matchedProceso);
        let html = `Equipos en <strong>${matchedProceso}</strong> (${filtradas.length} en total):<br><br>`;
        const limite = Math.min(8, filtradas.length);
        for(let i = 0; i < limite; i++) {
            const b = filtradas[i];
            const desc = b.descripcion_equipo ? String(b.descripcion_equipo) : 'Bomba';
            html += `• <strong><a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${b.codigo_shp}'); return false;">${b.codigo_shp}</a></strong> - ${desc.substring(0, 25)}... [${b.condicion}]<br>`;
        }
        if (filtradas.length > 8) {
            html += `<br><em>...y ${filtradas.length - 8} equipos adicionales. Use los filtros rápidos de la cuadrícula para verlos todos.</em>`;
        }
        return html;
    }

    if (query.includes('proximo mantenimiento') || query.includes('proximos cambios') || query.includes('mantenimiento general') || query.includes('vence')) {
        const conFecha = dbData.filter(b => b.dias_para_proximo_cambio !== null)
            .sort((a, b) => a.dias_para_proximo_cambio - b.dias_para_proximo_cambio);

        if (conFecha.length === 0) return "No hay mantenimientos pendientes programados en este momento.";

        let html = `<strong>Próximos cambios de rodamientos requeridos:</strong><br><br>`;
        for(let i = 0; i < Math.min(5, conFecha.length); i++) {
            const b = conFecha[i];
            const color = b.dias_para_proximo_cambio < 30 ? 'text-red' : (b.dias_para_proximo_cambio < 90 ? 'text-yellow' : 'text-green');
            html += `• <strong><a href="#" class="quick-query" onclick="closeChat(); openPumpDetails('${b.codigo_shp}'); return false;">${b.codigo_shp}</a></strong>: en <strong class="${color}">${b.dias_para_proximo_cambio} días</strong> (${fmtDate(b.proximo_cambio_programado)})<br>`;
        }
        return html;
    }

    if (query.includes('resumen') || query.includes('salud') || query.includes('kpi') || query.includes('estado general') || query.includes('cuantos')) {
        const total = dbData.length;
        const normal = dbData.filter(b => b.condicion === 'NORMAL').length;
        const caution = dbData.filter(b => b.condicion === 'PRECAUCION').length;
        const alert = dbData.filter(b => b.condicion === 'ALERTA').length;

        let html = `<strong>Indicadores de Salud Operativa (Planta Magnética):</strong><br><br>`;
        html += `• Total Bombas: <strong>${total}</strong><br>`;
        html += `• <span class="text-green">Normales: <strong>${normal}</strong></span> (${((normal/total)*100).toFixed(0)}%)<br>`;
        html += `• <span class="text-yellow">Precaución: <strong>${caution}</strong></span> (${((caution/total)*100).toFixed(0)}%)<br>`;
        html += `• <span class="text-red">Alerta Crítica: <strong>${alert}</strong></span> (${((alert/total)*100).toFixed(0)}%)<br><br>`;
        
        if (alert > 0) {
            html += `⚠️ Mantenimiento predictivo reporta criticidades en <strong>${alert}</strong> equipos.`;
        } else {
            html += `✅ Parámetros operacionales estables en toda la planta.`;
        }
        return html;
    }

    return `Consulta no comprendida.
    <br><br>
    <strong>Pregunte por ejemplo:</strong>
    <ul>
        <li><em>"¿cuándo toca el cambio de la 213-108?"</em></li>
        <li><em>"¿qué equipos están en precaución?"</em></li>
        <li><em>"resumen de salud"</em></li>
        <li><em>"mantenimientos que vencen pronto"</em></li>
    </ul>`;
}

// ==========================================
// FUNCIÓN PARA ENVIAR REPORTE DE ANOMALÍAS POR CORREO
// ==========================================
function sendAnomalyReport(e) {
    e.preventDefault();
    
    const pumpCode = document.getElementById('anomaly-pump-code').value;
    const severity = document.getElementById('anomaly-severity').value;
    const description = document.getElementById('anomaly-description').value.trim();
    const supervisorEmail = localStorage.getItem('alert_email') || 'supervisor.mantenimiento@empresa.com';

    // Buscar información extendida de la bomba para redactar un correo hiper-detallado
    const bomba = dbData.find(b => b.codigo_shp === pumpCode) || {};
    
    // Simular el proceso de envío con un feedback visual
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalBtnHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="spinner-icon"></i> Enviando Reporte...';
    
    const fecha = new Date().toLocaleString();
    const mailSubject = `[ALERT ALTA PRIORIDAD] Reporte Anomalia ${severity} - Bomba ${pumpCode}`;

    // Obtener credenciales de EmailJS
    const eService = localStorage.getItem('emailjs_service');
    const eTemplate = localStorage.getItem('emailjs_template');
    const eKey = localStorage.getItem('emailjs_key');

    if (eService && eTemplate && eKey) {
        // Enviar por EmailJS en segundo plano
        let specs = `• Planta: ${bomba.planta || 'N/A'}\n` +
                    `• Proceso: ${bomba.proceso || 'N/A'}\n` +
                    `• Ubicación/Línea: ${bomba.linea || 'N/A'}\n` +
                    `• Motor: ${bomba.marca || 'N/A'} - ${bomba.capacidad_hp ? bomba.capacidad_hp + ' HP' : 'N/A'}\n` +
                    `• Rodamiento Libre: ${bomba.rodamiento_ll || 'N/A'}\n` +
                    `• Rodamiento Acoplado: ${bomba.rodamiento_la || 'N/A'}`;

        const templateParams = {
            to_email: supervisorEmail,
            subject: mailSubject,
            pump_code: pumpCode,
            severity: severity,
            description: description,
            technical_details: specs,
            fecha: fecha,
            attached_photo: attachedPhotoBase64 || ''
        };

        emailjs.send(eService, eTemplate, templateParams, { publicKey: eKey })
            .then(() => {
                alert(`¡Alerta automatizada enviada con éxito!\n\nEl correo fue despachado en segundo plano a ${supervisorEmail} a través de EmailJS.`);
                document.getElementById('anomaly-modal').classList.remove('open');
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHTML;
            })
            .catch((error) => {
                console.error("Fallo al enviar por EmailJS:", error);
                alert(`Fallo en el envío automático:\n${error.text || error.message || 'Error Desconocido'}\n\nSe recurrirá al respaldo abriendo el gestor de correos local.`);
                triggerMailtoFallback(supervisorEmail, mailSubject, description, bomba, fecha, submitBtn, originalBtnHTML);
            });
    } else {
        // Modo local fallback
        triggerMailtoFallback(supervisorEmail, mailSubject, description, bomba, fecha, submitBtn, originalBtnHTML);
    }
}

function triggerMailtoFallback(supervisorEmail, mailSubject, description, bomba, fecha, submitBtn, originalBtnHTML) {
    let mailBody = `CENTRO DE CONTROL - REPORTE DE ANOMALIAS\n`;
    mailBody += `--------------------------------------------------\n`;
    mailBody += `Fecha de Registro: ${fecha}\n`;
    mailBody += `Severidad: ${bomba.condicion || 'ALERTA'}\n`;
    mailBody += `Equipo Afectado: Bomba ${bomba.codigo_shp || 'N/A'}\n\n`;
    
    mailBody += `DETALLES TECNICOS DEL EQUIPO:\n`;
    mailBody += `• Descripcion: ${bomba.descripcion_equipo || 'N/A'}\n`;
    mailBody += `• Planta: ${bomba.planta || 'N/A'}\n`;
    mailBody += `• Proceso: ${bomba.proceso || 'N/A'}\n`;
    mailBody += `• Ubicacion/Linea: ${bomba.linea || 'N/A'}\n`;
    mailBody += `• Motor: ${bomba.marca || 'N/A'} - ${bomba.capacidad_hp ? bomba.capacidad_hp + ' HP' : 'N/A'}\n`;
    mailBody += `• Corriente: ${bomba.corriente_a ? bomba.corriente_a + ' A' : 'N/A'} / Voltaje: ${bomba.voltaje_v ? bomba.voltaje_v + ' V' : 'N/A'}\n`;
    mailBody += `• Rodamiento Libre: ${bomba.rodamiento_ll || 'N/A'}\n`;
    mailBody += `• Rodamiento Acoplado: ${bomba.rodamiento_la || 'N/A'}\n`;
    mailBody += `• Ultimo Cambio Programado: ${bomba.fecha_ultimo_cambio ? fmtDate(bomba.fecha_ultimo_cambio) : 'N/A'}\n`;
    mailBody += `• Dias para el cambio: ${bomba.dias_para_proximo_cambio !== null ? bomba.dias_para_proximo_cambio + ' dias' : 'N/A'}\n`;
    mailBody += `--------------------------------------------------\n\n`;
    
    mailBody += `DESCRIPCION DEL OPERADOR:\n`;
    mailBody += `"${description}"\n\n`;
    
    if (attachedPhotoBase64) {
        mailBody += `FOTO ADJUNTA:\n`;
        mailBody += `[Una foto de la falla ha sido capturada por el operador y esta previsualizada en el sistema. Se recomienda coordinar inspeccion visual directamente en planta.]\n`;
    } else {
        mailBody += `FOTO ADJUNTA: No adjuntada por el operador.\n`;
    }
    
    mailBody += `\n--------------------------------------------------\n`;
    mailBody += `Mensaje generado de forma automatica desde MineControl Planta Magnetica.\n`;

    const mailtoUrl = `mailto:${supervisorEmail}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
    window.location.href = mailtoUrl;

    alert(`¡Alerta redactada con éxito!\n\nSe abrirá su cliente de correo predeterminado (Outlook, Gmail o similar) para enviar el reporte de forma inmediata al supervisor (${supervisorEmail}).`);
    
    document.getElementById('anomaly-modal').classList.remove('open');
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnHTML;
}

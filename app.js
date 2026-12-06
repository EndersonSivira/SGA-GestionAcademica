// ==========================================
// BASE DE DATOS LOCAL (LOCALSTORAGE)
// ==========================================

if (!localStorage.getItem('db_estudiantes')) {
    localStorage.setItem('db_estudiantes', JSON.stringify([]));
}
if (!localStorage.getItem('db_notas')) {
    localStorage.setItem('db_notas', JSON.stringify([]));
}
if (!localStorage.getItem('db_bitacora')) {
    localStorage.setItem('db_bitacora', JSON.stringify([]));
}
if (!localStorage.getItem('db_docentes')) {
    localStorage.setItem('db_docentes', JSON.stringify([]));
}
if (!localStorage.getItem('db_secciones')) {
    localStorage.setItem('db_secciones', JSON.stringify(['A', 'B', 'C', 'D']));
}
if (!localStorage.getItem('db_periodos')) {
    localStorage.setItem('db_periodos', JSON.stringify([
        { id: 'P1', nombre: 'Lapso I (2026-2027)' },
        { id: 'P2', nombre: 'Lapso II (2026-2027)' },
        { id: 'P3', nombre: 'Lapso III (2026-2027)' }
    ]));
}
if (!localStorage.getItem('db_periodo_activo')) {
    localStorage.setItem('db_periodo_activo', 'Lapso I (2026-2027)');
}
if (!localStorage.getItem('db_config_direccion')) {
    localStorage.setItem('db_config_direccion', JSON.stringify({
        institucion: 'SGA Institucional',
        codigo_institucion: '',
        direccion_institucion: '',
        anio_escolar: '2026-2027',
        nota_minima: 12
    }));
}

// Hash SHA-256 de "123"
const ADMIN_USERNAME_EXPECTED = 'admin';
const ADMIN_PASSWORD_SHA256 = 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3';

const SECCIONES_POR_DEFECTO = ['A', 'B', 'C', 'D'];

const MATERIAS_EDUCATIVAS = [
    "Matemática",
    "Castellano",
    "Inglés",
    "Ciencias Naturales",
    "Biología",
    "Física",
    "Química",
    "Historia",
    "Geografía",
    "Educación Física",
    "Arte y Patrimonio",
    "Formación para la Soberanía Nacional",
    "Orientación"
];

// ==========================================
// HELPERS DE VALIDACIÓN Y FORMATO
// ==========================================

function mostrarErrorCampo(inputId, errorId, mensaje) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errorId);
    if (input) {
        if (mensaje) input.classList.add('input-invalid');
        else input.classList.remove('input-invalid');
    }
    if (err) {
        err.textContent = mensaje || '';
        if (mensaje) err.classList.add('visible');
        else err.classList.remove('visible');
    }
}

// Solo letras y espacios (sin números ni símbolos)
function filtrarSoloLetrasInput(inputEl) {
    if (!inputEl) return;
    const limpio = inputEl.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, '');
    if (inputEl.value !== limpio) {
        inputEl.value = limpio;
    }
}

function esSoloLetrasValido(texto) {
    return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]+$/.test(String(texto || '').trim());
}

// Solo números (máx 8 dígitos) con prefijo automático "V-"
function formatearCedulaVenezolana(inputEl) {
    if (!inputEl) return;
    let digitos = String(inputEl.value || '').replace(/\D/g, '');
    if (digitos.length > 8) {
        digitos = digitos.slice(0, 8);
    }
    inputEl.value = digitos.length > 0 ? `V-${digitos}` : '';
}

function esCedulaValida8Digitos(cedulaStr) {
    return /^V-\d{8}$/.test(String(cedulaStr || '').trim().toUpperCase());
}

// Formato obligatorio de teléfono: "0000-0000000" (11 dígitos en total)
function formatearTelefono0000(inputEl) {
    if (!inputEl) return;
    let digitos = String(inputEl.value || '').replace(/\D/g, '');
    if (digitos.length > 11) {
        digitos = digitos.slice(0, 11);
    }
    if (digitos.length <= 4) {
        inputEl.value = digitos;
    } else {
        inputEl.value = `${digitos.slice(0, 4)}-${digitos.slice(4)}`;
    }
}

function esTelefonoFormato0000Valido(telStr) {
    return /^\d{4}-\d{7}$/.test(String(telStr || '').trim());
}

// Verifica si una fecha YYYY-MM-DD es posterior a la fecha actual
function esFechaFutura(valorFecha) {
    if (!valorFecha) return false;
    const partes = valorFecha.split('-');
    if (partes.length !== 3) return false;
    const anio = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const dia = parseInt(partes[2], 10);

    const fechaIngresada = new Date(anio, mes, dia);
    const hoy = new Date();
    const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

    return fechaIngresada > hoySinHora;
}

function getSeccionesLocal() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_secciones'));
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map(s => String(s || '').trim().toUpperCase()).filter(Boolean);
        }
    } catch (_) {}
    return [...SECCIONES_POR_DEFECTO];
}

function saveSeccionesLocal(lista) {
    const limpias = [...new Set(
        (Array.isArray(lista) ? lista : [])
            .map(s => String(s || '').trim().toUpperCase())
            .filter(Boolean)
    )];
    if (limpias.length === 0) return;
    localStorage.setItem('db_secciones', JSON.stringify(limpias));
}

function renderizarChipsSecciones() {
    const cont = document.getElementById('secciones-chips-container');
    if (!cont) return;

    const secciones = getSeccionesLocal();
    const estudiantes = getEstudiantesLocal();
    const docentes = getDocentesLocal();

    cont.innerHTML = '';
    secciones.forEach(sec => {
        const enUso =
            estudiantes.some(e => String(e.seccion || '').toUpperCase() === sec) ||
            docentes.some(d => String(d.seccion || '').toUpperCase() === sec);

        const chip = document.createElement('span');
        chip.className = 'chip-item';
        chip.textContent = `Sección ${sec}`;

        if (!enUso && secciones.length > 1) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chip-remove-btn';
            btn.title = `Quitar sección ${sec}`;
            btn.textContent = '×';
            btn.addEventListener('click', () => eliminarSeccionInstitucional(sec));
            chip.appendChild(btn);
        }
        cont.appendChild(chip);
    });
}

function eliminarSeccionInstitucional(seccion) {
    const secNorm = String(seccion || '').trim().toUpperCase();
    const secciones = getSeccionesLocal();
    if (secciones.length <= 1) {
        mostrarToast("Debe quedar al menos una sección activa.", "warning");
        return;
    }

    const estudiantes = getEstudiantesLocal();
    const docentes = getDocentesLocal();
    const enUso =
        estudiantes.some(e => String(e.seccion || '').toUpperCase() === secNorm) ||
        docentes.some(d => String(d.seccion || '').toUpperCase() === secNorm);

    if (enUso) {
        mostrarToast(`No puedes quitar la sección "${secNorm}" porque tiene alumnos o docentes asignados.`, "error");
        return;
    }

    const filtradas = secciones.filter(s => s !== secNorm);
    saveSeccionesLocal(filtradas);
    sincronizarSelectoresSecciones();
    actualizarDashboardMetrics();
    registrarEventoBitacora("Sección eliminada", `Dirección quitó la sección "${secNorm}".`);
    mostrarToast(`Sección "${secNorm}" eliminada.`, "info");
}

function sincronizarSelectoresSecciones() {
    const secciones = getSeccionesLocal();

    const selectConfigs = [
        { id: 'docente-seccion', placeholder: '-- Sección --', incluirTodas: false },
        { id: 'assign-section-select', placeholder: '-- Seleccionar Sección --', incluirTodas: false },
        { id: 'promote-source-section', placeholder: 'Todas las secciones', incluirTodas: true },
        { id: 'lista-nota-seccion', placeholder: '-- Seleccionar Sección --', incluirTodas: false }
    ];

    selectConfigs.forEach(cfg => {
        const sel = document.getElementById(cfg.id);
        if (!sel) return;
        const previo = String(sel.value || '').toUpperCase();
        sel.innerHTML = '';

        const optBase = document.createElement('option');
        optBase.value = '';
        optBase.textContent = cfg.placeholder;
        sel.appendChild(optBase);

        secciones.forEach(sec => {
            const opt = document.createElement('option');
            opt.value = sec;
            opt.textContent = cfg.incluirTodas ? `Solo Sección ${sec}` : `Sección ${sec}`;
            if (previo === sec) opt.selected = true;
            sel.appendChild(opt);
        });
    });

    renderizarChipsSecciones();
}

function renderizarTarjetasSeccionesMatricula(anio) {
    const grid = document.getElementById('grid-secciones-matricula');
    if (!grid) return;

    const secciones = getSeccionesLocal();
    const estudiantes = getEstudiantesLocal();
    const estudiantesDelAnio = estudiantes.filter(e => parseInt(e.anio_asignado, 10) === parseInt(anio, 10));

    grid.innerHTML = '';
    secciones.forEach(sec => {
        const total = estudiantesDelAnio.filter(e => String(e.seccion || '').toUpperCase() === sec).length;
        const card = document.createElement('div');
        card.className = 'year-card-btn';
        card.onclick = () => seleccionarSeccionTabla(sec);
        card.innerHTML = `
            <i class="bx bxs-group" style="font-size: 1.8rem; color: var(--primary-color);"></i>
            <h3 style="margin-top: 0.4rem;">Sección ${sec}</h3>
            <span class="badge-count">${total} Alumno${total === 1 ? '' : 's'}</span>
        `;
        grid.appendChild(card);
    });
}

function agregarSeccionInstitucional(event) {
    event.preventDefault();
    const input = document.getElementById('nueva-seccion-letra');
    const letra = String(input?.value || '').trim().toUpperCase();

    if (!letra) {
        mostrarToast("Ingresa el identificador de la sección (ej. E).", "error");
        return;
    }

    const secciones = getSeccionesLocal();
    if (secciones.includes(letra)) {
        mostrarToast(`La sección "${letra}" ya existe.`, "warning");
        return;
    }

    secciones.push(letra);
    saveSeccionesLocal(secciones);
    if (input) input.value = '';

    sincronizarSelectoresSecciones();
    actualizarDashboardMetrics();
    registrarEventoBitacora("Nueva sección", `Dirección agregó la sección "${letra}".`);
    mostrarToast(`Sección "${letra}" agregada.`, "success");
}

async function sha256Hex(texto) {
    if (window.crypto && window.crypto.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(texto);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return null;
}

function mostrarToast(mensaje, tipo = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast-item ${tipo}`;
    toast.textContent = mensaje;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-6px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 260);
    }, 3200);
}

function getEstudiantesLocal() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_estudiantes'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveEstudiantesLocal(data) {
    localStorage.setItem('db_estudiantes', JSON.stringify(data));
}

function getNotasLocal() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_notas'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveNotasLocal(data) {
    localStorage.setItem('db_notas', JSON.stringify(data));
}

function getDocentesLocal() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_docentes'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveDocentesLocal(data) {
    localStorage.setItem('db_docentes', JSON.stringify(data));
}

function getBitacoraLocal() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_bitacora'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveBitacoraLocal(data) {
    localStorage.setItem('db_bitacora', JSON.stringify(data));
}

function getPeriodosLocal() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_periodos'));
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (_) {}
    return [
        { id: 'P1', nombre: 'Lapso I (2026-2027)' },
        { id: 'P2', nombre: 'Lapso II (2026-2027)' },
        { id: 'P3', nombre: 'Lapso III (2026-2027)' }
    ];
}

function savePeriodosLocal(data) {
    localStorage.setItem('db_periodos', JSON.stringify(data));
}

function getPeriodoActivo() {
    const periodos = getPeriodosLocal();
    const guardado = (localStorage.getItem('db_periodo_activo') || '').trim();
    if (guardado) return guardado;
    return periodos[0]?.nombre || 'Lapso I (2026-2027)';
}

function setPeriodoActivo(nombrePeriodo) {
    localStorage.setItem('db_periodo_activo', String(nombrePeriodo || '').trim());
}

function renderizarChipsPeriodos() {
    const cont = document.getElementById('periodos-chips-container');
    if (!cont) return;

    const periodos = getPeriodosLocal();
    const notas = getNotasLocal();
    const activo = getPeriodoActivo();

    cont.innerHTML = '';
    periodos.forEach(p => {
        const enUso = notas.some(n => String(n.periodo || '').toLowerCase() === String(p.nombre || '').toLowerCase());
        const chip = document.createElement('span');
        chip.className = 'chip-item';
        chip.textContent = p.nombre === activo ? `${p.nombre} (Activo)` : p.nombre;

        if (!enUso && periodos.length > 1) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chip-remove-btn';
            btn.title = `Quitar ${p.nombre}`;
            btn.textContent = '×';
            btn.addEventListener('click', () => eliminarPeriodoAcademico(p.nombre));
            chip.appendChild(btn);
        }
        cont.appendChild(chip);
    });
}

function eliminarPeriodoAcademico(nombrePeriodo) {
    const periodos = getPeriodosLocal();
    if (periodos.length <= 1) {
        mostrarToast("Debe quedar al menos un período académico.", "warning");
        return;
    }

    const notas = getNotasLocal();
    const enUso = notas.some(n => String(n.periodo || '').toLowerCase() === String(nombrePeriodo || '').toLowerCase());
    if (enUso) {
        mostrarToast(`No puedes quitar "${nombrePeriodo}" porque tiene calificaciones registradas.`, "error");
        return;
    }

    const restantes = periodos.filter(p => p.nombre !== nombrePeriodo);
    savePeriodosLocal(restantes);
    if (getPeriodoActivo() === nombrePeriodo) {
        setPeriodoActivo(restantes[0].nombre);
    }

    poblarSelectoresPeriodos();
    aplicarConfigDireccionEnUI();
    registrarEventoBitacora("Período eliminado", `Se eliminó el período académico "${nombrePeriodo}".`);
    mostrarToast("Período académico eliminado.", "info");
}

function poblarSelectoresPeriodos() {
    const periodos = getPeriodosLocal();
    const activo = getPeriodoActivo();

    ['periodo-activo-select', 'periodo-evaluacion', 'nueva-periodo-input', 'lista-nota-periodo'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        const valorPrevio = sel.value;
        sel.innerHTML = '';
        periodos.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.nombre;
            opt.textContent = p.nombre;
            sel.appendChild(opt);
        });
        if (id === 'periodo-activo-select') {
            sel.value = activo;
        } else if (valorPrevio && periodos.some(p => p.nombre === valorPrevio)) {
            sel.value = valorPrevio;
        } else {
            sel.value = activo;
        }
    });

    renderizarChipsPeriodos();
}

function agregarPeriodoAcademico(event) {
    event.preventDefault();
    const input = document.getElementById('nuevo-periodo-nombre');
    const nombre = (input?.value || '').trim();
    if (!nombre) {
        mostrarToast("Ingresa el nombre del período académico.", "error");
        return;
    }

    const periodos = getPeriodosLocal();
    if (periodos.some(p => String(p.nombre || '').toLowerCase() === nombre.toLowerCase())) {
        mostrarToast("Ese período académico ya existe.", "warning");
        return;
    }

    periodos.push({ id: `P_${Date.now()}`, nombre });
    savePeriodosLocal(periodos);
    setPeriodoActivo(nombre);
    if (input) input.value = '';

    poblarSelectoresPeriodos();
    aplicarConfigDireccionEnUI();
    registrarEventoBitacora("Nuevo período académico", `Se agregó y activó el período "${nombre}".`);
    mostrarToast("Período académico agregado.", "success");
}

function cambiarPeriodoActivo(nuevoPeriodo) {
    if (!nuevoPeriodo) return;
    setPeriodoActivo(nuevoPeriodo);
    poblarSelectoresPeriodos();
    aplicarConfigDireccionEnUI();
    registrarEventoBitacora("Cambio de período activo", `Período académico activo: "${nuevoPeriodo}".`);
    mostrarToast(`Período activo: ${nuevoPeriodo}`, "info");
}

function getConfigDireccion() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_config_direccion'));
        const notaMin = validarRangoNota(parsed?.nota_minima);
        return {
            institucion: String(parsed?.institucion || 'SGA Institucional').trim() || 'SGA Institucional',
            codigo_institucion: String(parsed?.codigo_institucion || '').trim(),
            direccion_institucion: String(parsed?.direccion_institucion || '').trim(),
            anio_escolar: String(parsed?.anio_escolar || '2026-2027').trim() || '2026-2027',
            nota_minima: notaMin !== null ? notaMin : 12
        };
    } catch (_) {
        return {
            institucion: 'SGA Institucional',
            codigo_institucion: '',
            direccion_institucion: '',
            anio_escolar: '2026-2027',
            nota_minima: 12
        };
    }
}

function saveConfigDireccion(cfg) {
    localStorage.setItem('db_config_direccion', JSON.stringify(cfg));
}

function aplicarConfigDireccionEnUI() {
    const cfg = getConfigDireccion();
    const periodoActivo = getPeriodoActivo();
    const subtitulo = document.getElementById('header-institution-subtitle');
    if (subtitulo) {
        const codTexto = cfg.codigo_institucion ? ` (${cfg.codigo_institucion})` : '';
        subtitulo.textContent = `${cfg.institucion}${codTexto} • ${periodoActivo} • Mínima: ${cfg.nota_minima}`;
    }

    const inputInst = document.getElementById('dir-nombre-institucion');
    const inputCod = document.getElementById('dir-codigo-institucion');
    const inputDir = document.getElementById('dir-direccion-institucion');
    const inputAnio = document.getElementById('dir-anio-escolar');
    const inputMin = document.getElementById('dir-nota-minima');
    if (inputInst) inputInst.value = cfg.institucion;
    if (inputCod) inputCod.value = cfg.codigo_institucion;
    if (inputDir) inputDir.value = cfg.direccion_institucion;
    if (inputAnio) inputAnio.value = cfg.anio_escolar;
    if (inputMin) inputMin.value = cfg.nota_minima;

    sincronizarSelectoresSecciones();
    poblarSelectoresPeriodos();
}

function guardarConfigDireccion(event) {
    event.preventDefault();

    const institucion = (document.getElementById('dir-nombre-institucion')?.value || '').trim();
    const codigoInstitucion = (document.getElementById('dir-codigo-institucion')?.value || '').trim();
    const direccionInstitucion = (document.getElementById('dir-direccion-institucion')?.value || '').trim();
    const anioEscolar = (document.getElementById('dir-anio-escolar')?.value || '').trim();
    const notaMinima = validarRangoNota(document.getElementById('dir-nota-minima')?.value);

    if (!institucion || !anioEscolar || notaMinima === null) {
        mostrarToast("Ingresa datos válidos: institución, año escolar y nota mínima entera (0-20).", "error");
        return;
    }

    const nuevaCfg = {
        institucion,
        codigo_institucion: codigoInstitucion,
        direccion_institucion: direccionInstitucion,
        anio_escolar: anioEscolar,
        nota_minima: notaMinima
    };

    saveConfigDireccion(nuevaCfg);
    aplicarConfigDireccionEnUI();
    actualizarDashboardMetrics();
    registrarEventoBitacora("Datos institucionales", `Actualizado "${institucion}" (${anioEscolar}), nota mínima ${notaMinima}.`);
    mostrarToast("Datos institucionales guardados.", "success");
}

function renderizarSeccionDireccion() {
    aplicarConfigDireccionEnUI();

    const estudiantes = getEstudiantesLocal();
    const notas = getNotasLocal();

    const matriculados = estudiantes.filter(e => Boolean(e.anio_asignado)).length;
    const completos = estudiantes.filter(e => {
        const cedNorm = normalizarCedula(e.cedula);
        const materiasUnicas = new Set(
            notas
                .filter(n => normalizarCedula(n.cedula_estudiante) === cedNorm)
                .map(n => String(n.materia || '').toLowerCase())
        );
        return materiasUnicas.size >= MATERIAS_EDUCATIVAS.length;
    }).length;

    const elMat = document.getElementById('dir-total-matriculados');
    const elNotas = document.getElementById('dir-total-notas');
    const elComp = document.getElementById('dir-expedientes-completos');

    if (elMat) elMat.textContent = matriculados;
    if (elNotas) elNotas.textContent = notas.length;
    if (elComp) elComp.textContent = completos;

    renderizarTablaDireccionEstudiantes();
}

function renderizarTablaDireccionEstudiantes() {
    const tbody = document.getElementById('tabla-direccion-estudiantes-body');
    if (!tbody) return;

    const estudiantes = getEstudiantesLocal();
    const notas = getNotasLocal();
    const termino = (document.getElementById('dir-buscar-estudiante')?.value || '').trim().toLowerCase();

    const filtrados = estudiantes.filter(e =>
        !termino ||
        String(e.nombres || '').toLowerCase().includes(termino) ||
        String(e.cedula || '').toLowerCase().includes(termino)
    );

    tbody.innerHTML = '';

    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 1.5rem;">No hay estudiantes registrados que coincidan con la búsqueda.</td></tr>`;
        return;
    }

    filtrados.forEach(est => {
        const cedNorm = normalizarCedula(est.cedula);
        const cantNotas = notas.filter(n => normalizarCedula(n.cedula_estudiante) === cedNorm).length;
        const ubicacion = est.anio_asignado
            ? `${est.anio_asignado}° Año "${est.seccion || '-'}"`
            : 'Pendiente';

        const tr = document.createElement('tr');

        const tdCedula = document.createElement('td');
        const bCed = document.createElement('b');
        bCed.textContent = est.cedula;
        tdCedula.appendChild(bCed);

        const tdNombre = document.createElement('td');
        tdNombre.textContent = est.nombres;

        const tdUbic = document.createElement('td');
        tdUbic.textContent = ubicacion;

        const tdNotas = document.createElement('td');
        tdNotas.textContent = `${cantNotas} nota${cantNotas === 1 ? '' : 's'}`;

        const tdAcc = document.createElement('td');
        const btnEliminar = document.createElement('button');
        btnEliminar.type = 'button';
        btnEliminar.style.cssText = 'background: #dc2626; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.82rem; display: inline-flex; align-items: center; gap: 4px; font-weight: 600;';
        btnEliminar.innerHTML = `<i class='bx bx-trash'></i> Eliminar`;
        btnEliminar.addEventListener('click', () => eliminarEstudianteDefinitivo(est.cedula));
        tdAcc.appendChild(btnEliminar);

        tr.appendChild(tdCedula);
        tr.appendChild(tdNombre);
        tr.appendChild(tdUbic);
        tr.appendChild(tdNotas);
        tr.appendChild(tdAcc);
        tbody.appendChild(tr);
    });
}

function eliminarEstudianteDefinitivo(cedula) {
    const cedulaNorm = normalizarCedula(cedula);
    const estudiantes = getEstudiantesLocal();
    const objetivo = estudiantes.find(e => normalizarCedula(e.cedula) === cedulaNorm);
    if (!objetivo) return;

    if (!confirm(`¿Eliminar permanentemente a ${objetivo.nombres} (${objetivo.cedula}) y todas sus calificaciones? Esta acción no se puede deshacer.`)) {
        return;
    }

    const nuevosEstudiantes = estudiantes.filter(e => normalizarCedula(e.cedula) !== cedulaNorm);
    const notasActuales = getNotasLocal();
    const nuevasNotas = notasActuales.filter(n => normalizarCedula(n.cedula_estudiante) !== cedulaNorm);
    const notasEliminadas = notasActuales.length - nuevasNotas.length;

    saveEstudiantesLocal(nuevosEstudiantes);
    saveNotasLocal(nuevasNotas);

    registrarEventoBitacora(
        "Eliminación de estudiante",
        `Dirección eliminó a ${objetivo.nombres} (${objetivo.cedula}) y ${notasEliminadas} calificación(es) asociada(s).`
    );
    mostrarToast("Estudiante y sus notas eliminados.", "warning");
    cargarDatosDesdeServidor('direccion');
}

function liberarSeccionesAnioDireccion() {
    const anioRaw = document.getElementById('dir-reset-year-select')?.value || '';
    const anio = parseInt(anioRaw, 10);
    if (!anio || anio < 1 || anio > 5) {
        mostrarToast("Selecciona un año para liberar sus secciones.", "warning");
        return;
    }

    let estudiantes = getEstudiantesLocal();
    const afectados = estudiantes.filter(e => parseInt(e.anio_asignado, 10) === anio);
    if (afectados.length === 0) {
        mostrarToast(`No hay estudiantes asignados en ${anio}° Año.`, "info");
        return;
    }

    if (!confirm(`¿Dejar sin sección asignada a los ${afectados.length} estudiante(s) de ${anio}° Año?`)) {
        return;
    }

    estudiantes = estudiantes.map(e => {
        if (parseInt(e.anio_asignado, 10) === anio) {
            return { ...e, anio_asignado: null, seccion: null };
        }
        return e;
    });

    saveEstudiantesLocal(estudiantes);
    registrarEventoBitacora("Liberación de año", `Dirección liberó ${afectados.length} estudiante(s) de ${anio}° Año a Pendientes.`);
    mostrarToast(`${afectados.length} estudiante(s) pasados a Pendientes.`, "success");
    cargarDatosDesdeServidor('direccion');
}

function depurarNotasHuerfanasDireccion() {
    const estudiantes = getEstudiantesLocal();
    const cedulasValidas = new Set(estudiantes.map(e => normalizarCedula(e.cedula)));
    const notas = getNotasLocal();
    const limpias = notas.filter(n => cedulasValidas.has(normalizarCedula(n.cedula_estudiante)));
    const eliminadas = notas.length - limpias.length;

    if (eliminadas === 0) {
        mostrarToast("No se encontraron notas huérfanas.", "info");
        return;
    }

    saveNotasLocal(limpias);
    registrarEventoBitacora("Depuración de notas", `Dirección eliminó ${eliminadas} calificación(es) huérfana(s).`);
    mostrarToast(`${eliminadas} nota(s) huérfana(s) eliminada(s).`, "success");
    renderizarSeccionDireccion();
    actualizarDashboardMetrics();
}

function obtenerFechaLocalISO(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function registrarEventoBitacora(accion, detalles) {
    const bitacora = getBitacoraLocal();
    const ahora = new Date();
    const fechaIso = obtenerFechaLocalISO(ahora);
    const fechaHora = ahora.toLocaleString('es-VE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });

    bitacora.unshift({
        id: Date.now() + Math.random(),
        fecha_iso: fechaIso,
        fecha_hora: fechaHora,
        accion: accion,
        detalles: detalles
    });

    saveBitacoraLocal(bitacora);
    renderizarBitacora();
}

function verTodasFechasBitacora() {
    const inputFecha = document.getElementById('bitacora-fecha-filtro');
    if (inputFecha) inputFecha.value = '';
    renderizarBitacora();
}

function renderizarBitacora() {
    const tbody = document.getElementById('tabla-bitacora-body');
    const resumenEl = document.getElementById('bitacora-resumen-fecha');
    const fechaFiltro = (document.getElementById('bitacora-fecha-filtro')?.value || '').trim();
    if (!tbody) return;

    const bitacora = getBitacoraLocal();
    const filtrada = fechaFiltro
        ? bitacora.filter(item => {
            if (item.fecha_iso) return item.fecha_iso === fechaFiltro;
            const partes = fechaFiltro.split('-');
            if (partes.length === 3) {
                const formatoVe = `${partes[2]}/${partes[1]}/${partes[0]}`;
                return String(item.fecha_hora || '').startsWith(formatoVe);
            }
            return false;
        })
        : bitacora;

    if (resumenEl) {
        if (fechaFiltro) {
            resumenEl.textContent = `Mostrando ${filtrada.length} cambio(s) realizado(s) el ${fechaFiltro}`;
        } else {
            resumenEl.textContent = `Mostrando todo el historial (${bitacora.length} registro(s))`;
        }
    }

    tbody.innerHTML = '';

    if (filtrada.length === 0) {
        const msg = fechaFiltro
            ? `No hay cambios registrados en la fecha ${fechaFiltro}.`
            : 'No hay eventos registrados en la bitácora.';
        tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #94a3b8; padding: 1.5rem;">${msg}</td></tr>`;
        return;
    }

    filtrada.forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="white-space: nowrap;">${item.fecha_hora}</td>
            <td><strong>${item.accion}</strong></td>
            <td>${item.detalles}</td>
        `;
        tbody.appendChild(tr);
    });
}

function limpiarBitacora() {
    mostrarToast("Limpiar la bitácora no está permitido.", "error");
}

// ==========================================
// REPRESENTANTES (CON EDICIÓN) Y DOCENTES
// ==========================================

function renderizarRepresentantes() {
    const tbody = document.getElementById('tabla-representantes-body');
    if (!tbody) return;

    const estudiantes = getEstudiantesLocal();
    const termino = (document.getElementById('buscar-representante')?.value || '').trim().toLowerCase();

    const mapaRep = new Map();

    estudiantes.forEach(est => {
        const nombreRep = String(est.representante || 'Sin representante').trim();
        const clave = nombreRep.toLowerCase();

        if (!mapaRep.has(clave)) {
            mapaRep.set(clave, {
                nombre: nombreRep,
                telefono: est.telefono_representante || '--',
                direccion: est.direccion_representante || est.direccion || '--',
                hijos: []
            });
        }

        const entry = mapaRep.get(clave);
        if (est.telefono_representante) entry.telefono = est.telefono_representante;
        if (est.direccion_representante) entry.direccion = est.direccion_representante;

        entry.hijos.push({
            nombres: est.nombres,
            cedula: est.cedula,
            parentesco: est.parentesco || 'Representante',
            ubicacion: est.anio_asignado ? `${est.anio_asignado}° "${est.seccion || '-'}"` : 'Pendiente'
        });
    });

    let lista = Array.from(mapaRep.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    if (termino) {
        lista = lista.filter(r =>
            r.nombre.toLowerCase().includes(termino) ||
            r.hijos.some(h =>
                String(h.nombres || '').toLowerCase().includes(termino) ||
                String(h.cedula || '').toLowerCase().includes(termino)
            )
        );
    }

    tbody.innerHTML = '';

    if (lista.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #94a3b8; padding: 1.5rem;">No hay representantes registrados que coincidan con la búsqueda.</td></tr>`;
        return;
    }

    lista.forEach(rep => {
        const hijosHtml = rep.hijos.map(h =>
            `<div style="margin-bottom: 4px;">
                <strong>${h.nombres}</strong> (${h.cedula}) • <em>${h.parentesco}</em> • <span style="color: var(--primary-color); font-weight: 600;">${h.ubicacion}</span>
            </div>`
        ).join('');

        const tr = document.createElement('tr');

        const tdNombre = document.createElement('td');
        const strongNombre = document.createElement('strong');
        strongNombre.textContent = rep.nombre;
        tdNombre.appendChild(strongNombre);

        const tdContacto = document.createElement('td');
        tdContacto.innerHTML = `
            <div>${rep.telefono}</div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">${rep.direccion}</div>
        `;

        const tdHijos = document.createElement('td');
        tdHijos.innerHTML = hijosHtml;

        const tdAccion = document.createElement('td');
        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.style.cssText = 'background: #4f46e5; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.82rem; display: inline-flex; align-items: center; gap: 4px; font-weight: 600;';
        btnEditar.innerHTML = `<i class='bx bx-edit'></i> Editar`;
        btnEditar.addEventListener('click', () => abrirModalEditarRepresentante(rep.nombre));
        tdAccion.appendChild(btnEditar);

        tr.appendChild(tdNombre);
        tr.appendChild(tdContacto);
        tr.appendChild(tdHijos);
        tr.appendChild(tdAccion);
        tbody.appendChild(tr);
    });
}

function abrirModalEditarRepresentante(nombreRepresentante) {
    const modal = document.getElementById('edit-rep-modal');
    if (!modal) return;

    mostrarErrorCampo('edit-rep-telefono', 'error-edit-rep-tel', '');

    const clave = String(nombreRepresentante || '').trim().toLowerCase();
    const estudiantes = getEstudiantesLocal();
    const vinculados = estudiantes.filter(e => String(e.representante || '').trim().toLowerCase() === clave);
    const base = vinculados[0] || {};

    document.getElementById('edit-rep-nombre-original').value = nombreRepresentante;
    document.getElementById('edit-rep-subtitulo').textContent =
        `Aplica a ${vinculados.length} estudiante(s) vinculado(s).`;
    document.getElementById('edit-rep-nombre').value = base.representante || nombreRepresentante;
    document.getElementById('edit-rep-telefono').value = base.telefono_representante || '';
    document.getElementById('edit-rep-direccion').value = base.direccion_representante || base.direccion || '';

    modal.style.display = 'flex';
}

function cerrarModalEditarRepresentante() {
    const modal = document.getElementById('edit-rep-modal');
    if (modal) modal.style.display = 'none';
}

function guardarEdicionRepresentante(event) {
    event.preventDefault();

    const nombreOriginal = document.getElementById('edit-rep-nombre-original').value;
    const claveOriginal = String(nombreOriginal || '').trim().toLowerCase();
    const nuevoNombre = (document.getElementById('edit-rep-nombre')?.value || '').trim();
    const nuevoTelefono = (document.getElementById('edit-rep-telefono')?.value || '').trim();
    const nuevaDireccion = (document.getElementById('edit-rep-direccion')?.value || '').trim();

    if (!nuevoNombre || !esSoloLetrasValido(nuevoNombre)) {
        mostrarToast("El nombre del representante solo debe contener letras.", "error");
        return;
    }

    if (!esTelefonoFormato0000Valido(nuevoTelefono)) {
        mostrarErrorCampo('edit-rep-telefono', 'error-edit-rep-tel', 'El teléfono debe tener el formato 0000-0000000.');
        mostrarToast("El teléfono debe tener el formato 0000-0000000.", "error");
        return;
    }
    mostrarErrorCampo('edit-rep-telefono', 'error-edit-rep-tel', '');

    if (!nuevaDireccion) {
        mostrarToast("La dirección del representante es obligatoria.", "error");
        return;
    }

    let afectados = 0;
    const estudiantes = getEstudiantesLocal().map(est => {
        if (String(est.representante || '').trim().toLowerCase() === claveOriginal) {
            afectados++;
            return {
                ...est,
                representante: nuevoNombre,
                telefono_representante: nuevoTelefono,
                direccion_representante: nuevaDireccion
            };
        }
        return est;
    });

    saveEstudiantesLocal(estudiantes);
    cerrarModalEditarRepresentante();
    renderizarRepresentantes();
    registrarEventoBitacora(
        "Edición de representante",
        `"${nombreOriginal}" actualizado a "${nuevoNombre}" (${afectados} estudiante(s) vinculado(s)).`
    );
    mostrarToast("Datos del representante actualizados.", "success");
}

function guardarDocente(event) {
    event.preventDefault();
    const seccionesValidas = getSeccionesLocal();
    const nombre = (document.getElementById('docente-nombre')?.value || '').trim();
    const materia = document.getElementById('docente-materia')?.value || '';
    const anio = parseInt(document.getElementById('docente-anio')?.value || '', 10);
    const seccion = (document.getElementById('docente-seccion')?.value || '').toUpperCase();

    if (!nombre || !esSoloLetrasValido(nombre) || !materia || !anio || !seccionesValidas.includes(seccion)) {
        mostrarToast("Completa todos los campos del docente (nombre solo letras).", "error");
        return;
    }

    const docentes = getDocentesLocal();
    docentes.push({
        id: Date.now(),
        nombre,
        materia,
        anio,
        seccion
    });
    saveDocentesLocal(docentes);

    document.getElementById('docente-form').reset();
    poblarDatalistDocentes();
    renderizarDocentes();
    registrarEventoBitacora("Asignación docente", `${nombre} asignado a ${materia} (${anio}° Año "${seccion}").`);
    mostrarToast("Docente asignado a la sección.", "success");
}

function eliminarDocente(idDocente) {
    const docentes = getDocentesLocal();
    const objetivo = docentes.find(d => d.id === idDocente);
    if (!objetivo) return;
    if (!confirm(`¿Quitar asignación de ${objetivo.nombre} en ${objetivo.anio}° "${objetivo.seccion}"?`)) return;

    const filtrados = docentes.filter(d => d.id !== idDocente);
    saveDocentesLocal(filtrados);
    poblarDatalistDocentes();
    renderizarDocentes();
    registrarEventoBitacora("Baja docente", `Se removió a ${objetivo.nombre} de ${objetivo.anio}° "${objetivo.seccion}".`);
    mostrarToast("Asignación de docente eliminada.", "info");
}

function renderizarDocentes() {
    const tbody = document.getElementById('tabla-docentes-body');
    if (!tbody) return;

    const docentes = getDocentesLocal();
    const estudiantes = getEstudiantesLocal();
    tbody.innerHTML = '';

    if (docentes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 1.5rem;">No hay docentes asignados aún.</td></tr>`;
        return;
    }

    docentes.forEach(doc => {
        const matricula = estudiantes.filter(e =>
            parseInt(e.anio_asignado, 10) === parseInt(doc.anio, 10) &&
            String(e.seccion || '').toUpperCase() === String(doc.seccion || '').toUpperCase()
        ).length;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${doc.nombre}</strong></td>
            <td>${doc.materia}</td>
            <td>${doc.anio}° Año • Sec. "${doc.seccion}"</td>
            <td>${matricula} alumno${matricula === 1 ? '' : 's'}</td>
            <td>
                <button type="button" onclick="eliminarDocente(${doc.id})" style="background: #dc2626; color: white; border: none; padding: 5px 9px; border-radius: 6px; cursor: pointer; font-size: 0.78rem;">
                    Quitar
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function poblarDatalistDocentes() {
    const dl = document.getElementById('lista-docentes-datalist');
    if (!dl) return;
    const nombresUnicos = [...new Set(getDocentesLocal().map(d => d.nombre).filter(Boolean))];
    dl.innerHTML = '';
    nombresUnicos.forEach(n => {
        const opt = document.createElement('option');
        opt.value = n;
        dl.appendChild(opt);
    });
}

// ==========================================
// EDAD, ESTUDIANTES Y CHECKLISTS DE MATERIAS
// ==========================================

function calcularEdadDesdeFecha(valorFecha) {
    if (!valorFecha || esFechaFutura(valorFecha)) return '';
    const partes = valorFecha.split('-');
    if (partes.length !== 3) return '';

    const anioNac = parseInt(partes[0], 10);
    const mesNac = parseInt(partes[1], 10) - 1;
    const diaNac = parseInt(partes[2], 10);

    const hoy = new Date();
    let edad = hoy.getFullYear() - anioNac;
    const mesActual = hoy.getMonth();
    const diaActual = hoy.getDate();

    if (mesActual < mesNac || (mesActual === mesNac && diaActual < diaNac)) {
        edad--;
    }

    return edad >= 0 ? edad : '';
}

function calcularEdadAutomatica() {
    const fechaInput = document.getElementById('fecha-nacimiento');
    const edadInput = document.getElementById('edad');
    if (!fechaInput || !edadInput) return;

    const val = fechaInput.value;
    if (!val) {
        edadInput.value = '';
        mostrarErrorCampo('fecha-nacimiento', 'error-fecha-nacimiento', '');
        return;
    }

    if (esFechaFutura(val)) {
        edadInput.value = '';
        mostrarErrorCampo('fecha-nacimiento', 'error-fecha-nacimiento', 'Error: la fecha de nacimiento no puede ser mayor a la fecha actual.');
        mostrarToast("Error: la fecha de nacimiento no puede ser mayor a la fecha actual.", "error");
        return;
    }

    mostrarErrorCampo('fecha-nacimiento', 'error-fecha-nacimiento', '');
    edadInput.value = calcularEdadDesdeFecha(val);
}

function calcularEdadEdicionAutomatica() {
    const fechaInput = document.getElementById('edit-est-fnac');
    const edadInput = document.getElementById('edit-est-edad');
    if (!fechaInput || !edadInput) return;

    const val = fechaInput.value;
    if (!val) {
        edadInput.value = '';
        mostrarErrorCampo('edit-est-fnac', 'error-edit-est-fnac', '');
        return;
    }

    if (esFechaFutura(val)) {
        edadInput.value = '';
        mostrarErrorCampo('edit-est-fnac', 'error-edit-est-fnac', 'Error: la fecha de nacimiento no puede ser mayor a la fecha actual.');
        mostrarToast("Error: la fecha de nacimiento no puede ser mayor a la fecha actual.", "error");
        return;
    }

    mostrarErrorCampo('edit-est-fnac', 'error-edit-est-fnac', '');
    edadInput.value = calcularEdadDesdeFecha(val);
}

function renderChecklistMaterias(containerId, seleccionadas = [], claseItem = 'chk-materia-item') {
    const cont = document.getElementById(containerId);
    if (!cont) return;

    const setSel = new Set(Array.isArray(seleccionadas) ? seleccionadas : MATERIAS_EDUCATIVAS);
    cont.innerHTML = '';

    MATERIAS_EDUCATIVAS.forEach(mat => {
        const lbl = document.createElement('label');
        lbl.className = 'checklist-pill';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = claseItem;
        cb.value = mat;
        cb.checked = setSel.has(mat);
        const span = document.createElement('span');
        span.textContent = mat;
        lbl.appendChild(cb);
        lbl.appendChild(span);
        cont.appendChild(lbl);
    });
}

function toggleTodasMateriasAsignacion() {
    const cbs = document.querySelectorAll('.chk-assign-materia');
    if (cbs.length === 0) return;
    const todasMarcadas = Array.from(cbs).every(cb => cb.checked);
    cbs.forEach(cb => { cb.checked = !todasMarcadas; });
}

function abrirModalEditarEstudiante(cedula) {
    const cedulaNorm = normalizarCedula(cedula);
    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === cedulaNorm);
    const modal = document.getElementById('edit-student-modal');
    if (!est || !modal) return;

    mostrarErrorCampo('edit-est-fnac', 'error-edit-est-fnac', '');
    mostrarErrorCampo('edit-est-telefono', 'error-edit-est-tel', '');
    mostrarErrorCampo('edit-est-telrep', 'error-edit-est-telrep', '');

    document.getElementById('edit-est-cedula-original').value = est.cedula;
    document.getElementById('edit-est-subtitulo').textContent = `Cédula: ${est.cedula}`;
    document.getElementById('edit-est-nombres').value = est.nombres || '';
    document.getElementById('edit-est-genero').value = est.genero || '';
    document.getElementById('edit-est-fnac').value = est.fecha_nacimiento || '';
    document.getElementById('edit-est-edad').value = est.edad || calcularEdadDesdeFecha(est.fecha_nacimiento) || '';
    document.getElementById('edit-est-estatus').value = est.estatus || (est.anio_asignado ? 'Regular' : 'Nuevo Ingreso');
    document.getElementById('edit-est-correo').value = est.correo || '';
    document.getElementById('edit-est-telefono').value = est.telefono || '';
    document.getElementById('edit-est-direccion').value = est.direccion || '';
    document.getElementById('edit-est-rep').value = est.representante || '';
    document.getElementById('edit-est-parentesco').value = est.parentesco || '';
    document.getElementById('edit-est-telrep').value = est.telefono_representante || '';
    document.getElementById('edit-est-dirrep').value = est.direccion_representante || est.direccion || '';
    document.getElementById('edit-est-tipo-sangre').value = est.tipo_sangre || '';
    document.getElementById('edit-est-medico').value = est.datos_medicos || '';

    renderChecklistMaterias('edit-est-materias-checklist', est.materias_inscritas || MATERIAS_EDUCATIVAS, 'chk-edit-materia');

    modal.style.display = 'flex';
}

function cerrarModalEditarEstudiante() {
    const modal = document.getElementById('edit-student-modal');
    if (modal) modal.style.display = 'none';
}

function guardarEdicionEstudiante(event) {
    event.preventDefault();

    const cedulaOriginal = document.getElementById('edit-est-cedula-original').value;
    const cedulaNorm = normalizarCedula(cedulaOriginal);
    const nombres = document.getElementById('edit-est-nombres').value.trim();
    const genero = document.getElementById('edit-est-genero').value;
    const fechaNacimiento = document.getElementById('edit-est-fnac').value;
    const estatus = document.getElementById('edit-est-estatus')?.value || 'Regular';
    const correo = document.getElementById('edit-est-correo').value.trim();
    const telefono = document.getElementById('edit-est-telefono').value.trim() || null;
    const direccion = document.getElementById('edit-est-direccion').value.trim();
    const representante = document.getElementById('edit-est-rep').value.trim();
    const parentesco = document.getElementById('edit-est-parentesco').value;
    const telefonoRep = document.getElementById('edit-est-telrep').value.trim();
    const direccionRep = document.getElementById('edit-est-dirrep').value.trim();
    const tipoSangre = document.getElementById('edit-est-tipo-sangre').value || '';
    const datosMedicos = (document.getElementById('edit-est-medico')?.value || '').trim();
    const materiasInscritas = Array.from(document.querySelectorAll('.chk-edit-materia:checked')).map(cb => cb.value);

    if (!nombres || !esSoloLetrasValido(nombres)) {
        mostrarToast("El nombre del estudiante solo debe contener letras.", "error");
        return;
    }

    if (esFechaFutura(fechaNacimiento)) {
        mostrarErrorCampo('edit-est-fnac', 'error-edit-est-fnac', 'Error: la fecha de nacimiento no puede ser mayor a la fecha actual.');
        mostrarToast("Error: la fecha de nacimiento no puede ser mayor a la fecha actual.", "error");
        return;
    }
    mostrarErrorCampo('edit-est-fnac', 'error-edit-est-fnac', '');
    calcularEdadEdicionAutomatica();
    const edad = parseInt(document.getElementById('edit-est-edad').value, 10);

    if (telefono && !esTelefonoFormato0000Valido(telefono)) {
        mostrarErrorCampo('edit-est-telefono', 'error-edit-est-tel', 'El teléfono debe tener el formato 0000-0000000.');
        mostrarToast("El teléfono debe tener el formato 0000-0000000.", "error");
        return;
    }
    mostrarErrorCampo('edit-est-telefono', 'error-edit-est-tel', '');

    if (!representante || !esSoloLetrasValido(representante)) {
        mostrarToast("El nombre del representante solo debe contener letras.", "error");
        return;
    }

    if (!esTelefonoFormato0000Valido(telefonoRep)) {
        mostrarErrorCampo('edit-est-telrep', 'error-edit-est-telrep', 'El teléfono del representante debe tener el formato 0000-0000000.');
        mostrarToast("El teléfono del representante debe tener el formato 0000-0000000.", "error");
        return;
    }
    mostrarErrorCampo('edit-est-telrep', 'error-edit-est-telrep', '');

    if (!genero || !fechaNacimiento || Number.isNaN(edad) || edad < 0 || !correo || !direccion || !parentesco || !direccionRep) {
        mostrarToast("Completa todos los campos obligatorios con datos válidos.", "error");
        return;
    }

    let estudiantes = getEstudiantesLocal();
    estudiantes = estudiantes.map(est => {
        if (normalizarCedula(est.cedula) === cedulaNorm) {
            return {
                ...est,
                nombres,
                genero,
                fecha_nacimiento: fechaNacimiento,
                edad,
                estatus,
                correo,
                telefono,
                direccion,
                representante,
                parentesco,
                telefono_representante: telefonoRep,
                direccion_representante: direccionRep,
                tipo_sangre: tipoSangre,
                datos_medicos: datosMedicos,
                materias_inscritas: materiasInscritas
            };
        }
        return est;
    });

    saveEstudiantesLocal(estudiantes);
    registrarEventoBitacora("Edición de estudiante", `Datos actualizados para ${nombres} (Cédula: ${cedulaOriginal}, Estatus: ${estatus}, Rep.: ${representante} [${parentesco}]).`);
    cerrarModalEditarEstudiante();
    cargarDatosDesdeServidor('dashboard');
    if (anioSeleccionadoActual && seccionSeleccionadaActual) {
        document.getElementById('paso-anos-matricula').style.display = 'none';
        document.getElementById('paso-tabla-matricula').style.display = 'block';
        renderizarTablaEstudiantesSeccion();
    }
    mostrarToast("Perfil del estudiante actualizado.", "success");
}

function toggleMobileSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const icon = document.getElementById('menu-toggle-icon');

    if (!sidebar || !overlay) return;

    const estaAbierto = sidebar.classList.contains('mobile-open');
    if (estaAbierto) {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
        if (icon) icon.className = 'bx bx-menu';
    } else {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('active');
        if (icon) icon.className = 'bx bx-x';
    }
}

function normalizarCedula(cedula) {
    return String(cedula || '').trim().toUpperCase();
}

// Solo números enteros entre 0 y 20
function validarRangoNota(nota) {
    const raw = String(nota ?? '').trim();
    if (raw === '') return null;
    const numero = Number(raw);
    if (!Number.isFinite(numero) || !Number.isInteger(numero) || numero < 0 || numero > 20) {
        return null;
    }
    return numero;
}

function calcularPromedioNotas(notasLista) {
    if (!Array.isArray(notasLista) || notasLista.length === 0) {
        return null;
    }
    const suma = notasLista.reduce((acc, item) => acc + (parseInt(item.nota, 10) || 0), 0);
    return (suma / notasLista.length).toFixed(1);
}

window.baseDeDatosEstudiantes = [];
let ultimaConsultaCedulaNorm = null;
let ultimaConsultaCedulaRaw = '';

document.addEventListener('DOMContentLoaded', () => {
    aplicarConfigDireccionEnUI();
    renderChecklistMaterias('assign-materias-checklist', MATERIAS_EDUCATIVAS, 'chk-assign-materia');
    mostrarSelectorDeRol();
    cargarDatosDesdeServidor();
    renderizarBitacora();
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        const repModal = document.getElementById('edit-rep-modal');
        if (repModal && repModal.style.display === 'flex') {
            cerrarModalEditarRepresentante();
            return;
        }
        const editModal = document.getElementById('edit-student-modal');
        if (editModal && editModal.style.display === 'flex') {
            cerrarModalEditarEstudiante();
            return;
        }
        const sidebar = document.getElementById('app-sidebar');
        if (sidebar && sidebar.classList.contains('mobile-open')) {
            toggleMobileSidebar();
        }
    }
});

// ==========================================
// 1. CONTROL DE ACCESO Y ROLES
// ==========================================

function mostrarSelectorDeRol() {
    const roleScreen = document.getElementById('role-selector-screen');
    const adminLogin = document.getElementById('admin-login-modal');
    const studentScreen = document.getElementById('student-portal-screen');
    const adminApp = document.getElementById('admin-app-container');

    if (roleScreen) roleScreen.style.display = 'flex';
    if (adminLogin) adminLogin.style.display = 'none';
    if (studentScreen) studentScreen.style.display = 'none';
    if (adminApp) adminApp.style.display = 'none';
}

function abrirLoginAdmin() {
    const roleScreen = document.getElementById('role-selector-screen');
    const adminLogin = document.getElementById('admin-login-modal');
    const errorMsg = document.getElementById('login-error');
    const formLogin = document.getElementById('form-admin-login');

    if (roleScreen) roleScreen.style.display = 'none';
    if (adminLogin) adminLogin.style.display = 'flex';
    if (errorMsg) errorMsg.style.display = 'none';
    if (formLogin) formLogin.reset();
}

function volverASeleccionRol() {
    mostrarSelectorDeRol();
}

async function validarLoginAdmin(event) {
    event.preventDefault();

    const usuarioInput = document.getElementById('admin-user');
    const passInput = document.getElementById('admin-pass');
    const errorMsg = document.getElementById('login-error');

    const usuario = usuarioInput ? usuarioInput.value.trim().toLowerCase() : '';
    const password = passInput ? passInput.value.trim() : '';

    const hashIngresado = await sha256Hex(password);
    const credencialesValidas =
        usuario === ADMIN_USERNAME_EXPECTED &&
        hashIngresado !== null &&
        hashIngresado === ADMIN_PASSWORD_SHA256;

    if (credencialesValidas) {
        const adminLogin = document.getElementById('admin-login-modal');
        const adminApp = document.getElementById('admin-app-container');

        if (errorMsg) errorMsg.style.display = 'none';
        if (adminLogin) adminLogin.style.display = 'none';
        if (adminApp) adminApp.style.display = 'flex';

        aplicarConfigDireccionEnUI();
        registrarEventoBitacora("Inicio de sesión", "Acceso administrativo concedido.");
        mostrarToast("Bienvenido al panel administrativo.", "success");
        switchTab('dashboard');
    } else {
        if (errorMsg) errorMsg.style.display = 'block';
        mostrarToast("Credenciales administrativas incorrectas.", "error");
    }
}

function selectRole(role) {
    if (role === 'admin') {
        abrirLoginAdmin();
    } else if (role === 'student') {
        const roleScreen = document.getElementById('role-selector-screen');
        const studentScreen = document.getElementById('student-portal-screen');
        const adminApp = document.getElementById('admin-app-container');

        if (roleScreen) roleScreen.style.display = 'none';
        if (studentScreen) studentScreen.style.display = 'flex';
        if (adminApp) adminApp.style.display = 'none';
    }
}

function resetRoleSelection() {
    const cedulaInput = document.getElementById('student-cedula-input');
    const resultsContainer = document.getElementById('student-results-container');
    const filtroSelect = document.getElementById('student-grade-filter');

    if (cedulaInput) cedulaInput.value = '';
    if (resultsContainer) resultsContainer.style.display = 'none';
    if (filtroSelect) filtroSelect.value = 'ALL';
    ultimaConsultaCedulaNorm = null;
    ultimaConsultaCedulaRaw = '';

    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');

    mostrarSelectorDeRol();
}

function aplicarFiltroConsultaEstudiante() {
    if (!ultimaConsultaCedulaNorm) return;
    renderizarResultadosConsultaEstudiante(ultimaConsultaCedulaNorm, ultimaConsultaCedulaRaw);
}

function renderizarResultadosConsultaEstudiante(cedulaNorm, cedulaRaw) {
    const cfg = getConfigDireccion();
    const notaMinima = cfg.nota_minima;

    const resultsContainer = document.getElementById('student-results-container');
    const resName = document.getElementById('res-student-name');
    const resCedula = document.getElementById('res-student-cedula');
    const resSeccion = document.getElementById('res-student-seccion');
    const tbody = document.getElementById('res-student-grades-body');
    const filtroSelect = document.getElementById('student-grade-filter');

    if (!resultsContainer || !tbody) return;

    resultsContainer.style.display = 'block';
    if (resCedula) resCedula.innerText = cedulaRaw;

    const estudiantes = getEstudiantesLocal();
    const estudiante = estudiantes.find(est => normalizarCedula(est.cedula) === cedulaNorm);

    if (estudiante) {
        if (resName) resName.innerText = estudiante.nombres;
        if (resSeccion) {
            resSeccion.innerText = estudiante.anio_asignado
                ? `${estudiante.anio_asignado}° Año - Sección "${estudiante.seccion || '--'}"`
                : 'Pendiente por asignar';
        }
    } else {
        if (resName) resName.innerText = "Estudiante no registrado";
        if (resSeccion) resSeccion.innerText = '--';
    }

    const todasNotas = getNotasLocal().filter(n => normalizarCedula(n.cedula_estudiante) === cedulaNorm);
    const filtroActual = filtroSelect ? filtroSelect.value : 'ALL';

    const notasFiltradas = todasNotas.filter(n => {
        const notaNum = parseInt(n.nota, 10);
        if (filtroActual === 'APROBADO') return notaNum >= notaMinima;
        if (filtroActual === 'REPROBADO') return notaNum < notaMinima;
        return true;
    });

    tbody.innerHTML = '';

    if (todasNotas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #dc2626; padding: 1rem;">No se encontraron evaluaciones registradas para la cédula ${cedulaRaw}.</td></tr>`;
        return;
    }

    if (notasFiltradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #64748b; padding: 1rem;">No hay calificaciones que coincidan con el filtro seleccionado.</td></tr>`;
        return;
    }

    notasFiltradas.forEach(n => {
        const tr = document.createElement('tr');
        const notaNum = parseInt(n.nota, 10);
        const aprobado = notaNum >= notaMinima;
        const estadoSpan = aprobado
            ? `<span style="color: #16a34a; font-weight: bold; background: #dcfce7; padding: 4px 8px; border-radius: 4px;">Aprobado</span>`
            : `<span style="color: #dc2626; font-weight: bold; background: #fee2e2; padding: 4px 8px; border-radius: 4px;">Reprobado</span>`;

        const secTexto = n.anio && n.seccion ? `${n.anio}° "${n.seccion}"` : (n.seccion || '--');
        const perTexto = n.periodo || '--';

        tr.innerHTML = `
            <td>${n.materia}</td>
            <td>${n.docente || '--'}</td>
            <td>${secTexto} • ${perTexto}</td>
            <td><strong>${notaNum}</strong></td>
            <td>${estadoSpan}</td>
        `;
        tbody.appendChild(tr);
    });

    const promedio = calcularPromedioNotas(todasNotas);
    if (promedio !== null) {
        const promNum = parseFloat(promedio);
        const promEstado = promNum >= notaMinima
            ? `<span style="color: #16a34a; font-weight: bold; background: #dcfce7; padding: 4px 8px; border-radius: 4px;">Promedio Aprobado</span>`
            : `<span style="color: #dc2626; font-weight: bold; background: #fee2e2; padding: 4px 8px; border-radius: 4px;">Promedio Reprobado</span>`;

        const trProm = document.createElement('tr');
        trProm.innerHTML = `
            <td colspan="3"><strong>Promedio General (${todasNotas.length} ${todasNotas.length === 1 ? 'materia' : 'materias'})</strong></td>
            <td><strong>${promNum.toFixed(1)}</strong></td>
            <td>${promEstado}</td>
        `;
        tbody.appendChild(trProm);
    }
}

function fetchStudentGrades(event) {
    if (event) event.preventDefault();

    const cedulaInput = document.getElementById('student-cedula-input');
    if (!cedulaInput) return;

    const cedulaRaw = cedulaInput.value.trim();
    const cedulaNorm = normalizarCedula(cedulaRaw);

    if (!cedulaNorm) {
        mostrarToast("Ingresa tu número de cédula para consultar.", "error");
        return;
    }

    ultimaConsultaCedulaNorm = cedulaNorm;
    ultimaConsultaCedulaRaw = cedulaRaw;
    renderizarResultadosConsultaEstudiante(cedulaNorm, cedulaRaw);
    mostrarToast("Calificaciones consultadas.", "info");
}

function imprimirBoletaActual() {
    if (!ultimaConsultaCedulaNorm) {
        mostrarToast("Primero consulta un estudiante para imprimir.", "warning");
        return;
    }
    window.print();
}

// ==========================================
// 2. DASHBOARD Y CARGA DE DATOS
// ==========================================

function cargarDatosDesdeServidor(tabActual = 'dashboard') {
    const estudiantes = getEstudiantesLocal();
    window.baseDeDatosEstudiantes = estudiantes;

    aplicarConfigDireccionEnUI();
    actualizarDashboardMetrics();
    poblarSelectores();
    poblarDesplegableMaterias('materia');
    poblarDesplegableMaterias('nueva-materia-input');
    poblarDesplegableMaterias('lista-nota-materia');
    poblarDesplegableMaterias('docente-materia');
    poblarDatalistDocentes();

    if (tabActual === 'matricula') {
        volverASeleccionAnio();
    } else if (tabActual === 'representantes') {
        renderizarRepresentantes();
    } else if (tabActual === 'docentes') {
        renderizarDocentes();
    } else if (tabActual === 'direccion') {
        renderizarSeccionDireccion();
    } else if (tabActual === 'bitacora') {
        renderizarBitacora();
    }
}

function actualizarDashboardMetrics() {
    const cfg = getConfigDireccion();
    const notaMinima = cfg.nota_minima;
    const secciones = getSeccionesLocal();

    const estudiantes = getEstudiantesLocal();
    const notas = getNotasLocal();
    const totalEstudiantes = estudiantes.length;

    const countTotalElem = document.getElementById('dash-total-estudiantes');
    const countPendientesElem = document.getElementById('dash-pendientes-asignar');
    const promedioEdadElem = document.getElementById('dash-promedio-edad');
    const promedioNotasElem = document.getElementById('dash-promedio-notas');
    const tasaAprobacionElem = document.getElementById('dash-tasa-aprobacion');
    const alertasAcademicasElem = document.getElementById('dash-alertas-academicas');

    const pendientes = estudiantes.filter(e => !e.anio_asignado).length;

    let promedioEdad = 0;
    if (totalEstudiantes > 0) {
        const sumaEdades = estudiantes.reduce((acc, curr) => acc + (parseFloat(curr.edad) || 0), 0);
        promedioEdad = (sumaEdades / totalEstudiantes).toFixed(1);
    }

    let promedioGeneral = '0';
    let tasaAprobacion = '0.0%';
    if (notas.length > 0) {
        const sumaNotas = notas.reduce((acc, n) => acc + (parseInt(n.nota, 10) || 0), 0);
        const promCalc = sumaNotas / notas.length;
        promedioGeneral = Number.isInteger(promCalc) ? String(promCalc) : promCalc.toFixed(1);
        const aprobadas = notas.filter(n => parseInt(n.nota, 10) >= notaMinima).length;
        tasaAprobacion = `${((aprobadas / notas.length) * 100).toFixed(1)}%`;
    }

    let sinNotas = 0;
    let conReprobadas = 0;
    estudiantes.forEach(est => {
        const cedNorm = normalizarCedula(est.cedula);
        const notasEst = notas.filter(n => normalizarCedula(n.cedula_estudiante) === cedNorm);
        if (notasEst.length === 0) {
            sinNotas++;
        } else if (notasEst.some(n => parseInt(n.nota, 10) < notaMinima)) {
            conReprobadas++;
        }
    });

    if (countTotalElem) countTotalElem.innerText = totalEstudiantes;
    if (countPendientesElem) countPendientesElem.innerText = pendientes;
    if (promedioEdadElem) promedioEdadElem.innerText = `${promedioEdad} años`;
    if (promedioNotasElem) promedioNotasElem.innerText = promedioGeneral;
    if (tasaAprobacionElem) tasaAprobacionElem.innerText = tasaAprobacion;
    if (alertasAcademicasElem) alertasAcademicasElem.innerText = `${sinNotas} / ${conReprobadas}`;

    const distributionContainer = document.getElementById('dashboard-years-distribution');
    if (!distributionContainer) return;

    distributionContainer.innerHTML = '';

    for (let anio = 1; anio <= 5; anio++) {
        const estudiantesAnio = estudiantes.filter(e => parseInt(e.anio_asignado, 10) === anio);
        const cantAnio = estudiantesAnio.length;
        const porcAnio = totalEstudiantes > 0 ? ((cantAnio / totalEstudiantes) * 100).toFixed(1) : '0.0';

        let seccionesHTML = '';
        secciones.forEach(sec => {
            const cantSec = estudiantesAnio.filter(e => (e.seccion || '').toUpperCase() === sec).length;
            const porcSecRelativo = cantAnio > 0 ? ((cantSec / cantAnio) * 100).toFixed(0) : '0';
            const porcSecTotal = totalEstudiantes > 0 ? ((cantSec / totalEstudiantes) * 100).toFixed(1) : '0.0';

            seccionesHTML += `
                <div class="dash-sec-item">
                    <div class="dash-sec-header">
                        <span>Sección ${sec}</span>
                        <span><b>${cantSec}</b> alumnos (${porcSecTotal}% total)</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill sec-fill" style="width: ${porcSecRelativo}%;"></div>
                    </div>
                </div>
            `;
        });

        const yearCard = document.createElement('div');
        yearCard.className = 'dash-year-card';
        yearCard.innerHTML = `
            <div class="dash-year-title-box">
                <div>
                    <h3>${anio}° Año</h3>
                    <p class="dash-year-sub">${cantAnio} de ${totalEstudiantes} estudiantes</p>
                </div>
                <span class="dash-year-badge">${porcAnio}%</span>
            </div>
            <div class="progress-bar-bg" style="margin-bottom: 1rem;">
                <div class="progress-bar-fill year-fill" style="width: ${porcAnio}%;"></div>
            </div>
            <div class="dash-sections-container">
                ${seccionesHTML}
            </div>
        `;
        distributionContainer.appendChild(yearCard);
    }
}

function poblarDesplegableMaterias(idSelect) {
    const select = document.getElementById(idSelect);
    if (!select) return;

    const valorPrevio = select.value;
    select.innerHTML = '<option value="">-- Seleccionar Materia --</option>';
    MATERIAS_EDUCATIVAS.forEach(mat => {
        const option = document.createElement('option');
        option.value = mat;
        option.textContent = mat;
        select.appendChild(option);
    });
    if (valorPrevio && MATERIAS_EDUCATIVAS.includes(valorPrevio)) {
        select.value = valorPrevio;
    }
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.nav-menu a').forEach(link => link.classList.remove('active'));

    const targetTab = document.getElementById(`tab-${tabId}`);
    if (targetTab) targetTab.classList.add('active');

    const activeLink = Array.from(document.querySelectorAll('.nav-menu a')).find(link => link.getAttribute('onclick')?.includes(tabId));
    if (activeLink) activeLink.classList.add('active');

    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const icon = document.getElementById('menu-toggle-icon');
    if (sidebar && sidebar.classList.contains('mobile-open')) {
        sidebar.classList.remove('mobile-open');
        if (overlay) overlay.classList.remove('active');
        if (icon) icon.className = 'bx bx-menu';
    }

    cargarDatosDesdeServidor(tabId);

    if (tabId === 'notas') {
        const yearSelect = document.getElementById('select-year-grade');
        if (yearSelect) yearSelect.value = '';
        filtrarEstudiantesPorAnio();
        cargarListaSeccionParaNotas();
    }
}

function saveStudent(event) {
    event.preventDefault();

    const cedulaInput = document.getElementById('cedula');
    formatearCedulaVenezolana(cedulaInput);
    const cedula = cedulaInput.value.trim();
    const cedulaNorm = normalizarCedula(cedula);

    const nombresInput = document.getElementById('nombres');
    filtrarSoloLetrasInput(nombresInput);
    const nombres = nombresInput.value.trim();

    const fechaNacimiento = document.getElementById('fecha-nacimiento').value;
    const genero = document.getElementById('genero').value;
    const estatus = document.getElementById('estatus-estudiante')?.value || 'Nuevo Ingreso';

    const telInput = document.getElementById('telefono');
    formatearTelefono0000(telInput);
    const telefono = telInput.value.trim() || null;

    const correo = document.getElementById('correo').value.trim();
    const direccion = document.getElementById('direccion').value.trim();

    const repInput = document.getElementById('representante');
    filtrarSoloLetrasInput(repInput);
    const representante = repInput.value.trim();

    const parentesco = document.getElementById('parentesco').value;

    const telRepInput = document.getElementById('telefono-rep');
    formatearTelefono0000(telRepInput);
    const telefonoRep = telRepInput.value.trim();

    const direccionRep = document.getElementById('direccion-rep').value.trim();
    const tipoSangre = document.getElementById('tipo-sangre').value || '';
    const datosMedicos = (document.getElementById('datos-medicos')?.value || '').trim();

    let hayError = false;

    if (!esCedulaValida8Digitos(cedula)) {
        mostrarErrorCampo('cedula', 'error-cedula', 'La cédula debe tener exactamente 8 números (se formatea como V-00000000).');
        hayError = true;
    } else {
        mostrarErrorCampo('cedula', 'error-cedula', '');
    }

    if (!nombres || !esSoloLetrasValido(nombres)) {
        mostrarErrorCampo('nombres', 'error-nombres', 'Solo se permiten letras y espacios.');
        hayError = true;
    } else {
        mostrarErrorCampo('nombres', 'error-nombres', '');
    }

    if (!fechaNacimiento) {
        mostrarErrorCampo('fecha-nacimiento', 'error-fecha-nacimiento', 'Selecciona la fecha de nacimiento.');
        hayError = true;
    } else if (esFechaFutura(fechaNacimiento)) {
        document.getElementById('edad').value = '';
        mostrarErrorCampo('fecha-nacimiento', 'error-fecha-nacimiento', 'Error: la fecha de nacimiento no puede ser mayor a la fecha actual.');
        hayError = true;
    } else {
        mostrarErrorCampo('fecha-nacimiento', 'error-fecha-nacimiento', '');
    }

    if (telefono && !esTelefonoFormato0000Valido(telefono)) {
        mostrarErrorCampo('telefono', 'error-telefono', 'El teléfono debe tener el formato 0000-0000000.');
        hayError = true;
    } else {
        mostrarErrorCampo('telefono', 'error-telefono', '');
    }

    if (!representante || !esSoloLetrasValido(representante)) {
        mostrarErrorCampo('representante', 'error-representante', 'El nombre del representante es obligatorio y solo admite letras.');
        hayError = true;
    } else {
        mostrarErrorCampo('representante', 'error-representante', '');
    }

    if (!esTelefonoFormato0000Valido(telefonoRep)) {
        mostrarErrorCampo('telefono-rep', 'error-telefono-rep', 'El teléfono del representante es obligatorio y debe tener el formato 0000-0000000.');
        hayError = true;
    } else {
        mostrarErrorCampo('telefono-rep', 'error-telefono-rep', '');
    }

    if (!parentesco || !direccionRep || !genero || !correo || !direccion) {
        hayError = true;
    }

    if (hayError) {
        mostrarToast("Revisa los campos marcados en rojo antes de guardar.", "error");
        return;
    }

    calcularEdadAutomatica();
    const edad = parseInt(document.getElementById('edad').value, 10);
    if (Number.isNaN(edad) || edad < 0) {
        mostrarToast("Fecha de nacimiento inválida.", "error");
        return;
    }

    const estudiantes = getEstudiantesLocal();

    if (estudiantes.some(est => normalizarCedula(est.cedula) === cedulaNorm)) {
        mostrarErrorCampo('cedula', 'error-cedula', 'La cédula ingresada ya se encuentra registrada.');
        mostrarToast("La cédula ingresada ya se encuentra registrada.", "error");
        return;
    }

    const nuevoEstudiante = {
        id: Date.now(),
        cedula: cedulaNorm,
        nombres: nombres,
        fecha_nacimiento: fechaNacimiento,
        edad: edad,
        genero: genero,
        estatus: estatus,
        telefono: telefono,
        correo: correo,
        direccion: direccion,
        representante: representante,
        parentesco: parentesco,
        telefono_representante: telefonoRep,
        direccion_representante: direccionRep,
        tipo_sangre: tipoSangre,
        datos_medicos: datosMedicos,
        materias_inscritas: [...MATERIAS_EDUCATIVAS],
        anio_asignado: null,
        seccion: null
    };

    estudiantes.push(nuevoEstudiante);
    saveEstudiantesLocal(estudiantes);

    registrarEventoBitacora("Registro de estudiante", `Se registró a ${nombres} (${cedulaNorm}, Estatus: ${estatus}, Rep.: ${representante} [${parentesco}]).`);
    mostrarToast("Estudiante guardado exitosamente.", "success");
    document.getElementById('student-form').reset();
    switchTab('dashboard');
}

function buscarRegularPorCedula() {
    const input = document.getElementById('buscar-regular-cedula');
    const out = document.getElementById('resultado-regular-cedula');
    if (!input || !out) return;

    formatearCedulaVenezolana(input);
    const cedulaNorm = normalizarCedula(input.value);
    if (!cedulaNorm) {
        out.innerHTML = `<span style="color:#dc2626;">Ingresa una cédula para buscar.</span>`;
        return;
    }

    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === cedulaNorm);

    if (!est) {
        out.innerHTML = `<span style="color:#dc2626;">No se encontró ningún estudiante con la cédula <b>${input.value.trim()}</b>.</span>`;
        return;
    }

    const estatusTexto = est.estatus || (est.anio_asignado ? 'Regular' : 'Nuevo Ingreso');
    const ubicacion = est.anio_asignado
        ? `${est.anio_asignado}° Año • Sección "${est.seccion || '-'}"`
        : 'Pendiente por asignar';

    out.innerHTML = `
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:0.65rem 0.8rem; color:#1e293b;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <div>
                    <strong>${est.nombres}</strong> (${est.cedula}) • <span style="font-size:0.78rem; font-weight:600; color:var(--primary-color);">${estatusTexto}</span><br>
                    <span style="font-size:0.78rem; color:#64748b;">Estado actual: ${ubicacion}</span>
                </div>
                <button type="button" onclick="seleccionarRegularEnLista('${est.cedula}')" class="btn-secondary-action" style="padding:5px 10px; font-size:0.78rem;">
                    <i class='bx bx-check'></i> Seleccionar para Inscribir
                </button>
            </div>
        </div>
    `;
}

function seleccionarRegularEnLista(cedula) {
    const cedNorm = normalizarCedula(cedula);
    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === cedNorm);
    if (!est) return;

    const estatusSel = document.getElementById('assign-estatus-select');
    if (estatusSel && est.estatus) {
        estatusSel.value = est.estatus;
    }

    if (!est.anio_asignado) {
        const cb = Array.from(document.querySelectorAll('.student-checkbox')).find(c => normalizarCedula(c.value) === cedNorm);
        if (cb) {
            cb.checked = true;
            cb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        renderChecklistMaterias('assign-materias-checklist', est.materias_inscritas || MATERIAS_EDUCATIVAS, 'chk-assign-materia');
        mostrarToast(`${est.nombres} marcado en la lista de inscripción.`, "info");
        return;
    }

    const yearSel = document.getElementById('assign-year-select');
    const secSel = document.getElementById('assign-section-select');
    if (yearSel) yearSel.value = String(est.anio_asignado);
    if (secSel && est.seccion) secSel.value = String(est.seccion).toUpperCase();
    renderChecklistMaterias('assign-materias-checklist', est.materias_inscritas || MATERIAS_EDUCATIVAS, 'chk-assign-materia');

    const inputBusq = document.getElementById('buscar-regular-cedula');
    if (inputBusq) inputBusq.dataset.regularCedula = est.cedula;

    mostrarToast(`Datos de ${est.nombres} cargados. Ajusta año, sección o materias y pulsa "Inscribir Seleccionados".`, "info");
}

function poblarSelectores() {
    const estudiantes = window.baseDeDatosEstudiantes || [];
    const disponibles = estudiantes.filter(est => !est.anio_asignado);
    const container = document.getElementById('unassigned-students-list');

    if (!container) return;
    container.innerHTML = '';

    if (disponibles.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #94a3b8; padding: 2rem;">No hay estudiantes pendientes por asignar.</p>';
        return;
    }

    disponibles.forEach(est => {
        const item = document.createElement('label');
        item.style.cssText = 'display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; border-bottom: 1px solid #f1f5f9; cursor: pointer; transition: background 0.2s;';
        item.onmouseover = () => item.style.background = '#f8fafc';
        item.onmouseout = () => item.style.background = 'transparent';

        const estBadge = est.estatus ? ` • ${est.estatus}` : '';

        item.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px;">
                <input type="checkbox" class="student-checkbox" value="${est.cedula}" style="width: 18px; height: 18px; cursor: pointer;">
                <span style="font-weight: 600; color: #334155;">${est.nombres}</span>
            </div>
            <span style="color: #64748b; font-size: 0.85rem; background: #f1f5f9; padding: 2px 8px; border-radius: 4px;">${est.cedula}${estBadge}</span>
        `;
        container.appendChild(item);
    });

    const masterCB = document.getElementById('select-all-students');
    if (masterCB) masterCB.checked = false;
}

function toggleSelectAll(masterCheckbox) {
    const checkboxes = document.querySelectorAll('.student-checkbox');
    checkboxes.forEach(cb => cb.checked = masterCheckbox.checked);
}

function ejecutarAsignacionMasiva() {
    const year = document.getElementById('assign-year-select').value;
    const seccion = document.getElementById('assign-section-select').value;
    const estatus = document.getElementById('assign-estatus-select')?.value || 'Regular';
    const seccionesValidas = getSeccionesLocal();

    const checkboxes = document.querySelectorAll('.student-checkbox:checked');
    const cedulasSeleccionadas = Array.from(checkboxes).map(cb => normalizarCedula(cb.value));

    const inputRegular = document.getElementById('buscar-regular-cedula');
    const cedulaRegularActiva = normalizarCedula(inputRegular?.dataset?.regularCedula || '');
    if (cedulaRegularActiva && !cedulasSeleccionadas.includes(cedulaRegularActiva)) {
        cedulasSeleccionadas.push(cedulaRegularActiva);
    }

    const materiasSeleccionadas = Array.from(document.querySelectorAll('.chk-assign-materia:checked')).map(cb => cb.value);

    if (!year || !seccion || !seccionesValidas.includes(seccion.toUpperCase())) {
        mostrarToast("Selecciona un año académico y una sección válida.", "warning");
        return;
    }

    if (cedulasSeleccionadas.length === 0) {
        mostrarToast("Selecciona al menos un estudiante o busca una cédula regular.", "warning");
        return;
    }

    if (materiasSeleccionadas.length === 0) {
        mostrarToast("Selecciona al menos una materia para inscribir.", "warning");
        return;
    }

    let estudiantes = getEstudiantesLocal();

    estudiantes = estudiantes.map(est => {
        if (cedulasSeleccionadas.includes(normalizarCedula(est.cedula))) {
            return {
                ...est,
                anio_asignado: parseInt(year, 10),
                seccion: seccion.toUpperCase(),
                estatus: estatus,
                materias_inscritas: materiasSeleccionadas
            };
        }
        return est;
    });

    saveEstudiantesLocal(estudiantes);
    if (inputRegular) {
        inputRegular.dataset.regularCedula = '';
        inputRegular.value = '';
    }
    const resRegular = document.getElementById('resultado-regular-cedula');
    if (resRegular) resRegular.innerHTML = '';

    registrarEventoBitacora(
        "Inscripción y asignación",
        `${cedulasSeleccionadas.length} estudiante(s) inscritos en ${year}° Año '${seccion.toUpperCase()}' (${estatus}, ${materiasSeleccionadas.length} materia(s)).`
    );
    mostrarToast(`${cedulasSeleccionadas.length} estudiantes inscritos en ${year}° Año '${seccion}'.`, "success");
    document.getElementById('assign-year-select').value = '';
    document.getElementById('assign-section-select').value = '';
    cargarDatosDesdeServidor('dashboard');
}

function ejecutarPromocionMasiva() {
    const anioOrigenRaw = document.getElementById('promote-source-year')?.value || '';
    const seccionOrigen = (document.getElementById('promote-source-section')?.value || '').toUpperCase();
    const reiniciarSeccion = Boolean(document.getElementById('promote-reset-section')?.checked);

    const anioOrigen = parseInt(anioOrigenRaw, 10);
    if (!anioOrigen || anioOrigen < 1 || anioOrigen > 4) {
        mostrarToast("Selecciona un año de origen entre 1er y 4to año.", "warning");
        return;
    }

    const anioDestino = anioOrigen + 1;
    let estudiantes = getEstudiantesLocal();

    const candidatos = estudiantes.filter(e =>
        parseInt(e.anio_asignado, 10) === anioOrigen &&
        (!seccionOrigen || (e.seccion || '').toUpperCase() === seccionOrigen)
    );

    if (candidatos.length === 0) {
        mostrarToast("No hay estudiantes que cumplan el criterio para promover.", "info");
        return;
    }

    const descSec = seccionOrigen ? ` Sección "${seccionOrigen}"` : '';
    if (!confirm(`¿Promover a ${candidatos.length} estudiante(s) de ${anioOrigen}° Año${descSec} a ${anioDestino}° Año?`)) {
        return;
    }

    estudiantes = estudiantes.map(e => {
        const coincide =
            parseInt(e.anio_asignado, 10) === anioOrigen &&
            (!seccionOrigen || (e.seccion || '').toUpperCase() === seccionOrigen);

        if (coincide) {
            return {
                ...e,
                anio_asignado: anioDestino,
                seccion: reiniciarSeccion ? null : (e.seccion || null)
            };
        }
        return e;
    });

    saveEstudiantesLocal(estudiantes);
    registrarEventoBitacora(
        "Promoción masiva",
        `${candidatos.length} estudiante(s) promovidos de ${anioOrigen}° Año${descSec} a ${anioDestino}° Año${reiniciarSeccion ? ' (sección pendiente)' : ''}.`
    );
    mostrarToast(`${candidatos.length} estudiante(s) promovidos a ${anioDestino}° Año.`, "success");
    cargarDatosDesdeServidor('dashboard');
}

// ==========================================
// CARGA DE NOTAS: POR LISTA DE SECCIÓN E INDIVIDUAL
// ==========================================

function cambiarModoCargaNotas(modo) {
    const panelLista = document.getElementById('panel-carga-lista-seccion');
    const formInd = document.getElementById('notes-form');
    const btnLista = document.getElementById('btn-modo-lista');
    const btnInd = document.getElementById('btn-modo-individual');

    if (modo === 'LISTA') {
        if (panelLista) panelLista.style.display = 'block';
        if (formInd) formInd.style.display = 'none';
        if (btnLista) btnLista.classList.add('active-mode');
        if (btnInd) btnInd.classList.remove('active-mode');
        cargarListaSeccionParaNotas();
    } else {
        if (panelLista) panelLista.style.display = 'none';
        if (formInd) formInd.style.display = 'block';
        if (btnInd) btnInd.classList.add('active-mode');
        if (btnLista) btnLista.classList.remove('active-mode');
    }
}

function cargarListaSeccionParaNotas() {
    const tbody = document.getElementById('tabla-carga-seccion-body');
    if (!tbody) return;

    const anio = parseInt(document.getElementById('lista-nota-anio')?.value || '', 10);
    const seccion = (document.getElementById('lista-nota-seccion')?.value || '').toUpperCase();
    const materia = document.getElementById('lista-nota-materia')?.value || '';
    const periodo = (document.getElementById('lista-nota-periodo')?.value || getPeriodoActivo()).trim();
    const docenteInput = document.getElementById('lista-nota-docente');

    if (!anio || !seccion) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #94a3b8; padding: 1.25rem;">Selecciona año y sección para ver la lista de estudiantes.</td></tr>`;
        return;
    }

    if (docenteInput && !docenteInput.value.trim() && materia) {
        const docAsignado = getDocentesLocal().find(d =>
            parseInt(d.anio, 10) === anio &&
            String(d.seccion || '').toUpperCase() === seccion &&
            String(d.materia || '').toLowerCase() === materia.toLowerCase()
        );
        if (docAsignado) {
            docenteInput.value = docAsignado.nombre;
        }
    }

    const estudiantes = getEstudiantesLocal()
        .filter(e => parseInt(e.anio_asignado, 10) === anio && String(e.seccion || '').toUpperCase() === seccion)
        .sort((a, b) => String(a.nombres || '').localeCompare(String(b.nombres || ''), 'es'));

    if (estudiantes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #94a3b8; padding: 1.25rem;">No hay estudiantes inscritos en ${anio}° Año Sección "${seccion}".</td></tr>`;
        return;
    }

    const notas = getNotasLocal();
    tbody.innerHTML = '';

    estudiantes.forEach(est => {
        const cedNorm = normalizarCedula(est.cedula);
        const notaExistente = materia
            ? notas.find(n =>
                normalizarCedula(n.cedula_estudiante) === cedNorm &&
                String(n.materia || '').toLowerCase() === materia.toLowerCase() &&
                String(n.periodo || '').toLowerCase() === periodo.toLowerCase()
            )
            : null;

        const valEntero = notaExistente ? parseInt(notaExistente.nota, 10) : '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><b>${est.cedula}</b></td>
            <td>${est.nombres}</td>
            <td>${notaExistente ? `<strong>${valEntero}</strong>` : '<span style="color:#94a3b8;">--</span>'}</td>
            <td>
                <input type="number" class="input-nota-seccion" data-cedula="${est.cedula}" min="0" max="20" step="1"
                    value="${valEntero}"
                    style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; width: 95px;">
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function guardarNotasListaSeccion() {
    const anio = parseInt(document.getElementById('lista-nota-anio')?.value || '', 10);
    const seccion = (document.getElementById('lista-nota-seccion')?.value || '').toUpperCase();
    const materia = document.getElementById('lista-nota-materia')?.value || '';
    const periodo = (document.getElementById('lista-nota-periodo')?.value || getPeriodoActivo()).trim();
    const docenteInput = document.getElementById('lista-nota-docente');
    filtrarSoloLetrasInput(docenteInput);
    const docente = (docenteInput?.value || '').trim();

    if (!anio || !seccion || !materia || !periodo || !docente) {
        mostrarToast("Completa año, sección, materia, período y docente (solo letras).", "warning");
        return;
    }

    const inputs = document.querySelectorAll('.input-nota-seccion');
    if (inputs.length === 0) {
        mostrarToast("No hay estudiantes cargados en la lista.", "warning");
        return;
    }

    let notas = getNotasLocal();
    let guardadas = 0;

    for (const inp of inputs) {
        const rawVal = inp.value.trim();
        if (rawVal === '') continue;

        const validada = validarRangoNota(rawVal);
        if (validada === null) {
            mostrarToast(`Nota inválida (${rawVal}) para cédula ${inp.dataset.cedula}. Debe ser un número entero entre 0 y 20.`, "error");
            return;
        }

        const cedula = inp.dataset.cedula;
        const cedNorm = normalizarCedula(cedula);

        const idx = notas.findIndex(n =>
            normalizarCedula(n.cedula_estudiante) === cedNorm &&
            String(n.materia || '').toLowerCase() === materia.toLowerCase() &&
            String(n.periodo || '').toLowerCase() === periodo.toLowerCase()
        );

        if (idx >= 0) {
            notas[idx] = {
                ...notas[idx],
                docente,
                anio,
                seccion,
                nota: validada
            };
        } else {
            notas.push({
                id: Date.now() + Math.random(),
                cedula_estudiante: cedula,
                materia,
                docente,
                anio,
                seccion,
                periodo,
                nota: validada
            });
        }
        guardadas++;
    }

    if (guardadas === 0) {
        mostrarToast("Ingresa al menos una calificación entera en la lista para guardar.", "warning");
        return;
    }

    saveNotasLocal(notas);
    registrarEventoBitacora(
        "Carga de notas por sección",
        `${guardadas} calificación(es) entera(s) guardadas en ${anio}° "${seccion}" • Materia: ${materia} • Docente: ${docente} • Período: ${periodo}.`
    );
    mostrarToast(`${guardadas} calificación(es) guardada(s) en la sección.`, "success");
    cargarListaSeccionParaNotas();
    actualizarDashboardMetrics();
}

function filtrarEstudiantesPorAnio() {
    const anioSeleccionado = document.getElementById('select-year-grade').value;
    const selectEstudiante = document.getElementById('select-student-grade');
    const secDisplay = document.getElementById('seccion-evaluacion-display');
    if (secDisplay) secDisplay.value = '';

    if (!selectEstudiante) return;

    if (!anioSeleccionado) {
        selectEstudiante.innerHTML = '<option value="">-- Selecciona primero un año --</option>';
        selectEstudiante.disabled = true;
        return;
    }

    const estudiantes = window.baseDeDatosEstudiantes || [];
    const estudiantesDelAnio = estudiantes.filter(est => parseInt(est.anio_asignado, 10) === parseInt(anioSeleccionado, 10));

    selectEstudiante.innerHTML = '<option value="">-- Seleccionar Estudiante --</option>';

    if (estudiantesDelAnio.length === 0) {
        selectEstudiante.innerHTML = '<option value="">No hay estudiantes inscritos en este año</option>';
        selectEstudiante.disabled = true;
        return;
    }

    selectEstudiante.disabled = false;
    estudiantesDelAnio.forEach(est => {
        const option = document.createElement('option');
        option.value = est.cedula;
        option.text = `${est.nombres} (${est.cedula}) - Sec. ${est.seccion || 'Sin sec.'}`;
        selectEstudiante.appendChild(option);
    });
}

function actualizarInfoSeccionEvaluacion() {
    const cedula = document.getElementById('select-student-grade')?.value || '';
    const secDisplay = document.getElementById('seccion-evaluacion-display');
    if (!secDisplay) return;

    if (!cedula) {
        secDisplay.value = '';
        return;
    }

    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === normalizarCedula(cedula));
    if (est) {
        secDisplay.value = est.anio_asignado ? `${est.anio_asignado}° Año • Sección "${est.seccion || '-'}"` : 'Pendiente por asignar';
    } else {
        secDisplay.value = '';
    }
}

function saveGrade(event) {
    event.preventDefault();

    const cedula = document.getElementById('select-student-grade').value;
    const materia = document.getElementById('materia').value;
    const docInput = document.getElementById('docente-evaluacion');
    filtrarSoloLetrasInput(docInput);
    const docente = (docInput?.value || '').trim();
    const periodo = (document.getElementById('periodo-evaluacion')?.value || getPeriodoActivo()).trim();
    const notaValidada = validarRangoNota(document.getElementById('nota').value);

    if (!cedula) {
        mostrarToast("Selecciona un estudiante.", "warning");
        return;
    }

    if (!materia) {
        mostrarToast("Selecciona una materia del listado.", "warning");
        return;
    }

    if (!docente) {
        mostrarToast("Indica el nombre del docente de la evaluación.", "warning");
        return;
    }

    if (!periodo) {
        mostrarToast("Selecciona un período académico.", "warning");
        return;
    }

    if (notaValidada === null) {
        mostrarToast("La calificación debe ser un número entero entre 0 y 20.", "error");
        return;
    }

    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === normalizarCedula(cedula));
    const notas = getNotasLocal();
    const cedulaNorm = normalizarCedula(cedula);

    const yaExiste = notas.some(n =>
        normalizarCedula(n.cedula_estudiante) === cedulaNorm &&
        String(n.materia).toLowerCase() === materia.toLowerCase() &&
        String(n.periodo || '').toLowerCase() === periodo.toLowerCase()
    );

    if (yaExiste) {
        mostrarToast(`Ya existe una nota para "${materia}" en "${periodo}" para este estudiante.`, "error");
        return;
    }

    notas.push({
        id: Date.now(),
        cedula_estudiante: cedula,
        materia: materia,
        docente: docente,
        anio: est?.anio_asignado || null,
        seccion: est?.seccion || null,
        periodo: periodo,
        nota: notaValidada
    });

    saveNotasLocal(notas);

    registrarEventoBitacora(
        "Registro de evaluación",
        `Materia "${materia}" (${notaValidada}) • Docente: ${docente} • Sec.: ${est?.seccion || '-'} • Período: ${periodo} • Cédula: ${cedula}.`
    );
    mostrarToast("Evaluación registrada con éxito.", "success");
    document.getElementById('notes-form').reset();
    poblarSelectoresPeriodos();
    switchTab('dashboard');
}

// ==========================================
// 3. MATRÍCULA ACTIVA Y GESTIÓN DE NOTAS
// ==========================================

let anioSeleccionadoActual = null;
let seccionSeleccionadaActual = null;
let estudianteSeleccionadoNotas = null;

function actualizarContadoresMatricula() {
    const estudiantes = getEstudiantesLocal();

    for (let i = 1; i <= 5; i++) {
        const totalAno = estudiantes.filter(e => parseInt(e.anio_asignado, 10) === i).length;
        const badge = document.getElementById(`badge-year-${i}`);
        if (badge) {
            badge.textContent = `${totalAno} Estudiante${totalAno === 1 ? '' : 's'}`;
        }
    }
}

function seleccionarAnioMatricula(anio) {
    anioSeleccionadoActual = anio;
    document.getElementById('paso-anos-matricula').style.display = 'none';
    document.getElementById('paso-secciones-matricula').style.display = 'block';
    document.getElementById('paso-tabla-matricula').style.display = 'none';
    document.getElementById('paso-detalles-notas-estudiante').style.display = 'none';

    document.getElementById('titulo-anio-seleccionado').textContent = `Selecciona una Sección de ${anio}° Año`;
    renderizarTarjetasSeccionesMatricula(anio);
}

function volverASeleccionAnio() {
    anioSeleccionadoActual = null;
    document.getElementById('paso-anos-matricula').style.display = 'block';
    document.getElementById('paso-secciones-matricula').style.display = 'none';
    document.getElementById('paso-tabla-matricula').style.display = 'none';
    document.getElementById('paso-detalles-notas-estudiante').style.display = 'none';
    actualizarContadoresMatricula();
}

function seleccionarSeccionTabla(seccion) {
    seccionSeleccionadaActual = seccion;
    document.getElementById('paso-secciones-matricula').style.display = 'none';
    document.getElementById('paso-tabla-matricula').style.display = 'block';
    document.getElementById('paso-detalles-notas-estudiante').style.display = 'none';

    const buscarInput = document.getElementById('buscar-estudiante-seccion');
    if (buscarInput) buscarInput.value = '';
    const ordenSelect = document.getElementById('ordenar-estudiante-seccion');
    if (ordenSelect) ordenSelect.value = 'NOMBRE_ASC';

    document.getElementById('titulo-seccion-seleccionada').textContent =
        `Estudiantes de ${anioSeleccionadoActual}° Año - Sección "${seccion}"`;

    renderizarTablaEstudiantesSeccion();
}

function volverASeleccionSeccion() {
    seccionSeleccionadaActual = null;
    document.getElementById('paso-secciones-matricula').style.display = 'block';
    document.getElementById('paso-tabla-matricula').style.display = 'none';
    document.getElementById('paso-detalles-notas-estudiante').style.display = 'none';
    renderizarTarjetasSeccionesMatricula(anioSeleccionadoActual);
}

function obtenerAlumnosSeccionActual() {
    const estudiantes = getEstudiantesLocal();
    const notas = getNotasLocal();
    const termino = (document.getElementById('buscar-estudiante-seccion')?.value || '').trim().toLowerCase();
    const criterioOrden = document.getElementById('ordenar-estudiante-seccion')?.value || 'NOMBRE_ASC';

    const filtrados = estudiantes.filter(e =>
        parseInt(e.anio_asignado, 10) === parseInt(anioSeleccionadoActual, 10) &&
        (e.seccion || '').toUpperCase() === seccionSeleccionadaActual.toUpperCase() &&
        (!termino ||
            String(e.nombres || '').toLowerCase().includes(termino) ||
            String(e.cedula || '').toLowerCase().includes(termino))
    );

    const getPromNumerico = (est) => {
        const notasEst = notas.filter(n => normalizarCedula(n.cedula_estudiante) === normalizarCedula(est.cedula));
        const prom = calcularPromedioNotas(notasEst);
        return prom !== null ? parseFloat(prom) : -1;
    };

    return filtrados.sort((a, b) => {
        if (criterioOrden === 'CEDULA_ASC') {
            return String(a.cedula || '').localeCompare(String(b.cedula || ''), 'es');
        }
        if (criterioOrden === 'PROMEDIO_DESC') {
            return getPromNumerico(b) - getPromNumerico(a);
        }
        return String(a.nombres || '').localeCompare(String(b.nombres || ''), 'es');
    });
}

function renderizarTablaEstudiantesSeccion() {
    const tbody = document.getElementById('tabla-estudiantes-seccion-body');
    if (!tbody) return;

    const secciones = getSeccionesLocal();
    const alumnos = obtenerAlumnosSeccionActual();
    tbody.innerHTML = '';

    if (alumnos.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 1.5rem;">No hay estudiantes que coincidan con el criterio en esta sección.</td></tr>`;
        return;
    }

    alumnos.forEach(est => {
        const tr = document.createElement('tr');

        const tdCedula = document.createElement('td');
        const bCedula = document.createElement('b');
        bCedula.textContent = est.cedula;
        tdCedula.appendChild(bCedula);

        const tdNombre = document.createElement('td');
        tdNombre.textContent = est.nombres;

        const tdSeccion = document.createElement('td');
        const selectSec = document.createElement('select');
        selectSec.style.cssText = 'padding: 4px 8px; border-radius: 6px; border: 1px solid #cbd5e1; cursor: pointer;';
        const opcionesSec = secciones.includes((est.seccion || '').toUpperCase())
            ? secciones
            : [...secciones, ...(est.seccion ? [String(est.seccion).toUpperCase()] : [])];
        opcionesSec.forEach(sec => {
            const opt = document.createElement('option');
            opt.value = sec;
            opt.textContent = `Sección ${sec}`;
            if ((est.seccion || '').toUpperCase() === sec) opt.selected = true;
            selectSec.appendChild(opt);
        });
        selectSec.addEventListener('change', () => cambiarSeccionEstudiante(est.cedula, selectSec.value));
        tdSeccion.appendChild(selectSec);

        const tdNotas = document.createElement('td');
        const btnNotas = document.createElement('button');
        btnNotas.type = 'button';
        btnNotas.style.cssText = 'background: #0284c7; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.85rem; display: flex; align-items: center; gap: 4px;';
        btnNotas.innerHTML = `<i class="bx bx-show"></i> Ver y Gestionar Notas`;
        btnNotas.addEventListener('click', () => verNotasEstudiante(est.cedula));
        tdNotas.appendChild(btnNotas);

        const tdAcciones = document.createElement('td');
        const accWrapper = document.createElement('div');
        accWrapper.style.cssText = 'display: flex; gap: 6px; flex-wrap: wrap;';

        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.style.cssText = 'background: #4f46e5; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.85rem; display: flex; align-items: center; gap: 4px;';
        btnEditar.innerHTML = `<i class="bx bx-edit"></i> Editar`;
        btnEditar.addEventListener('click', () => abrirModalEditarEstudiante(est.cedula));

        const btnQuitar = document.createElement('button');
        btnQuitar.type = 'button';
        btnQuitar.style.cssText = 'background: #f59e0b; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.85rem; display: flex; align-items: center; gap: 4px;';
        btnQuitar.innerHTML = `<i class="bx bx-user-x"></i> Quitar del Año`;
        btnQuitar.addEventListener('click', () => desvincularEstudianteDelAnio(est.cedula));

        accWrapper.appendChild(btnEditar);
        accWrapper.appendChild(btnQuitar);
        tdAcciones.appendChild(accWrapper);

        tr.appendChild(tdCedula);
        tr.appendChild(tdNombre);
        tr.appendChild(tdSeccion);
        tr.appendChild(tdNotas);
        tr.appendChild(tdAcciones);
        tbody.appendChild(tr);
    });
}

function exportarSeccionCSV() {
    const alumnos = obtenerAlumnosSeccionActual();
    if (alumnos.length === 0) {
        mostrarToast("No hay alumnos en esta vista para exportar.", "warning");
        return;
    }

    const notas = getNotasLocal();
    const encabezados = ['Cedula', 'Nombres', 'Ano', 'Seccion', 'Estatus', 'Edad', 'Promedio'];
    const filas = alumnos.map(est => {
        const notasAlumno = notas.filter(n => normalizarCedula(n.cedula_estudiante) === normalizarCedula(est.cedula));
        const prom = calcularPromedioNotas(notasAlumno) || 'N/A';
        return [
            `"${String(est.cedula || '').replace(/"/g, '""')}"`,
            `"${String(est.nombres || '').replace(/"/g, '""')}"`,
            est.anio_asignado || '',
            est.seccion || '',
            `"${String(est.estatus || 'Regular').replace(/"/g, '""')}"`,
            est.edad || '',
            prom
        ].join(',');
    });

    const contenidoCSV = [encabezados.join(','), ...filas].join('\n');
    const blob = new Blob([contenidoCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `matricula_${anioSeleccionadoActual}anio_seccion_${seccionSeleccionadaActual}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);

    registrarEventoBitacora("Exportación CSV", `Se exportó el listado de ${anioSeleccionadoActual}° Año Sección "${seccionSeleccionadaActual}" (${alumnos.length} alumnos).`);
    mostrarToast("Listado CSV descargado.", "success");
}

function cambiarSeccionEstudiante(cedula, nuevaSeccion) {
    const cedulaNorm = normalizarCedula(cedula);
    let estudiantes = getEstudiantesLocal();
    let nombreEst = cedula;
    estudiantes = estudiantes.map(e => {
        if (normalizarCedula(e.cedula) === cedulaNorm) {
            nombreEst = e.nombres;
            return { ...e, seccion: nuevaSeccion };
        }
        return e;
    });

    saveEstudiantesLocal(estudiantes);
    registrarEventoBitacora("Cambio de sección", `${nombreEst} (${cedula}) movido a Sección "${nuevaSeccion}".`);
    mostrarToast(`Sección actualizada a "${nuevaSeccion}".`, "success");
    renderizarTablaEstudiantesSeccion();
}

function desvincularEstudianteDelAnio(cedula) {
    if (!confirm(`¿Deseas quitar a este estudiante del año actual? Volverá a la lista de 'Sin Asignar'.`)) {
        return;
    }

    const cedulaNorm = normalizarCedula(cedula);
    let estudiantes = getEstudiantesLocal();
    let nombreEst = cedula;
    estudiantes = estudiantes.map(e => {
        if (normalizarCedula(e.cedula) === cedulaNorm) {
            nombreEst = e.nombres;
            return { ...e, anio_asignado: null, seccion: null };
        }
        return e;
    });

    saveEstudiantesLocal(estudiantes);
    registrarEventoBitacora("Desvinculación de año", `${nombreEst} (${cedula}) volvió a 'Sin Asignar'.`);
    mostrarToast("Estudiante desvinculado del año.", "warning");
    renderizarTablaEstudiantesSeccion();
}

// ==========================================
// 4. VISTA DE EDICIÓN / BORRADO DE NOTAS
// ==========================================

function verNotasEstudiante(cedula) {
    const cedulaNorm = normalizarCedula(cedula);
    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === cedulaNorm);

    if (!est) return;

    estudianteSeleccionadoNotas = est;

    document.getElementById('paso-tabla-matricula').style.display = 'none';
    document.getElementById('paso-detalles-notas-estudiante').style.display = 'block';

    const secInfo = est.anio_asignado ? `${est.anio_asignado}° Año • Sección "${est.seccion || '-'}"` : 'Sin sección';
    document.getElementById('nombre-estudiante-notas').textContent = est.nombres;
    document.getElementById('cedula-estudiante-notas').textContent = `Cédula: ${est.cedula} • ${secInfo}`;
    poblarSelectoresPeriodos();

    renderizarTablaNotasEstudiante();
}

function volverATablaSeccion() {
    estudianteSeleccionadoNotas = null;
    document.getElementById('paso-detalles-notas-estudiante').style.display = 'none';
    document.getElementById('paso-tabla-matricula').style.display = 'block';
}

function renderizarTablaNotasEstudiante() {
    if (!estudianteSeleccionadoNotas) return;

    const notaMinima = getConfigDireccion().nota_minima;
    const periodos = getPeriodosLocal();
    const tbody = document.getElementById('tabla-gestion-notas-body');
    const cedulaNorm = normalizarCedula(estudianteSeleccionadoNotas.cedula);
    const notas = getNotasLocal().filter(n => normalizarCedula(n.cedula_estudiante) === cedulaNorm);

    const progresoBadge = document.getElementById('progreso-materias-estudiante');
    if (progresoBadge) {
        progresoBadge.textContent = `${notas.length} / ${MATERIAS_EDUCATIVAS.length} materias cargadas`;
    }

    tbody.innerHTML = '';

    if (notas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #94a3b8; padding: 1.5rem;">El estudiante no posee calificaciones registradas.</td></tr>`;
        return;
    }

    notas.forEach(n => {
        const notaNum = parseInt(n.nota, 10);
        const aprobado = notaNum >= notaMinima;
        const estadoSpan = aprobado
            ? `<span style="color: #16a34a; font-weight: bold; background: #dcfce7; padding: 4px 8px; border-radius: 4px;">Aprobado</span>`
            : `<span style="color: #dc2626; font-weight: bold; background: #fee2e2; padding: 4px 8px; border-radius: 4px;">Reprobado</span>`;

        const opcionesMaterias = MATERIAS_EDUCATIVAS.map(m =>
            `<option value="${m}" ${m === n.materia ? 'selected' : ''}>${m}</option>`
        ).join('');

        const periodoActual = n.periodo || getPeriodoActivo();
        const listaPeriodos = periodos.some(p => p.nombre === periodoActual)
            ? periodos
            : [...periodos, { id: 'CUSTOM', nombre: periodoActual }];

        const opcionesPeriodos = listaPeriodos.map(p =>
            `<option value="${p.nombre}" ${p.nombre === periodoActual ? 'selected' : ''}>${p.nombre}</option>`
        ).join('');

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <select id="materia-input-${n.id}" style="padding: 6px 8px; border-radius: 4px; border: 1px solid #cbd5e1; width: 100%;">
                    ${opcionesMaterias}
                </select>
            </td>
            <td>
                <input type="text" id="docente-input-${n.id}" value="${String(n.docente || '').replace(/"/g, '&quot;')}" oninput="filtrarSoloLetrasInput(this)" style="padding: 6px 8px; border-radius: 4px; border: 1px solid #cbd5e1; width: 130px;">
            </td>
            <td>
                <select id="periodo-input-${n.id}" style="padding: 6px 8px; border-radius: 4px; border: 1px solid #cbd5e1; width: 145px;">
                    ${opcionesPeriodos}
                </select>
            </td>
            <td>
                <input type="number" id="nota-input-${n.id}" value="${notaNum}" min="0" max="20" step="1" style="padding: 6px 8px; border-radius: 4px; border: 1px solid #cbd5e1; width: 75px;">
            </td>
            <td>${estadoSpan}</td>
            <td>
                <div style="display: flex; gap: 6px;">
                    <button type="button" onclick="modificarNota(${n.id})" style="background: #16a34a; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; display: flex; align-items: center; gap: 4px;">
                        <i class="bx bx-save"></i> Guardar
                    </button>
                    <button type="button" onclick="eliminarNota(${n.id})" style="background: #dc2626; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; display: flex; align-items: center; gap: 4px;">
                        <i class="bx bx-trash"></i> Borrar
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    const promedio = calcularPromedioNotas(notas);
    if (promedio !== null) {
        const promNum = parseFloat(promedio);
        const promEstado = promNum >= notaMinima
            ? `<span style="color: #16a34a; font-weight: bold; background: #dcfce7; padding: 4px 8px; border-radius: 4px;">Aprobado</span>`
            : `<span style="color: #dc2626; font-weight: bold; background: #fee2e2; padding: 4px 8px; border-radius: 4px;">Reprobado</span>`;

        const trProm = document.createElement('tr');
        trProm.innerHTML = `
            <td colspan="3"><strong>Promedio General</strong></td>
            <td><strong>${promNum.toFixed(1)}</strong></td>
            <td>${promEstado}</td>
            <td><span style="color: #64748b; font-size: 0.8rem;">${notas.length} ${notas.length === 1 ? 'materia' : 'materias'}</span></td>
        `;
        tbody.appendChild(trProm);
    }
}

function modificarNota(idNota) {
    const nuevaMateria = document.getElementById(`materia-input-${idNota}`).value;
    const docEl = document.getElementById(`docente-input-${idNota}`);
    filtrarSoloLetrasInput(docEl);
    const nuevoDocente = (docEl?.value || '').trim();
    const nuevoPeriodo = (document.getElementById(`periodo-input-${idNota}`)?.value || getPeriodoActivo()).trim();
    const notaValidada = validarRangoNota(document.getElementById(`nota-input-${idNota}`).value);

    if (!nuevaMateria || !nuevoDocente || !nuevoPeriodo || notaValidada === null) {
        mostrarToast("Completa materia, docente (solo letras), período y calificación entera entre 0 y 20.", "error");
        return;
    }

    let notas = getNotasLocal();
    const cedulaNorm = normalizarCedula(estudianteSeleccionadoNotas.cedula);

    const existeDuplicado = notas.some(n =>
        n.id !== idNota &&
        normalizarCedula(n.cedula_estudiante) === cedulaNorm &&
        String(n.materia).toLowerCase() === nuevaMateria.toLowerCase() &&
        String(n.periodo || '').toLowerCase() === nuevoPeriodo.toLowerCase()
    );

    if (existeDuplicado) {
        mostrarToast(`Ya existe "${nuevaMateria}" en "${nuevoPeriodo}" para este estudiante.`, "error");
        return;
    }

    notas = notas.map(n => {
        if (n.id === idNota) {
            return {
                ...n,
                materia: nuevaMateria,
                docente: nuevoDocente,
                periodo: nuevoPeriodo,
                anio: estudianteSeleccionadoNotas.anio_asignado ?? n.anio ?? null,
                seccion: estudianteSeleccionadoNotas.seccion ?? n.seccion ?? null,
                nota: notaValidada
            };
        }
        return n;
    });

    saveNotasLocal(notas);
    registrarEventoBitacora("Edición de evaluación", `"${nuevaMateria}" (${notaValidada}) • Docente: ${nuevoDocente} • Período: ${nuevoPeriodo} • Cédula: ${estudianteSeleccionadoNotas.cedula}.`);
    mostrarToast("Evaluación actualizada con éxito.", "success");
    renderizarTablaNotasEstudiante();
}

function eliminarNota(idNota) {
    if (!confirm("¿Deseas eliminar esta nota permanentemente?")) {
        return;
    }

    let notas = getNotasLocal();
    const eliminada = notas.find(n => n.id === idNota);
    notas = notas.filter(n => n.id !== idNota);

    saveNotasLocal(notas);
    if (eliminada && estudianteSeleccionadoNotas) {
        registrarEventoBitacora("Eliminación de nota", `Se eliminó "${eliminada.materia}" (${parseInt(eliminada.nota, 10)}) de cédula ${estudianteSeleccionadoNotas.cedula}.`);
    }
    mostrarToast("Calificación eliminada.", "warning");
    renderizarTablaNotasEstudiante();
}

function guardarNuevaNotaDirecta(event) {
    event.preventDefault();

    if (!estudianteSeleccionadoNotas) return;

    const materiaSelect = document.getElementById('nueva-materia-input');
    const docenteInput = document.getElementById('nueva-docente-input');
    filtrarSoloLetrasInput(docenteInput);
    const periodoSelect = document.getElementById('nueva-periodo-input');
    const notaInput = document.getElementById('nueva-nota-input');

    const materia = materiaSelect.value;
    const docente = (docenteInput?.value || '').trim();
    const periodo = (periodoSelect?.value || getPeriodoActivo()).trim();
    const notaValidada = validarRangoNota(notaInput.value);

    if (!materia) {
        mostrarToast("Selecciona una materia del listado.", "warning");
        return;
    }

    if (!docente) {
        mostrarToast("Indica el nombre del docente.", "warning");
        return;
    }

    if (notaValidada === null) {
        mostrarToast("La calificación debe ser un número entero entre 0 y 20.", "error");
        return;
    }

    const notas = getNotasLocal();
    const cedulaNorm = normalizarCedula(estudianteSeleccionadoNotas.cedula);

    const existeNota = notas.some(n =>
        normalizarCedula(n.cedula_estudiante) === cedulaNorm &&
        String(n.materia).toLowerCase() === materia.toLowerCase() &&
        String(n.periodo || '').toLowerCase() === periodo.toLowerCase()
    );

    if (existeNota) {
        mostrarToast(`Ya existe "${materia}" en "${periodo}" para este estudiante.`, "error");
        return;
    }

    notas.push({
        id: Date.now(),
        cedula_estudiante: estudianteSeleccionadoNotas.cedula,
        materia: materia,
        docente: docente,
        anio: estudianteSeleccionadoNotas.anio_asignado || null,
        seccion: estudianteSeleccionadoNotas.seccion || null,
        periodo: periodo,
        nota: notaValidada
    });

    saveNotasLocal(notas);
    registrarEventoBitacora(
        "Registro directo de evaluación",
        `"${materia}" (${notaValidada}) • Docente: ${docente} • Período: ${periodo} • ${estudianteSeleccionadoNotas.nombres} (${estudianteSeleccionadoNotas.cedula}).`
    );
    mostrarToast("Nueva evaluación agregada.", "success");

    materiaSelect.value = '';
    if (docenteInput) docenteInput.value = '';
    notaInput.value = '';

    renderizarTablaNotasEstudiante();
}

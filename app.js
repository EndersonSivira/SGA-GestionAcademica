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
if (!localStorage.getItem('db_config_direccion')) {
    localStorage.setItem('db_config_direccion', JSON.stringify({
        institucion: 'SGA Institucional',
        anio_escolar: '2026-2027',
        nota_minima: 12.0
    }));
}

// Hash SHA-256 de "123" para no exponer la contraseña en texto plano en el código
const ADMIN_USERNAME_EXPECTED = 'admin';
const ADMIN_PASSWORD_SHA256 = 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3';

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

function getConfigDireccion() {
    try {
        const parsed = JSON.parse(localStorage.getItem('db_config_direccion'));
        const notaMin = parseFloat(parsed?.nota_minima);
        return {
            institucion: String(parsed?.institucion || 'SGA Institucional').trim() || 'SGA Institucional',
            anio_escolar: String(parsed?.anio_escolar || '2026-2027').trim() || '2026-2027',
            nota_minima: !Number.isNaN(notaMin) && notaMin >= 0 && notaMin <= 20 ? notaMin : 12.0
        };
    } catch (_) {
        return {
            institucion: 'SGA Institucional',
            anio_escolar: '2026-2027',
            nota_minima: 12.0
        };
    }
}

function saveConfigDireccion(cfg) {
    localStorage.setItem('db_config_direccion', JSON.stringify(cfg));
}

function aplicarConfigDireccionEnUI() {
    const cfg = getConfigDireccion();
    const subtitulo = document.getElementById('header-institution-subtitle');
    if (subtitulo) {
        subtitulo.textContent = `${cfg.institucion} • Año Escolar ${cfg.anio_escolar} • Mínima: ${cfg.nota_minima.toFixed(1)}`;
    }

    const inputInst = document.getElementById('dir-nombre-institucion');
    const inputAnio = document.getElementById('dir-anio-escolar');
    const inputMin = document.getElementById('dir-nota-minima');
    if (inputInst) inputInst.value = cfg.institucion;
    if (inputAnio) inputAnio.value = cfg.anio_escolar;
    if (inputMin) inputMin.value = cfg.nota_minima;
}

function guardarConfigDireccion(event) {
    event.preventDefault();

    const institucion = (document.getElementById('dir-nombre-institucion')?.value || '').trim();
    const anioEscolar = (document.getElementById('dir-anio-escolar')?.value || '').trim();
    const notaMinima = validarRangoNota(document.getElementById('dir-nota-minima')?.value);

    if (!institucion || !anioEscolar || notaMinima === null) {
        mostrarToast("Ingresa datos válidos para la institución, año escolar y nota mínima.", "error");
        return;
    }

    const nuevaCfg = {
        institucion,
        anio_escolar: anioEscolar,
        nota_minima: notaMinima
    };

    saveConfigDireccion(nuevaCfg);
    aplicarConfigDireccionEnUI();
    actualizarDashboardMetrics();
    registrarEventoBitacora("Configuración de dirección", `Actualizado a "${institucion}" (${anioEscolar}), nota mínima ${notaMinima.toFixed(1)}.`);
    mostrarToast("Parámetros de dirección guardados.", "success");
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

function registrarEventoBitacora(accion, detalles) {
    const bitacora = getBitacoraLocal();
    const ahora = new Date();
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
        fecha_hora: fechaHora,
        accion: accion,
        detalles: detalles
    });

    saveBitacoraLocal(bitacora);
    renderizarBitacora();
}

function renderizarBitacora() {
    const tbody = document.getElementById('tabla-bitacora-body');
    if (!tbody) return;

    const bitacora = getBitacoraLocal();
    tbody.innerHTML = '';

    if (bitacora.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #94a3b8; padding: 1.5rem;">No hay eventos registrados en la bitácora.</td></tr>`;
        return;
    }

    bitacora.forEach(item => {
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
    if (!confirm("¿Deseas limpiar todo el historial de la bitácora?")) {
        return;
    }
    saveBitacoraLocal([]);
    renderizarBitacora();
    mostrarToast("Bitácora limpiada.", "warning");
}

function calcularEdadDesdeFecha(valorFecha) {
    if (!valorFecha) return '';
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

    edadInput.value = calcularEdadDesdeFecha(fechaInput.value);
}

function calcularEdadEdicionAutomatica() {
    const fechaInput = document.getElementById('edit-est-fnac');
    const edadInput = document.getElementById('edit-est-edad');
    if (!fechaInput || !edadInput) return;

    edadInput.value = calcularEdadDesdeFecha(fechaInput.value);
}

function abrirModalEditarEstudiante(cedula) {
    const cedulaNorm = normalizarCedula(cedula);
    const estudiantes = getEstudiantesLocal();
    const est = estudiantes.find(e => normalizarCedula(e.cedula) === cedulaNorm);
    const modal = document.getElementById('edit-student-modal');
    if (!est || !modal) return;

    document.getElementById('edit-est-cedula-original').value = est.cedula;
    document.getElementById('edit-est-subtitulo').textContent = `Cédula: ${est.cedula}`;
    document.getElementById('edit-est-nombres').value = est.nombres || '';
    document.getElementById('edit-est-genero').value = est.genero || '';
    document.getElementById('edit-est-fnac').value = est.fecha_nacimiento || '';
    document.getElementById('edit-est-edad').value = est.edad || calcularEdadDesdeFecha(est.fecha_nacimiento) || '';
    document.getElementById('edit-est-correo').value = est.correo || '';
    document.getElementById('edit-est-telefono').value = est.telefono || '';
    document.getElementById('edit-est-rep').value = est.representante || '';
    document.getElementById('edit-est-telrep').value = est.telefono_representante || '';
    document.getElementById('edit-est-direccion').value = est.direccion || '';

    modal.style.display = 'flex';
}

function cerrarModalEditarEstudiante() {
    const modal = document.getElementById('edit-student-modal');
    if (modal) modal.style.display = 'none';
}

function guardarEdicionEstudiante(event) {
    event.preventDefault();

    calcularEdadEdicionAutomatica();

    const cedulaOriginal = document.getElementById('edit-est-cedula-original').value;
    const cedulaNorm = normalizarCedula(cedulaOriginal);
    const nombres = document.getElementById('edit-est-nombres').value.trim();
    const genero = document.getElementById('edit-est-genero').value;
    const fechaNacimiento = document.getElementById('edit-est-fnac').value;
    const edad = parseInt(document.getElementById('edit-est-edad').value, 10);
    const correo = document.getElementById('edit-est-correo').value.trim();
    const telefono = document.getElementById('edit-est-telefono').value.trim() || null;
    const representante = document.getElementById('edit-est-rep').value.trim();
    const telefonoRep = document.getElementById('edit-est-telrep').value.trim();
    const direccion = document.getElementById('edit-est-direccion').value.trim();

    if (!nombres || !genero || !fechaNacimiento || Number.isNaN(edad) || edad < 0 || !correo || !representante || !telefonoRep || !direccion) {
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
                correo,
                telefono,
                representante,
                telefono_representante: telefonoRep,
                direccion
            };
        }
        return est;
    });

    saveEstudiantesLocal(estudiantes);
    registrarEventoBitacora("Edición de estudiante", `Datos actualizados para ${nombres} (Cédula: ${cedulaOriginal}).`);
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

function validarRangoNota(nota) {
    const valor = parseFloat(nota);
    if (Number.isNaN(valor) || valor < 0 || valor > 20) {
        return null;
    }
    return Math.round(valor * 10) / 10;
}

function calcularPromedioNotas(notasLista) {
    if (!Array.isArray(notasLista) || notasLista.length === 0) {
        return null;
    }
    const suma = notasLista.reduce((acc, item) => acc + (parseFloat(item.nota) || 0), 0);
    return (suma / notasLista.length).toFixed(1);
}

window.baseDeDatosEstudiantes = [];
let ultimaConsultaCedulaNorm = null;
let ultimaConsultaCedulaRaw = '';

document.addEventListener('DOMContentLoaded', () => {
    aplicarConfigDireccionEnUI();
    mostrarSelectorDeRol();
    cargarDatosDesdeServidor();
    renderizarBitacora();
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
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
    const resEdad = document.getElementById('res-student-edad');
    const resGenero = document.getElementById('res-student-genero');
    const resFnac = document.getElementById('res-student-fnac');
    const resCorreo = document.getElementById('res-student-correo');
    const resTelefono = document.getElementById('res-student-telefono');
    const resSeccion = document.getElementById('res-student-seccion');
    const resRep = document.getElementById('res-student-rep');
    const resTelRep = document.getElementById('res-student-telrep');
    const resDir = document.getElementById('res-student-dir');
    const tbody = document.getElementById('res-student-grades-body');
    const filtroSelect = document.getElementById('student-grade-filter');

    if (!resultsContainer || !tbody) return;

    resultsContainer.style.display = 'block';
    if (resCedula) resCedula.innerText = cedulaRaw;

    const estudiantes = getEstudiantesLocal();
    const estudiante = estudiantes.find(est => normalizarCedula(est.cedula) === cedulaNorm);

    if (estudiante) {
        if (resName) resName.innerText = estudiante.nombres;
        if (resEdad) resEdad.innerText = estudiante.edad ? `${estudiante.edad} años` : '--';
        if (resGenero) resGenero.innerText = estudiante.genero || '--';
        if (resFnac) resFnac.innerText = estudiante.fecha_nacimiento || '--';
        if (resCorreo) resCorreo.innerText = estudiante.correo || '--';
        if (resTelefono) resTelefono.innerText = estudiante.telefono || 'No registrado';
        if (resSeccion) {
            resSeccion.innerText = estudiante.anio_asignado
                ? `${estudiante.anio_asignado}° Año - Sección "${estudiante.seccion || '--'}"`
                : 'Pendiente por asignar';
        }
        if (resRep) resRep.innerText = estudiante.representante || '--';
        if (resTelRep) resTelRep.innerText = estudiante.telefono_representante || '--';
        if (resDir) resDir.innerText = estudiante.direccion || '--';
    } else {
        if (resName) resName.innerText = "Estudiante no registrado";
        if (resEdad) resEdad.innerText = '--';
        if (resGenero) resGenero.innerText = '--';
        if (resFnac) resFnac.innerText = '--';
        if (resCorreo) resCorreo.innerText = '--';
        if (resTelefono) resTelefono.innerText = '--';
        if (resSeccion) resSeccion.innerText = '--';
        if (resRep) resRep.innerText = '--';
        if (resTelRep) resTelRep.innerText = '--';
        if (resDir) resDir.innerText = '--';
    }

    const todasNotas = getNotasLocal().filter(n => normalizarCedula(n.cedula_estudiante) === cedulaNorm);
    const filtroActual = filtroSelect ? filtroSelect.value : 'ALL';

    const notasFiltradas = todasNotas.filter(n => {
        const notaNum = parseFloat(n.nota);
        if (filtroActual === 'APROBADO') return notaNum >= notaMinima;
        if (filtroActual === 'REPROBADO') return notaNum < notaMinima;
        return true;
    });

    tbody.innerHTML = '';

    if (todasNotas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #dc2626; padding: 1rem;">No se encontraron evaluaciones registradas para la cédula ${cedulaRaw}.</td></tr>`;
        return;
    }

    if (notasFiltradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #64748b; padding: 1rem;">No hay calificaciones que coincidan con el filtro seleccionado.</td></tr>`;
        return;
    }

    notasFiltradas.forEach(n => {
        const tr = document.createElement('tr');
        const notaNum = parseFloat(n.nota);
        const aprobado = notaNum >= notaMinima;
        const estadoSpan = aprobado
            ? `<span style="color: #16a34a; font-weight: bold; background: #dcfce7; padding: 4px 8px; border-radius: 4px;">Aprobado</span>`
            : `<span style="color: #dc2626; font-weight: bold; background: #fee2e2; padding: 4px 8px; border-radius: 4px;">Reprobado</span>`;

        tr.innerHTML = `
            <td>${n.materia}</td>
            <td><strong>${notaNum.toFixed(1)}</strong></td>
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
            <td><strong>Promedio General (${todasNotas.length} ${todasNotas.length === 1 ? 'materia' : 'materias'})</strong></td>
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
    mostrarToast("Expediente consultado.", "info");
}

function imprimirBoletaActual() {
    if (!ultimaConsultaCedulaNorm) {
        mostrarToast("Primero consulta un expediente para imprimir.", "warning");
        return;
    }
    window.print();
}

// ==========================================
// 2. OPERACIONES Y CÁLCULOS DEL DASHBOARD
// ==========================================

function cargarDatosDesdeServidor(tabActual = 'dashboard') {
    const estudiantes = getEstudiantesLocal();
    window.baseDeDatosEstudiantes = estudiantes;

    aplicarConfigDireccionEnUI();
    actualizarDashboardMetrics();
    poblarSelectores();
    poblarDesplegableMaterias('materia');
    poblarDesplegableMaterias('nueva-materia-input');

    if (tabActual === 'matricula') {
        volverASeleccionAnio();
    } else if (tabActual === 'direccion') {
        renderizarSeccionDireccion();
    } else if (tabActual === 'bitacora') {
        renderizarBitacora();
    }
}

function actualizarDashboardMetrics() {
    const cfg = getConfigDireccion();
    const notaMinima = cfg.nota_minima;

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

    let promedioGeneral = '0.0';
    let tasaAprobacion = '0.0%';
    if (notas.length > 0) {
        const sumaNotas = notas.reduce((acc, n) => acc + (parseFloat(n.nota) || 0), 0);
        promedioGeneral = (sumaNotas / notas.length).toFixed(1);
        const aprobadas = notas.filter(n => parseFloat(n.nota) >= notaMinima).length;
        tasaAprobacion = `${((aprobadas / notas.length) * 100).toFixed(1)}%`;
    }

    let sinNotas = 0;
    let conReprobadas = 0;
    estudiantes.forEach(est => {
        const cedNorm = normalizarCedula(est.cedula);
        const notasEst = notas.filter(n => normalizarCedula(n.cedula_estudiante) === cedNorm);
        if (notasEst.length === 0) {
            sinNotas++;
        } else if (notasEst.some(n => parseFloat(n.nota) < notaMinima)) {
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
        ['A', 'B', 'C'].forEach(sec => {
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

    select.innerHTML = '<option value="">-- Seleccionar Materia --</option>';
    MATERIAS_EDUCATIVAS.forEach(mat => {
        const option = document.createElement('option');
        option.value = mat;
        option.textContent = mat;
        select.appendChild(option);
    });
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
    }
}

function saveStudent(event) {
    event.preventDefault();

    calcularEdadAutomatica();

    const cedula = document.getElementById('cedula').value.trim();
    const cedulaNorm = normalizarCedula(cedula);
    const nombres = document.getElementById('nombres').value.trim();
    const fechaNacimiento = document.getElementById('fecha-nacimiento').value;
    const edad = parseInt(document.getElementById('edad').value, 10);
    const genero = document.getElementById('genero').value;
    const correo = document.getElementById('correo').value.trim();
    const telefono = document.getElementById('telefono').value.trim() || null;
    const representante = document.getElementById('representante').value.trim();
    const telefonoRep = document.getElementById('telefono-rep').value.trim();
    const direccion = document.getElementById('direccion').value.trim();

    if (!cedulaNorm || !nombres || !fechaNacimiento || Number.isNaN(edad) || edad < 0 || !genero || !correo || !representante || !telefonoRep || !direccion) {
        mostrarToast("Completa todos los campos obligatorios con datos válidos.", "error");
        return;
    }

    const estudiantes = getEstudiantesLocal();

    if (estudiantes.some(est => normalizarCedula(est.cedula) === cedulaNorm)) {
        mostrarToast("La cédula ingresada ya se encuentra registrada.", "error");
        return;
    }

    const nuevoEstudiante = {
        id: Date.now(),
        cedula: cedula,
        nombres: nombres,
        fecha_nacimiento: fechaNacimiento,
        edad: edad,
        genero: genero,
        correo: correo,
        telefono: telefono,
        representante: representante,
        telefono_representante: telefonoRep,
        direccion: direccion,
        anio_asignado: null,
        seccion: null
    };

    estudiantes.push(nuevoEstudiante);
    saveEstudiantesLocal(estudiantes);

    registrarEventoBitacora("Registro de estudiante", `Se registró a ${nombres} (Cédula: ${cedula}, ${edad} años).`);
    mostrarToast("Estudiante guardado exitosamente de forma local.", "success");
    document.getElementById('student-form').reset();
    switchTab('dashboard');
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

        item.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px;">
                <input type="checkbox" class="student-checkbox" value="${est.cedula}" style="width: 18px; height: 18px; cursor: pointer;">
                <span style="font-weight: 600; color: #334155;">${est.nombres}</span>
            </div>
            <span style="color: #64748b; font-size: 0.85rem; background: #f1f5f9; padding: 2px 8px; border-radius: 4px;">${est.cedula}</span>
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

    const checkboxes = document.querySelectorAll('.student-checkbox:checked');
    const cedulasSeleccionadas = Array.from(checkboxes).map(cb => normalizarCedula(cb.value));

    if (!year || !seccion) {
        mostrarToast("Selecciona un año académico y una sección (A, B o C).", "warning");
        return;
    }

    if (cedulasSeleccionadas.length === 0) {
        mostrarToast("Selecciona al menos un estudiante de la lista.", "warning");
        return;
    }

    let estudiantes = getEstudiantesLocal();

    estudiantes = estudiantes.map(est => {
        if (cedulasSeleccionadas.includes(normalizarCedula(est.cedula))) {
            return { ...est, anio_asignado: parseInt(year, 10), seccion: seccion.toUpperCase() };
        }
        return est;
    });

    saveEstudiantesLocal(estudiantes);

    registrarEventoBitacora("Asignación masiva", `${cedulasSeleccionadas.length} estudiante(s) asignados a ${year}° Año '${seccion.toUpperCase()}'.`);
    mostrarToast(`${cedulasSeleccionadas.length} estudiantes asignados a ${year}° Año '${seccion}'.`, "success");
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

function filtrarEstudiantesPorAnio() {
    const anioSeleccionado = document.getElementById('select-year-grade').value;
    const selectEstudiante = document.getElementById('select-student-grade');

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
        option.text = `${est.nombres} (${est.cedula})`;
        selectEstudiante.appendChild(option);
    });
}

function saveGrade(event) {
    event.preventDefault();

    const cedula = document.getElementById('select-student-grade').value;
    const materia = document.getElementById('materia').value;
    const notaValidada = validarRangoNota(document.getElementById('nota').value);

    if (!cedula) {
        mostrarToast("Selecciona un estudiante.", "warning");
        return;
    }

    if (!materia) {
        mostrarToast("Selecciona una materia del listado.", "warning");
        return;
    }

    if (notaValidada === null) {
        mostrarToast("La calificación debe ser un número entre 0 y 20.", "error");
        return;
    }

    const notas = getNotasLocal();
    const cedulaNorm = normalizarCedula(cedula);

    const yaExiste = notas.some(n =>
        normalizarCedula(n.cedula_estudiante) === cedulaNorm &&
        String(n.materia).toLowerCase() === materia.toLowerCase()
    );

    if (yaExiste) {
        mostrarToast(`Ya existe una nota registrada para "${materia}" en este estudiante.`, "error");
        return;
    }

    notas.push({
        id: Date.now(),
        cedula_estudiante: cedula,
        materia: materia,
        nota: notaValidada
    });

    saveNotasLocal(notas);

    registrarEventoBitacora("Registro de nota", `Materia "${materia}" con calificación ${notaValidada.toFixed(1)} asignada a cédula ${cedula}.`);
    mostrarToast("Calificación registrada con éxito.", "success");
    document.getElementById('notes-form').reset();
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
    actualizarContadoresSecciones(anio);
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
    actualizarContadoresSecciones(anioSeleccionadoActual);
}

function actualizarContadoresSecciones(anio) {
    const estudiantes = getEstudiantesLocal();
    const estudiantesDelAnio = estudiantes.filter(e => parseInt(e.anio_asignado, 10) === parseInt(anio, 10));

    ['A', 'B', 'C'].forEach(sec => {
        const total = estudiantesDelAnio.filter(e => (e.seccion || '').toUpperCase() === sec).length;
        const badge = document.getElementById(`badge-seccion-${sec}`);
        if (badge) badge.textContent = `${total} Alumno${total === 1 ? '' : 's'}`;
    });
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
        ['A', 'B', 'C'].forEach(sec => {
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
    const encabezados = ['Cedula', 'Nombres', 'Ano', 'Seccion', 'Edad', 'Promedio'];
    const filas = alumnos.map(est => {
        const notasAlumno = notas.filter(n => normalizarCedula(n.cedula_estudiante) === normalizarCedula(est.cedula));
        const prom = calcularPromedioNotas(notasAlumno) || 'N/A';
        return [
            `"${String(est.cedula || '').replace(/"/g, '""')}"`,
            `"${String(est.nombres || '').replace(/"/g, '""')}"`,
            est.anio_asignado || '',
            est.seccion || '',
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

    document.getElementById('nombre-estudiante-notas').textContent = est.nombres;
    document.getElementById('cedula-estudiante-notas').textContent = `Cédula: ${est.cedula}`;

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
    const tbody = document.getElementById('tabla-gestion-notas-body');
    const cedulaNorm = normalizarCedula(estudianteSeleccionadoNotas.cedula);
    const notas = getNotasLocal().filter(n => normalizarCedula(n.cedula_estudiante) === cedulaNorm);

    const progresoBadge = document.getElementById('progreso-materias-estudiante');
    if (progresoBadge) {
        progresoBadge.textContent = `${notas.length} / ${MATERIAS_EDUCATIVAS.length} materias cargadas`;
    }

    tbody.innerHTML = '';

    if (notas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #94a3b8; padding: 1.5rem;">El estudiante no posee calificaciones registradas.</td></tr>`;
        return;
    }

    notas.forEach(n => {
        const notaNum = parseFloat(n.nota);
        const aprobado = notaNum >= notaMinima;
        const estadoSpan = aprobado
            ? `<span style="color: #16a34a; font-weight: bold; background: #dcfce7; padding: 4px 8px; border-radius: 4px;">Aprobado</span>`
            : `<span style="color: #dc2626; font-weight: bold; background: #fee2e2; padding: 4px 8px; border-radius: 4px;">Reprobado</span>`;

        let opcionesMaterias = MATERIAS_EDUCATIVAS.map(m =>
            `<option value="${m}" ${m === n.materia ? 'selected' : ''}>${m}</option>`
        ).join('');

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <select id="materia-input-${n.id}" style="padding: 6px 8px; border-radius: 4px; border: 1px solid #cbd5e1; width: 95%;">
                    ${opcionesMaterias}
                </select>
            </td>
            <td>
                <input type="number" id="nota-input-${n.id}" value="${notaNum}" min="0" max="20" step="0.1" style="padding: 6px 8px; border-radius: 4px; border: 1px solid #cbd5e1; width: 80px;">
            </td>
            <td>${estadoSpan}</td>
            <td>
                <div style="display: flex; gap: 8px;">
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
            <td><strong>Promedio General</strong></td>
            <td><strong>${promNum.toFixed(1)}</strong></td>
            <td>${promEstado}</td>
            <td><span style="color: #64748b; font-size: 0.8rem;">${notas.length} ${notas.length === 1 ? 'materia' : 'materias'}</span></td>
        `;
        tbody.appendChild(trProm);
    }
}

function modificarNota(idNota) {
    const nuevaMateria = document.getElementById(`materia-input-${idNota}`).value;
    const notaValidada = validarRangoNota(document.getElementById(`nota-input-${idNota}`).value);

    if (!nuevaMateria || notaValidada === null) {
        mostrarToast("Introduce una materia y una calificación válida entre 0 y 20.", "error");
        return;
    }

    let notas = getNotasLocal();
    const cedulaNorm = normalizarCedula(estudianteSeleccionadoNotas.cedula);

    const existeDuplicado = notas.some(n =>
        n.id !== idNota &&
        normalizarCedula(n.cedula_estudiante) === cedulaNorm &&
        String(n.materia).toLowerCase() === nuevaMateria.toLowerCase()
    );

    if (existeDuplicado) {
        mostrarToast(`Ya existe registrada la materia "${nuevaMateria}" para este estudiante.`, "error");
        return;
    }

    notas = notas.map(n => {
        if (n.id === idNota) {
            return { ...n, materia: nuevaMateria, nota: notaValidada };
        }
        return n;
    });

    saveNotasLocal(notas);
    registrarEventoBitacora("Edición de nota", `Nota actualizada a ${notaValidada.toFixed(1)} en "${nuevaMateria}" para cédula ${estudianteSeleccionadoNotas.cedula}.`);
    mostrarToast("Nota actualizada con éxito.", "success");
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
        registrarEventoBitacora("Eliminación de nota", `Se eliminó "${eliminada.materia}" (${parseFloat(eliminada.nota).toFixed(1)}) de cédula ${estudianteSeleccionadoNotas.cedula}.`);
    }
    mostrarToast("Calificación eliminada.", "warning");
    renderizarTablaNotasEstudiante();
}

function guardarNuevaNotaDirecta(event) {
    event.preventDefault();

    if (!estudianteSeleccionadoNotas) return;

    const materiaSelect = document.getElementById('nueva-materia-input');
    const notaInput = document.getElementById('nueva-nota-input');

    const materia = materiaSelect.value;
    const notaValidada = validarRangoNota(notaInput.value);

    if (!materia) {
        mostrarToast("Selecciona una materia del listado.", "warning");
        return;
    }

    if (notaValidada === null) {
        mostrarToast("La calificación debe ser un número entre 0 y 20.", "error");
        return;
    }

    const notas = getNotasLocal();
    const cedulaNorm = normalizarCedula(estudianteSeleccionadoNotas.cedula);

    const existeNota = notas.some(n =>
        normalizarCedula(n.cedula_estudiante) === cedulaNorm &&
        String(n.materia).toLowerCase() === materia.toLowerCase()
    );

    if (existeNota) {
        mostrarToast(`Ya existe una nota registrada para "${materia}".`, "error");
        return;
    }

    notas.push({
        id: Date.now(),
        cedula_estudiante: estudianteSeleccionadoNotas.cedula,
        materia: materia,
        nota: notaValidada
    });

    saveNotasLocal(notas);
    registrarEventoBitacora("Registro directo de nota", `Se agregó "${materia}" (${notaValidada.toFixed(1)}) a ${estudianteSeleccionadoNotas.nombres} (${estudianteSeleccionadoNotas.cedula}).`);
    mostrarToast("Nueva nota agregada.", "success");

    materiaSelect.value = '';
    notaInput.value = '';

    renderizarTablaNotasEstudiante();
}

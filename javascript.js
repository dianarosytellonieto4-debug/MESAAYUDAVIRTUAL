// ============================================
// NAVEGACIÓN Y MODALES
// ============================================
function mostrarVista(id) {
    document.querySelectorAll('.vista').forEach(v => v.classList.remove('activa'));
    document.getElementById(id).classList.add('activa');
}

function abrirModal(id) { document.getElementById(id).classList.add('activo'); }
function cerrarModal(id) { document.getElementById(id).classList.remove('activo'); }

// ============================================
// LOGIN
// ============================================
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
        email: document.getElementById('email').value,
        password: document.getElementById('password').value,
        rol: document.getElementById('rol').value
    };

    const res = await fetch('api.php?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const result = await res.json();

    if (result.success) {
        sessionStorage.setItem('usuario', JSON.stringify(result.usuario));
        cargarPanel(result.usuario);
    } else {
        alert('❌ ' + result.message);
    }
});

function cargarPanel(u) {
    if (u.rol === 'admin') {
        document.getElementById('nombreAdmin').textContent = u.nombre;
        mostrarVista('vista-admin');
        cargarAdmin();
    } else if (u.rol === 'tecnico') {
        document.getElementById('nombreTecnico').textContent = u.nombre;
        mostrarVista('vista-tecnico');
        cargarTecnico();
    } else {
        document.getElementById('nombreCliente').textContent = u.nombre;
        mostrarVista('vista-cliente');
        cargarServicios();
    }
}

function logout() {
    if (confirm('¿Cerrar sesión?')) {
        sessionStorage.removeItem('usuario');
        mostrarVista('vista-login');
    }
}

// ============================================
// REGISTRO DE USUARIO
// ============================================
document.getElementById('formRegistro').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
        nombre: document.getElementById('regNombre').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value,
        rol: 'cliente',
        telefono: document.getElementById('regTelefono').value
    };

    const res = await fetch('api.php?action=registrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const result = await res.json();

    if (result.success) {
        alert('✅ ' + result.message);
        cerrarModal('modalRegistro');
        document.getElementById('formRegistro').reset();
    } else {
        alert('❌ ' + result.message);
    }
});

// ============================================
// CLIENTE: Catálogo y Tickets
// ============================================
async function cargarServicios() {
    const res = await fetch('api.php?action=get_servicios');
    const servicios = await res.json();
    const grid = document.getElementById('serviciosGrid');
    grid.innerHTML = servicios.map(s => `
        <div class="servicio-card" onclick="abrirModalTicket(${s.id}, '${s.nombre}', ${s.precio})">
            <div class="icono">${s.icono}</div>
            <h3>${s.nombre}</h3>
            <p>${s.descripcion}</p>
            <div class="precio">S/ ${s.precio}</div>
        </div>
    `).join('');
}

function abrirModalTicket(id, nombre, precio) {
    document.getElementById('servicioId').value = id;
    document.getElementById('sNombre').textContent = nombre;
    document.getElementById('sPrecio').textContent = precio;
    abrirModal('modalTicket');
}

document.getElementById('formTicket').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = JSON.parse(sessionStorage.getItem('usuario'));
    const data = {
        usuario_id: u.id,
        servicio_id: document.getElementById('servicioId').value,
        prioridad: document.getElementById('prioridad').value,
        asunto: document.getElementById('asunto').value,
        descripcion: document.getElementById('descripcion').value,
        equipo: document.getElementById('equipo').value,
        costo: document.getElementById('sPrecio').textContent
    };

    const res = await fetch('api.php?action=crear_ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const result = await res.json();

    if (result.success) {
        // Mostrar modal de pago con QR
        document.getElementById('montoPago').textContent = result.costo;
        document.getElementById('pagoTicketCodigo').textContent = result.codigo;
        document.getElementById('formPago').dataset.ticketId = result.ticket_id;
        
        // Actualizar todos los montos dinámicos en los QR
        document.querySelectorAll('.monto-dinamico').forEach(el => {
            el.textContent = result.costo;
        });
        
        cerrarModal('modalTicket');
        abrirModal('modalPago');
    } else {
        alert('❌ Error al crear ticket');
    }
});

// ============================================
// 💳 SISTEMA DE PAGO CON QR
// ============================================
let metodoPagoSeleccionado = '';

function seleccionarMetodo(metodo) {
    metodoPagoSeleccionado = metodo;
    
    // Quitar clase activo de todos
    document.querySelectorAll('.metodo-pago-card').forEach(c => c.classList.remove('activo'));
    document.getElementById('card-' + metodo).classList.add('activo');
    
    // Ocultar todos los contenidos
    document.getElementById('pago-yape').style.display = 'none';
    document.getElementById('pago-plin').style.display = 'none';
    document.getElementById('pago-banco').style.display = 'none';
    
    // Mostrar el seleccionado
    document.getElementById('pago-' + metodo).style.display = 'block';
    document.getElementById('contenidoPago').style.display = 'block';
    
    // Actualizar texto del método
    const nombres = { yape: 'Yape', plin: 'Plin', banco: 'Transferencia Bancaria' };
    document.getElementById('metodoSeleccionado').textContent = nombres[metodo];
}

function copiarNumero() {
    const numero = document.getElementById('numeroCuenta').textContent;
    navigator.clipboard.writeText(numero).then(() => {
        const btn = event.target;
        btn.textContent = '✅ Copiado';
        btn.classList.add('copiado');
        setTimeout(() => {
            btn.textContent = '📋 Copiar';
            btn.classList.remove('copiado');
        }, 2000);
    });
}

function copiarCCI() {
    const cci = document.getElementById('numeroCCI').textContent;
    navigator.clipboard.writeText(cci).then(() => {
        const btn = event.target;
        btn.textContent = '✅ Copiado';
        btn.classList.add('copiado');
        setTimeout(() => {
            btn.textContent = '📋 Copiar';
            btn.classList.remove('copiado');
        }, 2000);
    });
}

// Procesar el pago
document.getElementById('formPago').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!metodoPagoSeleccionado) {
        alert('⚠️ Selecciona un método de pago primero');
        return;
    }
    
    const u = JSON.parse(sessionStorage.getItem('usuario'));
    const data = {
        ticket_id: document.getElementById('formPago').dataset.ticketId,
        cliente_id: u.id,
        metodo: metodoPagoSeleccionado.toUpperCase(),
        referencia: document.getElementById('referencia').value,
        monto: document.getElementById('montoPago').textContent
    };

    const res = await fetch('api.php?action=pagar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const result = await res.json();

    if (result.success) {
        alert('✅ Pago confirmado exitosamente.\n\nTu ticket será atendido pronto.\nRecibirás una notificación cuando el técnico lo atienda.');
        cerrarModal('modalPago');
        document.getElementById('formPago').reset();
        document.getElementById('contenidoPago').style.display = 'none';
        document.querySelectorAll('.metodo-pago-card').forEach(c => c.classList.remove('activo'));
        metodoPagoSeleccionado = '';
        document.getElementById('formTicket').reset();
    } else {
        alert('❌ Error en el pago: ' + result.message);
    }
});

async function verMisTickets() {
    const u = JSON.parse(sessionStorage.getItem('usuario'));
    const res = await fetch(`api.php?action=get_tickets&tipo=usuario&usuario_id=${u.id}`);
    const tickets = await res.json();
    const lista = document.getElementById('listaMisTickets');
    lista.innerHTML = tickets.length === 0 ? '<p style="text-align:center;padding:2rem;">No tienes tickets</p>' :
        tickets.map(t => `
            <div class="ticket-item">
                <h4>${t.codigo} - ${t.asunto}</h4>
                <p><span class="badge badge-${t.prioridad.toLowerCase()}">${t.prioridad}</span>
                   <span class="badge badge-${t.estado === 'pendiente_pago' ? 'pendiente' : t.estado === 'pagado' ? 'pagado' : t.estado === 'en_proceso' ? 'proceso' : 'resuelto'}">${t.estado}</span></p>
                <p><b>Servicio:</b> ${t.servicio_nombre} | <b>Costo:</b> S/ ${t.costo}</p>
                <p>${t.descripcion}</p>
                ${t.anydesk_id ? `<p><b>ID AnyDesk:</b> ${t.anydesk_id}</p>` : ''}
            </div>
        `).join('');
    abrirModal('modalMisTickets');
}

// ============================================
// ADMIN: Dashboard y Asignación
// ============================================
async function cargarAdmin() {
    const res = await fetch('api.php?action=get_tickets&tipo=todos');
    const tickets = await res.json();
    document.getElementById('stat-total').textContent = tickets.length;
    document.getElementById('stat-pend').textContent = tickets.filter(t => t.estado === 'pendiente_pago').length;
    document.getElementById('stat-pag').textContent = tickets.filter(t => t.estado === 'pagado').length;
    document.getElementById('stat-res').textContent = tickets.filter(t => t.estado === 'resuelto').length;

    document.getElementById('tablaAdmin').innerHTML = tickets.map(t => `
        <tr>
            <td><b>${t.codigo}</b></td>
            <td>${t.cliente_nombre}</td>
            <td>${t.servicio_nombre}</td>
            <td>S/ ${t.costo}</td>
            <td><span class="badge badge-${t.prioridad.toLowerCase()}">${t.prioridad}</span></td>
            <td><span class="badge badge-${t.estado === 'pendiente_pago' ? 'pendiente' : t.estado === 'pagado' ? 'pagado' : t.estado === 'en_proceso' ? 'proceso' : 'resuelto'}">${t.estado}</span></td>
            <td>${t.tecnico_nombre || '-'}</td>
            <td>
                ${t.estado === 'pagado' ? `<button class="btn-warning" onclick="abrirModalAsignar(${t.id})">Asignar</button>` : ''}
            </td>
        </tr>
    `).join('');
}

async function abrirModalAsignar(ticketId) {
    document.getElementById('ticketIdAsignar').value = ticketId;
    const res = await fetch('api.php?action=get_tecnicos');
    const tecnicos = await res.json();
    document.getElementById('tecnicoSelect').innerHTML = tecnicos.map(t => 
        `<option value="${t.id}">${t.nombre}</option>`
    ).join('');
    abrirModal('modalAsignar');
}

document.getElementById('formAsignar').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ticketId = document.getElementById('ticketIdAsignar').value;
    const tecnicoId = document.getElementById('tecnicoSelect').value;

    const res = await fetch('api.php?action=actualizar_ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_id: ticketId, tecnico_id: tecnicoId, estado: 'en_proceso' })
    });
    const result = await res.json();

    if (result.success) {
        alert('✅ Técnico asignado exitosamente');
        cerrarModal('modalAsignar');
        cargarAdmin();
    } else {
        alert('❌ Error al asignar');
    }
});

// ============================================
// TÉCNICO: Atender Tickets y AnyDesk
// ============================================
async function cargarTecnico() {
    const u = JSON.parse(sessionStorage.getItem('usuario'));
    const res = await fetch(`api.php?action=get_tickets&tipo=tecnico&usuario_id=${u.id}`);
    const tickets = await res.json();
    document.getElementById('tablaTecnico').innerHTML = tickets.length === 0 ? '<tr><td colspan="6" style="text-align:center;">Sin tickets asignados</td></tr>' :
        tickets.map(t => `
            <tr>
                <td><b>${t.codigo}</b></td>
                <td>${t.cliente_nombre}</td>
                <td>${t.servicio_nombre}</td>
                <td><span class="badge badge-${t.prioridad.toLowerCase()}">${t.prioridad}</span></td>
                <td><span class="badge badge-${t.estado === 'pagado' ? 'pagado' : 'proceso'}">${t.estado}</span></td>
                <td>
                    ${t.estado === 'en_proceso' ? `
                        <button class="btn-warning" onclick="abrirAnyDesk(${t.id})"> AnyDesk</button>
                        <button class="btn-success" onclick="abrirModalResolver(${t.id}, '${t.cliente_nombre}', '${t.servicio_nombre}', '${t.asunto}', '${t.descripcion}')">Resolver</button>
                    ` : ''}
                </td>
            </tr>
        `).join('');
}

function abrirModalResolver(id, cliente, servicio, asunto, desc) {
    document.getElementById('ticketIdResolver').value = id;
    document.getElementById('detalleTicketResolver').innerHTML = `
        <div class="ticket-item">
            <h4>${id} - ${asunto}</h4>
            <p><b>Cliente:</b> ${cliente}</p>
            <p><b>Servicio:</b> ${servicio}</p>
            <p><b>Descripción:</b> ${desc}</p>
        </div>
    `;
    abrirModal('modalResolver');
}

document.getElementById('formResolver').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ticketId = document.getElementById('ticketIdResolver').value;
    const data = {
        ticket_id: ticketId,
        estado: 'resuelto',
        diagnostico: document.getElementById('diagnostico').value,
        solucion: document.getElementById('solucion').value
    };

    const res = await fetch('api.php?action=actualizar_ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    const result = await res.json();

    if (result.success) {
        alert('✅ Ticket resuelto exitosamente');
        cerrarModal('modalResolver');
        document.getElementById('formResolver').reset();
        cargarTecnico();
    } else {
        alert('❌ Error al resolver');
    }
});

// ============================================
// 💻 ANYDESK
// ============================================
async function abrirAnyDesk(ticketId) {
    const u = JSON.parse(sessionStorage.getItem('usuario'));
    const res = await fetch('api.php?action=anydesk_session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_id: ticketId, tecnico_id: u.id })
    });
    const result = await res.json();

    if (result.success) {
        document.getElementById('anydeskContent').innerHTML = `
            <div class="anydesk-box">
                <h3> ID de Sesión Remota</h3>
                <div class="anydesk-id">${result.anydesk_id}</div>
                <p>Comparte este ID con el cliente para iniciar la conexión remota</p>
                <a href="${result.anydesk_link}" target="_blank" class="anydesk-link">⬇️ Descargar AnyDesk</a>
            </div>
            <div class="info-box">
                <h4>📋 Instrucciones:</h4>
                <ol style="margin-left:1.5rem;margin-top:0.5rem;">
                    <li>El cliente debe descargar e instalar AnyDesk</li>
                    <li>El técnico ingresa el ID del cliente en AnyDesk</li>
                    <li>El cliente acepta la conexión remota</li>
                    <li>El técnico puede controlar el equipo del cliente</li>
                </ol>
            </div>
            <button onclick="cerrarModal('modalAnyDesk')" class="btn-warning" style="margin-top:1rem;">Cerrar</button>
        `;
        abrirModal('modalAnyDesk');
    } else {
        alert('❌ Error al generar sesión AnyDesk');
    }
}

// ============================================
// 🔔 NOTIFICACIONES
// ============================================
async function verNotificaciones() {
    const u = JSON.parse(sessionStorage.getItem('usuario'));
    const res = await fetch(`api.php?action=get_notificaciones&usuario_id=${u.id}`);
    const notifs = await res.json();
    const lista = document.getElementById('listaNotif');
    lista.innerHTML = notifs.length === 0 ? '<p style="text-align:center;padding:2rem;">No hay notificaciones</p>' :
        notifs.map(n => `
            <div class="ticket-item">
                <h4>${n.titulo}</h4>
                <p>${n.mensaje}</p>
                <p style="color:#666;font-size:0.85rem;">📅 ${n.fecha}</p>
            </div>
        `).join('');
    abrirModal('modalNotif');
}

// ============================================
// INICIALIZACIÓN
// ============================================
const u = sessionStorage.getItem('usuario');
if (u) cargarPanel(JSON.parse(u));
else mostrarVista('vista-login');

window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) e.target.classList.remove('activo');
});
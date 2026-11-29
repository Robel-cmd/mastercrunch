function initCocina() {
    // Tablero de cocina con datos reales de la API (sin pedidos de prueba).
    // Fuente de verdad de la columna: ordenes_cocina.estado_cocina.
    // La cabecera del pedido se sincroniza también en pedidos.php.

    // Elementos del DOM
    const listNuevos = document.getElementById('list-nuevos');
    const listPreparando = document.getElementById('list-preparando');
    const listListo = document.getElementById('list-listo');

    const countNuevos = document.getElementById('count-nuevos');
    const countPreparando = document.getElementById('count-preparando');
    const countListo = document.getElementById('count-listo');

    const board = document.querySelector('.cocina-board');
    if (!board || !listNuevos || !listPreparando || !listListo) return;

    const btnPrepararTodos = document.getElementById('btn-preparar-todos');
    const base = window.API_BASE || '';

    // Al volver a entrar al módulo se sustituye el polling anterior.
    if (window._cocinaPoll) {
        clearInterval(window._cocinaPoll);
        window._cocinaPoll = null;
    }

    let pedidos = [];
    let cargando = false;
    let operando = false;

    function notificar(mensaje, tipo) {
        if (typeof mostrarNotificacion === 'function') mostrarNotificacion(mensaje, tipo);
    }

    // Mapea estado_cocina a la columna correspondiente.
    function columnaDeEstado(estado) {
        const e = String(estado || '').toLowerCase().trim();
        if (e === 'pendiente' || e === 'recibido') return 'nuevo';
        if (e === 'preparacion') return 'preparando';
        if (e === 'entregado') return 'listo';
        return null; // cancelado u otros: no se muestra en cocina
    }

    function etiquetaEstado(estado) {
        if (estado === 'preparacion') return 'En preparación';
        if (estado === 'entregado') return 'Completado';
        return 'En cola';
    }

    function minutosTranscurridos(fecha) {
        if (!fecha) return null;
        const inicio = new Date(String(fecha).replace(' ', 'T')).getTime();
        if (isNaN(inicio)) return null;
        return Math.max(0, Math.floor((Date.now() - inicio) / 60000));
    }

    function formatoTiempo(min) {
        if (min === null) return 'Sin hora';
        if (min < 1) return 'Hace instantes';
        if (min < 60) return `Hace ${min} min`;
        const h = Math.floor(min / 60);
        return `Hace ${h} h ${min % 60} min`;
    }

    // La API devuelve 404 cuando no hay registros: se trata como lista vacía.
    async function apiLista(url) {
        const respuesta = await fetch(url, { cache: 'no-store' });
        if (respuesta.status === 404) return [];
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        const datos = await respuesta.json();
        if (Array.isArray(datos)) return datos;
        if (datos && Array.isArray(datos.registros)) return datos.registros;
        return [];
    }

    function mapaPorId(registros, clave) {
        const mapa = new Map();
        registros.forEach(registro => {
            if (registro[clave] !== undefined && registro[clave] !== null) {
                mapa.set(String(registro[clave]), registro);
            }
        });
        return mapa;
    }

    async function cargarDatos(opciones = {}) {
        const silencioso = opciones.silencioso === true;
        if (!base || cargando || currentCard || (silencioso && operando)) return;
        cargando = true;

        try {
            const [pedidosApi, detallesApi, ordenesApi, productosApi, combosApi] = await Promise.all([
                apiLista(`${base}/pedido.php?entity=pedido&limit=100`),
                apiLista(`${base}/pedido.php?entity=DetallePedido`),
                apiLista(`${base}/cocina.php?entity=orden`),
                apiLista(`${base}/meta.php?entity=producto`),
                apiLista(`${base}/meta.php?entity=combo`)
            ]);

            const pedidosMapa = mapaPorId(pedidosApi, 'id_pedido');
            const productosMapa = mapaPorId(productosApi, 'id_producto');
            const combosMapa = mapaPorId(combosApi, 'id_combo');

            const detallesPorPedido = new Map();
            detallesApi.forEach(detalle => {
                const clave = String(detalle.id_pedido);
                if (!detallesPorPedido.has(clave)) detallesPorPedido.set(clave, []);
                detallesPorPedido.get(clave).push(detalle);
            });

            pedidos = ordenesApi
                .filter(orden => columnaDeEstado(orden.estado_cocina) !== null)
                .map(orden => {
                    const cabecera = pedidosMapa.get(String(orden.id_pedido)) || {};
                    const items = (detallesPorPedido.get(String(orden.id_pedido)) || []).map(detalle => {
                        let nombre;
                        if (detalle.id_producto !== null && detalle.id_producto !== undefined && detalle.id_producto !== '') {
                            const producto = productosMapa.get(String(detalle.id_producto));
                            nombre = (producto && producto.nombre) ? producto.nombre : `Producto #${detalle.id_producto}`;
                        } else {
                            const combo = combosMapa.get(String(detalle.id_combo));
                            nombre = (combo && combo.nombre) ? combo.nombre : `Combo #${detalle.id_combo}`;
                        }
                        return { cant: Number(detalle.cantidad) || 0, nombre: nombre };
                    });

                    return { ...cabecera, ...orden, items: items };
                })
                .sort((a, b) => Number(a.id_orden_cocina) - Number(b.id_orden_cocina));

            renderizar();
        } catch (error) {
            console.error('No se pudieron cargar los pedidos de cocina:', error);
            if (!silencioso) notificar('No se pudieron cargar los pedidos de cocina.', 'error');
            if (!pedidos.length) renderizar();
        } finally {
            cargando = false;
        }
    }

    // ------------------------------------------------------------------
    // Renderizado de tarjetas (mismo diseño que antes, datos reales)
    // ------------------------------------------------------------------
    function renderizar() {
        listNuevos.innerHTML = '';
        listPreparando.innerHTML = '';
        listListo.innerHTML = '';

        let totalNuevos = 0, totalPrep = 0, totalListos = 0;

        pedidos.forEach(pedido => {
            const estado = pedido.estado_cocina || pedido.estado;
            const columna = columnaDeEstado(estado);

            const itemsHtml = pedido.items.map(item => `
                <div class="cocina-item">
                    <span class="cocina-item-qty">x${item.cant}</span>
                    <span class="cocina-item-nombre">${item.nombre}</span>
                </div>
            `).join('') || '<div class="cocina-item"><span>Sin productos registrados</span></div>';

            let accionTexto = '';
            let accionIcono = '';
            let accionClase = '';
            if (columna === 'nuevo') {
                accionTexto = 'Mantener para preparar';
                accionIcono = "<i class='bx bx-chevron-down'></i>";
                accionClase = ' btn-ui--tertiary';
                totalNuevos++;
            } else if (columna === 'preparando') {
                accionTexto = 'Mantener para completar';
                accionIcono = "<i class='bx bx-check'></i>";
                accionClase = ' btn-ui--success';
                totalPrep++;
            } else {
                accionTexto = 'Toca para devolver';
                accionIcono = "<i class='bx bx-undo'></i>";
                accionClase = ' btn-ui--ghost';
                totalListos++;
            }

            const tipoCrudo = String(pedido.tipo_pedido || '').toLowerCase();
            const tipoEtiqueta = tipoCrudo.replace(/_/g, ' ').toUpperCase() || 'PEDIDO';
            const tipoIcono = tipoCrudo === 'domicilio'
                ? "<i class='bx bx-bike'></i>"
                : tipoCrudo === 'para_llevar'
                    ? "<i class='bx bx-bag'></i>"
                    : "<i class='bx bx-store'></i>";
            const cliente = pedido.cliente || 'Cliente no especificado';

            const minPedido = minutosTranscurridos(pedido.hora_recibido || pedido.fecha_hora_pedido);
            const esUrgente = columna !== 'listo' && minPedido !== null && minPedido >= 10;
            const esAlerta = columna !== 'listo' && minPedido !== null && minPedido >= 5 && !esUrgente;
            const urgencia = esUrgente ? ' cocina-tiempo--urgente'
                : (esAlerta ? ' cocina-tiempo--alerta' : '');
            const cuando = columna === 'listo'
                ? (pedido.hora_entrega
                    ? 'Entregado ' + formatoTiempo(minutosTranscurridos(pedido.hora_entrega)).replace('Hace', 'hace')
                    : 'Completado')
                : formatoTiempo(minPedido) + (esUrgente ? ' · URGENTE' : '');

            const card = document.createElement('article');
            card.className = 'cocina-card';
            card.dataset.id = pedido.id_orden_cocina;
            card.dataset.pedido = pedido.id_pedido;
            card.innerHTML = `
                <div class="cocina-card-top">
                    <h3>Pedido #${pedido.id_pedido}</h3>
                    <span class="badge-pago">${tipoIcono} ${tipoEtiqueta}</span>
                </div>
                <div class="cocina-card-time">
                    <span class="cocina-tiempo${urgencia}"><i class='bx bx-time-five'></i> ${cuando}</span>
                    <span class="cocina-cliente">${cliente}</span>
                </div>
                <div class="cocina-card-items">
                    ${itemsHtml}
                </div>
                ${pedido.observaciones ? `
                    <div class="cocina-card-notas">
                        <span class="cocina-card-notas__titulo">Notas / cambios</span>
                        <p class="cocina-card-nota">${pedido.observaciones}</p>
                    </div>` : ''}
                <div class="cocina-card-action btn-ui${accionClase}">
                    ${accionIcono} ${accionTexto}
                </div>
            `;

            if (columna === 'nuevo') listNuevos.appendChild(card);
            else if (columna === 'preparando') listPreparando.appendChild(card);
            else listListo.appendChild(card);
        });

        if (!totalNuevos) listNuevos.innerHTML = '<p class="cocina-vacio">Sin pedidos en cola</p>';
        if (!totalPrep) listPreparando.innerHTML = '<p class="cocina-vacio">Sin pedidos en preparación</p>';
        if (!totalListos) listListo.innerHTML = '<p class="cocina-vacio">Sin pedidos completados</p>';

        const etiquetaConteo = (n) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`;
        countNuevos.textContent = etiquetaConteo(totalNuevos);
        countPreparando.textContent = etiquetaConteo(totalPrep);
        countListo.textContent = etiquetaConteo(totalListos);
    }

    // ------------------------------------------------------------------
    // Cambio de estado real (cocina + cabecera del pedido)
    // ------------------------------------------------------------------
    async function cambiarEstadoPedido(pedido, nuevoEstado) {
        const esEntrega = nuevoEstado === 'entregado';
        const url = `${base}/cocina.php?entity=orden` + (esEntrega ? '&action=entregar' : '');
        const cuerpo = {
            id_orden_cocina: pedido.id_orden_cocina,
            id_pedido: pedido.id_pedido,
            cantidad: Number(pedido.cantidad) || 1,
            estado_cocina: nuevoEstado
        };

        const respuesta = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cuerpo)
        });
        const datos = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) {
            throw new Error(datos.message || 'No se pudo actualizar la orden de cocina.');
        }

        // La cabecera del pedido también se sincroniza para ventas/reportes.
        if (pedido.id_empleado && pedido.tipo_pedido) {
            try {
                const respuestaPedido = await fetch(`${base}/pedido.php?entity=pedido`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id_pedido: pedido.id_pedido,
                        id_empleado: pedido.id_empleado,
                        estado: nuevoEstado,
                        tipo_pedido: pedido.tipo_pedido,
                        cliente: pedido.cliente || undefined,
                        observaciones: pedido.observaciones || undefined
                    })
                });
                if (!respuestaPedido.ok) {
                    const datosPedido = await respuestaPedido.json().catch(() => ({}));
                    console.warn('No se pudo sincronizar el pedido:', datosPedido.message);
                }
            } catch (error) {
                console.warn('No se pudo sincronizar el pedido:', error);
            }
        }
    }

    async function confirmarPedido(idOrden, card) {
        if (operando) return;
        const pedido = pedidos.find(p => String(p.id_orden_cocina) === String(idOrden));
        if (!pedido) return;

        const columna = columnaDeEstado(pedido.estado_cocina || pedido.estado);
        let nuevoEstado = null;
        if (columna === 'nuevo') nuevoEstado = 'preparacion';
        else if (columna === 'preparando') nuevoEstado = 'entregado';
        if (!nuevoEstado) return;

        operando = true;
        try {
            await cambiarEstadoPedido(pedido, nuevoEstado);
            if (card) {
                card.style.transform = 'scale(0.95)';
                card.style.opacity = '0';
            }
            notificar(`Pedido #${pedido.id_pedido} → ${etiquetaEstado(nuevoEstado)}`, 'success');
            await new Promise(resolve => setTimeout(resolve, 250));
            await cargarDatos();
        } catch (error) {
            console.error('No se pudo cambiar el estado del pedido:', error);
            notificar(error.message || 'No se pudo cambiar el estado del pedido.', 'error');
            renderizar();
        } finally {
            operando = false;
        }
    }

    // ------------------------------------------------------------------
    // Lógica de Mantener Pulsado (long press)
    // ------------------------------------------------------------------
    let progressInterval = null;
    let currentCard = null;
    let currentIdPedido = null;
    let startX = 0;
    let startY = 0;
    const TIEMPO_CONFIRMACION = 800;
    const MAX_MOVIMIENTO = 15;

    function iniciarPresion(e, card, idOrden) {
        if (currentCard) cancelarPresion();

        currentCard = card;
        currentIdPedido = idOrden;
        startX = e.clientX;
        startY = e.clientY;

        const barraVieja = card.querySelector('.cocina-card-progress');
        if (barraVieja) barraVieja.remove();

        const progressBar = document.createElement('div');
        progressBar.className = 'cocina-card-progress';
        card.appendChild(progressBar);

        let tiempoTranscurridoMs = 0;
        card.classList.add('presionando');

        progressBar.style.width = '0%';
        void progressBar.offsetWidth;

        progressInterval = setInterval(() => {
            tiempoTranscurridoMs += 50;
            const porcentaje = (tiempoTranscurridoMs / TIEMPO_CONFIRMACION) * 100;
            progressBar.style.width = `${porcentaje}%`;

            if (tiempoTranscurridoMs >= TIEMPO_CONFIRMACION) {
                const id = currentIdPedido;
                const target = currentCard;
                cancelarPresion();
                confirmarPedido(id, target);
            }
        }, 50);
    }

    function cancelarPresion() {
        clearInterval(progressInterval);
        progressInterval = null;

        if (currentCard) {
            currentCard.classList.remove('presionando');
            const progressBar = currentCard.querySelector('.cocina-card-progress');
            if (progressBar) progressBar.remove();
        }

        currentCard = null;
        currentIdPedido = null;
    }

    // --- Eventos Pointer
    board.addEventListener('pointerdown', (e) => {
        if (operando) return;
        const card = e.target.closest('.cocina-card');
        if (!card || card.closest('#col-listo')) return;

        iniciarPresion(e, card, parseInt(card.dataset.id, 10));
    });

    // Handlers globales: se limpian y re-registran en cada navegación
    // al módulo para no duplicar listeners.
    if (window._cocinaPointerUp) window.removeEventListener('pointerup', window._cocinaPointerUp);
    window._cocinaPointerUp = () => { if (currentCard) cancelarPresion(); };
    window.addEventListener('pointerup', window._cocinaPointerUp);

    if (window._cocinaPointerCancel) window.removeEventListener('pointercancel', window._cocinaPointerCancel);
    window._cocinaPointerCancel = () => { if (currentCard) cancelarPresion(); };
    window.addEventListener('pointercancel', window._cocinaPointerCancel);

    if (window._cocinaPointerMove) window.removeEventListener('pointermove', window._cocinaPointerMove);
    window._cocinaPointerMove = (e) => {
        if (!currentCard) return;
        const dx = Math.abs(e.clientX - startX);
        const dy = Math.abs(e.clientY - startY);
        if (dx > MAX_MOVIMIENTO || dy > MAX_MOVIMIENTO) cancelarPresion();
    };
    window.addEventListener('pointermove', window._cocinaPointerMove);

    // ------------------------------------------------------------------
    // Modal de reversión (Completado -> En preparación)
    // ------------------------------------------------------------------
    const modalRevertir = document.getElementById('modal-revertir');
    const btnConfirmarRevertir = document.getElementById('confirmar-revertir');
    const btnCancelarRevertir = document.getElementById('cancelar-revertir');
    let idPedidoARevertir = null;

    board.addEventListener('click', (e) => {
        const card = e.target.closest('.cocina-card');
        if (!card) return;

        if (card.closest('#col-listo')) {
            idPedidoARevertir = parseInt(card.dataset.id, 10);
            if (modalRevertir) modalRevertir.showModal();
        }
    });

    if (btnCancelarRevertir) {
        btnCancelarRevertir.addEventListener('click', () => {
            if (modalRevertir) modalRevertir.close();
            idPedidoARevertir = null;
        });
    }

    if (btnConfirmarRevertir) {
        btnConfirmarRevertir.addEventListener('click', async () => {
            if (modalRevertir) modalRevertir.close();
            const id = idPedidoARevertir;
            idPedidoARevertir = null;
            if (!id || operando) return;

            const pedido = pedidos.find(p => String(p.id_orden_cocina) === String(id));
            if (!pedido) return;

            operando = true;
            try {
                await cambiarEstadoPedido(pedido, 'preparacion');
                notificar(`Pedido #${pedido.id_pedido} → En preparación`, 'success');
                await cargarDatos();
            } catch (error) {
                console.error('No se pudo devolver el pedido:', error);
                notificar(error.message || 'No se pudo devolver el pedido a preparación.', 'error');
            } finally {
                operando = false;
            }
        });
    }

    // ------------------------------------------------------------------
    // Botón "Preparar todos"
    // ------------------------------------------------------------------
    if (btnPrepararTodos) {
        btnPrepararTodos.addEventListener('click', async () => {
            if (operando) return;
            const enCola = pedidos.filter(p => columnaDeEstado(p.estado_cocina || p.estado) === 'nuevo');
            if (!enCola.length) {
                notificar('No hay pedidos en cola', 'error');
                return;
            }

            operando = true;
            try {
                for (const pedido of enCola) {
                    await cambiarEstadoPedido(pedido, 'preparacion');
                }
                notificar(`${enCola.length} pedido(s) en preparación`, 'success');
            } catch (error) {
                console.error('No se pudieron preparar todos los pedidos:', error);
                notificar(error.message || 'No se pudieron preparar todos los pedidos.', 'error');
            } finally {
                operando = false;
                await cargarDatos();
            }
        });
    }

    // Primera carga y actualización periódica mientras el tablero esté visible.
    cargarDatos();
    window._cocinaPoll = setInterval(() => {
        if (!document.body.contains(board)) {
            clearInterval(window._cocinaPoll);
            window._cocinaPoll = null;
            return;
        }
        cargarDatos({ silencioso: true });
    }, 15000);
}

function initMetas() {
    // Vista de Metas con datos reales del endpoint meta.php?entity=meta.
    // No se usan mocks: la API calcula ventas_reales, porc_comparacion y
    // estadistica a partir de pedidos entregados (incluyendo combos).

    const panel = document.getElementById('panel-metas');
    if (!panel) return;

    const base = window.API_BASE || '';
    const fechaInput = document.getElementById('meta-fecha');
    const tbody = document.getElementById('meta-tbody');
    const estado = document.getElementById('meta-estado');
    const historial = document.getElementById('meta-historial');

    const kpis = {
        metas: document.getElementById('kpi-metas'),
        ventas: document.getElementById('kpi-ventas'),
        cumplimiento: document.getElementById('kpi-cumplimiento'),
        logradas: document.getElementById('kpi-logradas')
    };

    if (!base || !fechaInput || !tbody || !historial) return;

    const modalConfig = document.getElementById('modal-metas');
    const modalEliminar = document.getElementById('modal-eliminar-meta');
    const formConfig = document.getElementById('form-metas');
    const tituloModal = document.getElementById('modal-metas-titulo');
    const fechaModal = document.getElementById('meta-modal-fecha');
    const listaProductos = document.getElementById('meta-productos');
    const btnAbrir = document.getElementById('btn-configurar-metas');
    const btnCerrar = document.getElementById('btn-close-metas');
    const btnCancelar = document.getElementById('btn-cancelar-metas');
    const btnGuardar = document.getElementById('btn-guardar-metas');
    const detalleEliminar = document.getElementById('meta-eliminar-detalle');
    const btnCancelarEliminar = document.getElementById('cancelar-eliminar-meta');
    const btnConfirmarEliminar = document.getElementById('confirmar-eliminar-meta');

    let metasActuales = [];
    let productosCache = [];
    let metaAEliminar = null;
    let cargando = false;
    let guardando = false;
    let eliminando = false;

    const ahora = new Date();
    fechaInput.value = [
        ahora.getFullYear(),
        String(ahora.getMonth() + 1).padStart(2, '0'),
        String(ahora.getDate()).padStart(2, '0')
    ].join('-');

    function notificar(mensaje, tipo = 'success') {
        if (typeof mostrarNotificacion === 'function') mostrarNotificacion(mensaje, tipo);
    }

    function escapeHtml(valor) {
        const texto = valor === null || valor === undefined ? '' : String(valor);
        return texto.replace(/[&<>"']/g, (caracter) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[caracter]));
    }

    function formatoNumero(valor) {
        const numero = Number(valor) || 0;
        return numero.toLocaleString('es-HN', { maximumFractionDigits: 0 });
    }

    function formatoPorcentaje(valor) {
        const numero = Number(valor) || 0;
        return `${numero.toLocaleString('es-HN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}%`;
    }

    function claseEstado(estadistica) {
        const texto = String(estadistica || '').toLowerCase();
        if (texto === 'extraordinario' || texto === 'excelente') return 'alto';
        if (texto === 'muy bueno' || texto === 'aceptable') return 'medio';
        return 'bajo';
    }

    function setEstado(mensaje, tipo = 'info') {
        if (!estado) return;
        if (!mensaje) {
            estado.hidden = true;
            estado.textContent = '';
            return;
        }
        estado.hidden = false;
        estado.className = `meta-estado meta-estado--${tipo}`;
        estado.textContent = mensaje;
    }

    async function apiLista(url) {
        const respuesta = await fetch(url, { cache: 'no-store' });
        if (respuesta.status === 404) return [];
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        const datos = await respuesta.json();
        if (Array.isArray(datos)) return datos;
        if (datos && Array.isArray(datos.registros)) return datos.registros;
        return [];
    }

    async function peticion(url, opciones) {
        const respuesta = await fetch(url, { ...opciones, cache: 'no-store' });
        let datos = {};
        try {
            datos = await respuesta.json();
        } catch (error) {
            datos = {};
        }
        if (!respuesta.ok) {
            const mensaje = datos && (datos.message || datos.mensaje);
            throw new Error(mensaje || `HTTP ${respuesta.status}`);
        }
        return datos;
    }

    async function cargarProductos() {
        if (productosCache.length) return productosCache;
        productosCache = await apiLista(`${base}/meta.php?entity=producto`);
        return productosCache;
    }

    function renderKpis(lista) {
        const totalMeta = lista.reduce((suma, meta) => suma + (Number(meta.cantidad_meta) || 0), 0);
        const totalVentas = lista.reduce((suma, meta) => suma + (Number(meta.ventas_reales) || 0), 0);
        // Agregado global derivado de los valores reales devueltos por la API.
        const cumplimiento = totalMeta > 0 ? (totalVentas / totalMeta) * 100 : 0;
        const logradas = lista.filter((meta) => (Number(meta.porc_comparacion) || 0) >= 100).length;

        if (kpis.metas) kpis.metas.textContent = formatoNumero(lista.length);
        if (kpis.ventas) kpis.ventas.textContent = formatoNumero(totalVentas);
        if (kpis.cumplimiento) kpis.cumplimiento.textContent = formatoPorcentaje(cumplimiento);
        if (kpis.logradas) kpis.logradas.textContent = `${formatoNumero(logradas)} / ${formatoNumero(lista.length)}`;
    }

    function renderTabla(lista, esError = false) {
        if (esError) {
            tbody.innerHTML = '<tr><td colspan="6" class="meta-vacio">No se pudo cargar el detalle de metas.</td></tr>';
            return;
        }

        if (!lista.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="meta-vacio">No hay metas registradas para ${escapeHtml(fechaInput.value)}. Usa &ldquo;Configurar metas&rdquo; para crearlas.</td></tr>`;
            return;
        }

        tbody.innerHTML = lista.map((meta) => {
            const idMeta = escapeHtml(meta.id_meta);
            const nombre = escapeHtml(meta.producto_nombre || `Producto #${meta.id_producto}`);
            const idProducto = escapeHtml(meta.id_producto);
            const clase = claseEstado(meta.estadistica);
            const estadistica = escapeHtml(meta.estadistica || 'Sin ventas/Nulo');
            const porcentaje = formatoPorcentaje(meta.porc_comparacion);
            const ancho = Math.min(100, Math.max(0, Number(meta.porc_comparacion) || 0)).toFixed(2);

            return `
                <tr>
                    <td class="meta-producto">
                        <span class="meta-producto__nombre">${nombre}</span>
                        <span class="meta-producto__id">Producto #${idProducto}</span>
                    </td>
                    <td data-label="Meta"><span class="meta-numero">${formatoNumero(meta.cantidad_meta)}</span></td>
                    <td data-label="Ventas reales"><span class="meta-numero">${formatoNumero(meta.ventas_reales)}</span></td>
                    <td data-label="Cumplimiento">
                        <div class="meta-progreso" role="img" aria-label="Cumplimiento ${porcentaje}">
                            <div class="meta-progreso__barra meta-progreso__barra--${clase}" style="width: ${ancho}%"></div>
                        </div>
                        <span class="meta-porcentaje">${porcentaje}</span>
                    </td>
                    <td data-label="Estado">
                        <span class="meta-estado-chip meta-estado-chip--${clase}">${estadistica}</span>
                    </td>
                    <td class="meta-acciones">
                        <button type="button" class="btn-ui btn-ui--tertiary" data-accion="editar" data-id="${idMeta}" aria-label="Editar meta de ${nombre}">
                            <i class='bx bx-edit'></i>
                            Editar
                        </button>
                        <button type="button" class="btn-ui btn-ui--secondary" data-accion="eliminar" data-id="${idMeta}" aria-label="Eliminar meta de ${nombre}">
                            <i class='bx bx-trash'></i>
                            Eliminar
                        </button>
                    </td>
                </tr>`;
        }).join('');
    }

    function renderHistorial(registros, esError = false) {
        if (esError) {
            historial.innerHTML = '<p class="meta-vacio">No se pudo cargar el historial.</p>';
            return;
        }

        if (!registros.length) {
            historial.innerHTML = '<p class="meta-vacio">Todavía no hay historial de metas.</p>';
            return;
        }

        const porFecha = new Map();
        registros.forEach((meta) => {
            const fecha = meta.fecha || 'Sin fecha';
            if (!porFecha.has(fecha)) porFecha.set(fecha, []);
            porFecha.get(fecha).push(meta);
        });

        const fechas = Array.from(porFecha.keys()).sort((a, b) => String(b).localeCompare(String(a)));

        historial.innerHTML = fechas.map((fecha, indice) => {
            const metas = porFecha.get(fecha);
            const filas = metas.map((meta) => {
                const nombre = escapeHtml(meta.producto_nombre || `Producto #${meta.id_producto}`);
                const clase = claseEstado(meta.estadistica);
                const estadistica = escapeHtml(meta.estadistica || 'Sin ventas/Nulo');
                return `
                    <div class="meta-historial__fila">
                        <span class="meta-historial__producto">${nombre}</span>
                        <span class="meta-historial__meta">Meta ${formatoNumero(meta.cantidad_meta)}</span>
                        <span class="meta-historial__ventas">Ventas ${formatoNumero(meta.ventas_reales)}</span>
                        <span class="meta-estado-chip meta-estado-chip--${clase}">${estadistica}</span>
                        <strong class="meta-historial__porcentaje">${formatoPorcentaje(meta.porc_comparacion)}</strong>
                    </div>`;
            }).join('');

            return `
                <details class="meta-historial__dia"${indice === 0 ? ' open' : ''}>
                    <summary>
                        <i class='bx bx-calendar'></i>
                        <span class="meta-historial__fecha">${escapeHtml(fecha)}</span>
                        <span class="meta-historial__cantidad">${formatoNumero(metas.length)} ${metas.length === 1 ? 'meta' : 'metas'}</span>
                    </summary>
                    <div class="meta-historial__lista">${filas}</div>
                </details>`;
        }).join('');
    }

    async function cargarDatos() {
        if (cargando) return;
        cargando = true;
        panel.setAttribute('aria-busy', 'true');
        setEstado('Cargando metas…', 'info');

        try {
            const fecha = encodeURIComponent(fechaInput.value);
            const [metasDelDia, todasLasMetas] = await Promise.all([
                apiLista(`${base}/meta.php?entity=meta&fecha=${fecha}`),
                apiLista(`${base}/meta.php?entity=meta`)
            ]);

            metasActuales = metasDelDia;
            renderKpis(metasDelDia);
            renderTabla(metasDelDia);
            renderHistorial(todasLasMetas);
            setEstado('');
        } catch (error) {
            console.error('No se pudieron cargar las metas:', error);
            metasActuales = [];
            renderKpis([]);
            renderTabla([], true);
            renderHistorial([], true);
            setEstado('No se pudieron cargar las metas. Inténtalo de nuevo.', 'error');
            notificar('No se pudieron cargar las metas.', 'error');
        } finally {
            cargando = false;
            panel.setAttribute('aria-busy', 'false');
        }
    }

    async function abrirModal(meta = null) {
        if (!modalConfig || !formConfig || !listaProductos || !fechaModal || !btnGuardar) return;

        formConfig.reset();
        modalConfig.dataset.modo = meta ? 'editar' : 'crear';
        modalConfig.dataset.idMeta = meta ? String(meta.id_meta) : '';
        fechaModal.value = meta ? meta.fecha : fechaInput.value;
        fechaModal.disabled = Boolean(meta);
        tituloModal.textContent = meta ? 'Editar meta diaria' : 'Configurar metas';
        btnGuardar.textContent = meta ? 'Guardar cambios' : 'Guardar metas';
        btnGuardar.disabled = true;
        listaProductos.innerHTML = '<p class="meta-vacio">Cargando productos…</p>';

        try {
            const productos = await cargarProductos();
            const activos = productos.filter((producto) => Number(producto.disponibilidad) !== 0);

            if (!activos.length) {
                listaProductos.innerHTML = '<p class="meta-vacio">No hay productos activos para configurar metas.</p>';
                if (!modalConfig.open) modalConfig.showModal();
                return;
            }

            if (meta) {
                listaProductos.innerHTML = `
                    <label class="meta-producto-row" for="meta-producto-edicion">
                        <span class="meta-producto-row__nombre">${escapeHtml(meta.producto_nombre || `Producto #${meta.id_producto}`)}</span>
                        <input type="number" min="1" step="1" inputmode="numeric" id="meta-producto-edicion"
                            data-id-producto="${escapeHtml(meta.id_producto)}"
                            data-id-meta="${escapeHtml(meta.id_meta)}"
                            data-ventas-reales="${escapeHtml(meta.ventas_reales)}"
                            value="${escapeHtml(meta.cantidad_meta)}" required>
                    </label>`;
            } else {
                const porProducto = new Map();
                metasActuales.forEach((registro) => porProducto.set(String(registro.id_producto), registro));

                listaProductos.innerHTML = activos.map((producto) => {
                    const existente = porProducto.get(String(producto.id_producto));
                    const valor = existente ? ` value="${escapeHtml(existente.cantidad_meta)}"` : '';
                    const idMeta = existente ? ` data-id-meta="${escapeHtml(existente.id_meta)}"` : '';
                    const ventas = existente ? ` data-ventas-reales="${escapeHtml(existente.ventas_reales)}"` : '';
                    return `
                        <label class="meta-producto-row" for="meta-producto-${escapeHtml(producto.id_producto)}">
                            <span class="meta-producto-row__nombre">${escapeHtml(producto.nombre || `Producto #${producto.id_producto}`)}</span>
                            <input type="number" min="1" step="1" inputmode="numeric" id="meta-producto-${escapeHtml(producto.id_producto)}"
                                data-id-producto="${escapeHtml(producto.id_producto)}"${idMeta}${ventas}${valor}
                                placeholder="Sin meta">
                        </label>`;
                }).join('');
            }

            btnGuardar.disabled = false;
        } catch (error) {
            console.error('No se pudieron cargar los productos:', error);
            listaProductos.innerHTML = '<p class="meta-vacio">No se pudieron cargar los productos.</p>';
            notificar('No se pudieron cargar los productos.', 'error');
        }

        if (!modalConfig.open) modalConfig.showModal();
        const primerCampo = listaProductos.querySelector('input[type="number"]');
        if (primerCampo) primerCampo.focus();
    }

    if (btnAbrir) btnAbrir.addEventListener('click', () => abrirModal());
    if (btnCerrar) btnCerrar.addEventListener('click', () => modalConfig.close());
    if (btnCancelar) btnCancelar.addEventListener('click', () => modalConfig.close());
    if (modalConfig) {
        modalConfig.addEventListener('click', (evento) => {
            if (evento.target === modalConfig) modalConfig.close();
        });
    }

    if (formConfig && modalConfig && btnGuardar) {
        formConfig.addEventListener('submit', async (evento) => {
            evento.preventDefault();
            if (guardando || btnGuardar.disabled) return;

            const esEdicion = modalConfig.dataset.modo === 'editar';
            const campoEdicion = esEdicion ? listaProductos.querySelector('input[type="number"]') : null;

            if (esEdicion && !campoEdicion) return;

            if (esEdicion) {
                const cantidad = Math.floor(Number(campoEdicion.value));
                if (!Number.isFinite(cantidad) || cantidad <= 0) {
                    notificar('La meta debe ser mayor a 0.', 'error');
                    return;
                }
            }

            guardando = true;
            btnGuardar.disabled = true;

            try {
                if (esEdicion) {
                    const idMeta = modalConfig.dataset.idMeta;
                    const ventasReales = Number(campoEdicion.dataset.ventasReales) || 0;

                    await peticion(`${base}/meta.php?entity=meta&id=${encodeURIComponent(idMeta)}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id_meta: Number(idMeta),
                            cantidad_meta: cantidad,
                            ventas_reales: ventasReales
                        })
                    });
                    notificar('Meta actualizada correctamente.');
                } else {
                    const metas = [];
                    listaProductos.querySelectorAll('input[data-id-producto]').forEach((campo) => {
                        const valor = Math.floor(Number(campo.value));
                        if (!Number.isFinite(valor) || valor <= 0) return;

                        const registro = {
                            id_producto: Number(campo.dataset.idProducto),
                            cantidad_meta: valor
                        };
                        if (campo.dataset.ventasReales !== undefined) {
                            registro.ventas_reales = Number(campo.dataset.ventasReales) || 0;
                        }
                        metas.push(registro);
                    });

                    if (!metas.length) {
                        notificar('Ingresa al menos una cantidad mayor a 0.', 'error');
                        return;
                    }

                    await peticion(`${base}/meta.php?entity=meta`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ fecha: fechaModal.value, metas })
                    });
                    notificar('Metas guardadas correctamente.');
                }

                const fechaElegida = fechaModal.value;
                modalConfig.close();
                fechaInput.value = fechaElegida;
                await cargarDatos();
            } catch (error) {
                console.error('No se pudo guardar la meta:', error);
                notificar(error.message || 'No se pudo guardar la meta.', 'error');
            } finally {
                guardando = false;
                btnGuardar.disabled = false;
            }
        });
    }

    tbody.addEventListener('click', (evento) => {
        const boton = evento.target.closest('button[data-accion]');
        if (!boton) return;

        const meta = metasActuales.find((registro) => String(registro.id_meta) === boton.dataset.id);
        if (!meta) return;

        if (boton.dataset.accion === 'editar') {
            abrirModal(meta);
            return;
        }

        if (boton.dataset.accion === 'eliminar') {
            metaAEliminar = meta;
            if (detalleEliminar) {
                const nombre = meta.producto_nombre || `Producto #${meta.id_producto}`;
                detalleEliminar.textContent = `Se eliminará la meta de ${nombre} del ${meta.fecha}.`;
            }
            if (modalEliminar && !modalEliminar.open) modalEliminar.showModal();
        }
    });

    if (btnCancelarEliminar && modalEliminar) {
        btnCancelarEliminar.addEventListener('click', () => {
            metaAEliminar = null;
            modalEliminar.close();
        });
    }

    if (btnConfirmarEliminar && modalEliminar) {
        btnConfirmarEliminar.addEventListener('click', async () => {
            if (!metaAEliminar || eliminando) return;
            eliminando = true;
            btnConfirmarEliminar.disabled = true;

            try {
                const idMeta = metaAEliminar.id_meta;
                await peticion(`${base}/meta.php?entity=meta&id=${encodeURIComponent(idMeta)}`, {
                    method: 'DELETE'
                });
                modalEliminar.close();
                metaAEliminar = null;
                notificar('Meta eliminada correctamente.');
                await cargarDatos();
            } catch (error) {
                console.error('No se pudo eliminar la meta:', error);
                notificar(error.message || 'No se pudo eliminar la meta.', 'error');
            } finally {
                eliminando = false;
                btnConfirmarEliminar.disabled = false;
            }
        });
    }

    fechaInput.addEventListener('change', cargarDatos);

    cargarDatos();
}

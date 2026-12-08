<header class="header-body meta-header">
    <h1>Metas</h1>
    <h4>Gestiona y organiza las metas diarias de tus productos.</h4>
</header>

<section class="meta-panel seccion" id="panel-metas" aria-busy="true">
    <div class="seccion__header meta-toolbar">
        <div class="seccion__icono"><i class='bx bx-target-lock'></i></div>
        <span class="seccion__titulo">Metas del día</span>

        <label class="meta-fecha" for="meta-fecha">
            <span>Fecha</span>
            <input type="date" id="meta-fecha" name="fecha">
        </label>

        <div class="seccion__acciones">
            <button type="button" class="btn-ui btn-ui--tertiary" id="btn-configurar-metas">
                <i class='bx bx-slider-alt'></i>
                Configurar metas
            </button>
        </div>
    </div>

    <div class="seccion__body">
        <div class="meta-estado" id="meta-estado" role="status" hidden></div>

        <div class="meta-kpis" id="meta-kpis">
            <div class="meta-kpi">
                <div class="meta-kpi__icono"><i class='bx bx-target-lock'></i></div>
                <div class="meta-kpi__texto">
                    <span class="meta-kpi__etiqueta">Metas del día</span>
                    <strong class="meta-kpi__valor" id="kpi-metas">&mdash;</strong>
                </div>
            </div>
            <div class="meta-kpi">
                <div class="meta-kpi__icono"><i class='bx bx-shopping-bag'></i></div>
                <div class="meta-kpi__texto">
                    <span class="meta-kpi__etiqueta">Ventas reales</span>
                    <strong class="meta-kpi__valor" id="kpi-ventas">&mdash;</strong>
                </div>
            </div>
            <div class="meta-kpi">
                <div class="meta-kpi__icono"><i class='bx bx-trending-up'></i></div>
                <div class="meta-kpi__texto">
                    <span class="meta-kpi__etiqueta">Cumplimiento global</span>
                    <strong class="meta-kpi__valor" id="kpi-cumplimiento">&mdash;</strong>
                </div>
            </div>
            <div class="meta-kpi">
                <div class="meta-kpi__icono"><i class='bx bx-check-double'></i></div>
                <div class="meta-kpi__texto">
                    <span class="meta-kpi__etiqueta">Metas alcanzadas</span>
                    <strong class="meta-kpi__valor" id="kpi-logradas">&mdash;</strong>
                </div>
            </div>
        </div>

        <div class="meta-table-wrap" id="meta-tabla-wrap">
            <table class="meta-table">
                <thead>
                    <tr>
                        <th scope="col">Producto</th>
                        <th scope="col">Meta</th>
                        <th scope="col">Ventas reales</th>
                        <th scope="col">Cumplimiento</th>
                        <th scope="col">Estado</th>
                        <th scope="col">Acciones</th>
                    </tr>
                </thead>
                <tbody id="meta-tbody">
                    <tr><td colspan="6" class="meta-vacio">Cargando metas&hellip;</td></tr>
                </tbody>
            </table>
        </div>
    </div>
</section>

<section class="meta-panel seccion" id="historial-metas">
    <div class="seccion__header">
        <div class="seccion__icono"><i class='bx bx-history'></i></div>
        <span class="seccion__titulo">Historial de metas</span>
    </div>
    <div class="seccion__body">
        <div class="meta-historial" id="meta-historial" aria-live="polite">
            <p class="meta-vacio">Cargando historial&hellip;</p>
        </div>
    </div>
</section>

<!-- Modal para crear o editar metas (datos reales de catálogo) -->
<dialog class="meta-modal" id="modal-metas" aria-labelledby="modal-metas-titulo">
    <div class="modal-header">
        <button type="button" class="modal-close" id="btn-close-metas" aria-label="Cerrar">X</button>
        <h2 class="modal-title" id="modal-metas-titulo">Configurar metas</h2>
    </div>

    <form class="modal-content meta-modal-content" id="form-metas">
        <label class="meta-modal-fecha" for="meta-modal-fecha">
            <span>Fecha de las metas</span>
            <input type="date" id="meta-modal-fecha" name="fecha" required>
        </label>

        <p class="meta-modal-ayuda">
            Define la cantidad objetivo por producto. Solo se guardarán los valores mayores a 0.
        </p>

        <div class="meta-productos" id="meta-productos">
            <p class="meta-vacio">Cargando productos&hellip;</p>
        </div>

        <footer class="meta-modal-acciones">
            <button type="button" class="btn-ui btn-ui--ghost btn-ui--lg" id="btn-cancelar-metas">Cancelar</button>
            <button type="submit" class="btn-ui btn-ui--primary btn-ui--lg" id="btn-guardar-metas">Guardar metas</button>
        </footer>
    </form>
</dialog>

<!-- Confirmación de eliminación -->
<dialog class="warning-modal" id="modal-eliminar-meta" aria-labelledby="modal-eliminar-titulo">
    <header class="check-tittle warning">
        <div class="conteiner-icon warning">
            <i class='bx bx-error'></i>
        </div>
    </header>
    <section class="content-priority">
        <p class="description-priority" id="modal-eliminar-titulo">
            <strong>¿Eliminar esta meta?</strong><br>
            <span id="meta-eliminar-detalle"></span>
        </p>
        <div>
            <button type="button" class="cancelar-desactivar btn-ui btn-ui--ghost btn-ui--lg" id="cancelar-eliminar-meta">No, mantener</button>
            <button type="button" class="confirmar-desactivar btn-ui btn-ui--secondary btn-ui--lg" id="confirmar-eliminar-meta">Sí, eliminar</button>
        </div>
    </section>
</dialog>

import { useMemo, useState } from 'react';

function redondearArribaMil(valor) {
  const num = Number(valor) || 0;
  if (num <= 0) return 0;
  return Math.ceil(num / 1000) * 1000;
}

function formatearMoneda(valor) {
  return redondearArribaMil(valor).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function obtenerMesActual() {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}

function normalizarEstado(estado) {
  const limpio = String(estado || '').trim().toLowerCase();
  return limpio === 'entregado' ? 'entregado' : 'en preparacion';
}

function Clientes({ pedidos = [], onActualizarPedido, onBorrarPedido }) {
  const [busqueda, setBusqueda] = useState('');
  const [mesFiltro, setMesFiltro] = useState('todos');
  const [estadoFiltro, setEstadoFiltro] = useState('todos');
  const [cobroId, setCobroId] = useState(null);
  const [montoPago, setMontoPago] = useState('');

  const pedidosOrdenados = useMemo(() => {
    return [...pedidos].sort((a, b) => {
      const fechaA = String(a.fechaPedido || a.fechaEntrega || '');
      const fechaB = String(b.fechaPedido || b.fechaEntrega || '');
      return fechaB.localeCompare(fechaA);
    });
  }, [pedidos]);

  const mesesDisponibles = useMemo(() => {
    const setMeses = new Set([obtenerMesActual()]);
    pedidosOrdenados.forEach((p) => {
      const fechaRef = String(p.fechaPedido || p.fechaEntrega || '');
      if (fechaRef) setMeses.add(fechaRef.slice(0, 7));
    });
    return [...setMeses].sort().reverse();
  }, [pedidosOrdenados]);

  const queryNormalizada = busqueda.trim().toLowerCase();
  const buscandoEnTodoElHistorico = queryNormalizada.length > 0;

  const pedidosFiltrados = useMemo(() => {
    return pedidosOrdenados.filter((p) => {
      const estadoNorm = normalizarEstado(p.estado);
      const coincideEstado =
        estadoFiltro === 'todos' || estadoNorm === estadoFiltro;
      if (!coincideEstado) return false;

      if (buscandoEnTodoElHistorico) {
        return (
          String(p.clienteNombre || '').toLowerCase().includes(queryNormalizada) ||
          String(p.direccion || '').toLowerCase().includes(queryNormalizada) ||
          String(p.detalleTortas || '').toLowerCase().includes(queryNormalizada) ||
          String(p.telefono || '').toLowerCase().includes(queryNormalizada)
        );
      }

      const fechaRef = String(p.fechaPedido || p.fechaEntrega || '');
      const coincideMes =
        mesFiltro === 'todos' || fechaRef.slice(0, 7) === mesFiltro;
      return coincideMes;
    });
  }, [
    pedidosOrdenados,
    mesFiltro,
    estadoFiltro,
    queryNormalizada,
    buscandoEnTodoElHistorico,
  ]);

  const pedidosParaResumen = useMemo(() => {
    if (mesFiltro === 'todos') {
      return buscandoEnTodoElHistorico ? pedidosFiltrados : pedidosOrdenados;
    }
    return pedidosOrdenados.filter((p) => {
      const fechaRef = String(p.fechaPedido || p.fechaEntrega || '');
      return fechaRef.slice(0, 7) === mesFiltro;
    });
  }, [pedidosFiltrados, pedidosOrdenados, mesFiltro, buscandoEnTodoElHistorico]);

  const resumenMes = useMemo(() => {
    return pedidosParaResumen.reduce(
      (acc, p) => {
        const total = Number(p.totalVenta || 0);
        const costo = Number(p.costoEstimado || 0);
        acc.ventas += Number(p.cantidadVentas || 1);
        acc.totalVenta += total;
        acc.totalCosto += costo;
        acc.ganancia += total - costo;
        return acc;
      },
      { ventas: 0, totalVenta: 0, totalCosto: 0, ganancia: 0 }
    );
  }, [pedidosParaResumen]);

  function abrirCobro(p, saldo) {
    setCobroId(p.id);
    setMontoPago(String(saldo > 0 ? saldo : p.totalVenta || 0));
  }

  async function handleRegistrarPago(e, p) {
    e.preventDefault();
    const total = Number(p.totalVenta || 0);
    const senaActual = Number(p.senaEntregada || 0);
    const pagoIngresado = Math.max(0, Number(montoPago) || 0);
    const nuevaSena = Math.min(total, senaActual + pagoIngresado);

    await onActualizarPedido(p.id, {
      senaEntregada: nuevaSena,
      estado: nuevaSena >= total ? 'entregado' : 'en preparacion',
    });

    setCobroId(null);
    setMontoPago('');
  }

  const etiquetaResumen =
    mesFiltro === 'todos' ? 'del total' : `de ${mesFiltro}`;

  return (
    <div>
      <h2>Clientes</h2>

      <div className="form-fila">
        <input
          type="search"
          placeholder="Buscar cliente, dirección o torta..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select
          value={mesFiltro}
          onChange={(e) => setMesFiltro(e.target.value)}
          aria-label="Filtrar por mes"
        >
          <option value="todos">Todos los meses</option>
          {mesesDisponibles.map((m) => (
            <option key={m} value={m}>
              Mes: {m}
            </option>
          ))}
        </select>
        <select
          value={estadoFiltro}
          onChange={(e) => setEstadoFiltro(e.target.value)}
          aria-label="Filtrar por estado"
        >
          <option value="todos">Todos los estados</option>
          <option value="en preparacion">En preparacion</option>
          <option value="entregado">Entregado</option>
        </select>
      </div>

      {buscandoEnTodoElHistorico && (
        <div className="celda-sub" style={{ marginBottom: 10 }}>
          Mostrando todas las compras en el histórico para &ldquo;{busqueda.trim()}&rdquo; ({pedidosFiltrados.length}).
        </div>
      )}

      <div className="precio-grid">
        <div className="precio-campo">
          <span>Ventas {etiquetaResumen}</span>
          <strong>{resumenMes.ventas}</strong>
        </div>
        <div className="precio-campo">
          <span>Total ventas</span>
          <strong>${formatearMoneda(resumenMes.totalVenta)}</strong>
        </div>
        <div className="precio-campo">
          <span>Costo</span>
          <strong>${formatearMoneda(resumenMes.totalCosto)}</strong>
        </div>
        <div className="precio-campo">
          <span>Ganancia {etiquetaResumen}</span>
          <strong>${formatearMoneda(resumenMes.ganancia)}</strong>
        </div>
      </div>

      <div className="tabla-wrap">
        <table className="tabla-responsive clientes-tabla">
          <thead>
            <tr>
              <th>Cliente / Histórico</th>
              <th className="col-importe">Seña / Saldo</th>
              <th className="col-acciones">Estado</th>
            </tr>
          </thead>
          <tbody>
            {pedidosFiltrados.length === 0 ? (
              <tr>
                <td colSpan={3} className="app-cargando">
                  No hay pedidos para mostrar.
                </td>
              </tr>
            ) : (
              pedidosFiltrados.map((p) => {
                const total = Number(p.totalVenta || 0);
                const sena = Number(p.senaEntregada || 0);
                const saldo = Math.max(0, total - sena);
                const estaCobrando = cobroId === p.id;
                const estadoNorm = normalizarEstado(p.estado);
                const esEntregado = estadoNorm === 'entregado';
                const fechaMostrada = p.fechaPedido || p.fechaEntrega || 'Sin fecha';

                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                        <strong>{p.clienteNombre}</strong>
                      </div>
                      <div className="celda-sub">
                        Fecha: {fechaMostrada} · {p.cantidadVentas || 1} venta(s)
                      </div>
                      {p.detalleTortas && (
                        <div className="celda-sub">{p.detalleTortas}</div>
                      )}
                      {(p.telefono || p.direccion) && (
                        <div className="celda-sub">
                          {[p.telefono, p.direccion].filter(Boolean).join(' · ')}
                        </div>
                      )}

                      <div className="clientes-resumen-movil">
                        <span><strong>Total:</strong> ${formatearMoneda(total)}</span>
                        <span>Seña: {sena > 0 ? `$${formatearMoneda(sena)}` : 'No'}</span>
                        <span>Falta: ${formatearMoneda(saldo)}</span>
                      </div>

                      {estaCobrando && (
                        <form
                          onSubmit={(e) => handleRegistrarPago(e, p)}
                          className="form-fila"
                          style={{ marginTop: 8 }}
                        >
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={montoPago}
                            onChange={(e) => setMontoPago(e.target.value)}
                            placeholder="Monto a cobrar ($)"
                            required
                          />
                          <button type="submit" className="btn-accion-app">
                            Confirmar pago
                          </button>
                          <button
                            type="button"
                            className="btn-accion-app secundario"
                            onClick={() => setCobroId(null)}
                          >
                            Cancelar
                          </button>
                        </form>
                      )}
                    </td>

                    <td className="col-importe clientes-importe">
                      <div className="importe-linea">
                        <strong>Total: ${formatearMoneda(total)}</strong>
                      </div>
                      <div className="celda-sub">
                        Seña: {sena > 0 ? `$${formatearMoneda(sena)}` : 'No'}
                      </div>
                      <div className="celda-sub">
                        Falta: ${formatearMoneda(saldo)}
                      </div>
                    </td>

                    <td className="col-acciones clientes-acciones">
                      <div className="acciones-stack">
                        <span
                          className={`estado-pedido ${
                            esEntregado ? 'entregado' : 'en-preparacion'
                          }`}
                        >
                          {esEntregado ? 'Entregado' : 'En preparacion'}
                        </span>

                        {saldo > 0 ? (
                          <button
                            type="button"
                            className="btn-accion-app"
                            onClick={() => abrirCobro(p, saldo)}
                          >
                            Cancelar resto
                          </button>
                        ) : (
                          !esEntregado && (
                            <button
                              type="button"
                              className="btn-accion-app"
                              onClick={() =>
                                onActualizarPedido(p.id, { estado: 'entregado' })
                              }
                            >
                              Marcar entregado
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          className="btn-accion-app secundario"
                          onClick={() => onBorrarPedido(p.id)}
                        >
                          Borrar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Clientes;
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
  const [mesFiltro, setMesFiltro] = useState(obtenerMesActual);
  const [cobroId, setCobroId] = useState(null);
  const [montoPago, setMontoPago] = useState('');

  const pedidosOrdenados = useMemo(() => {
    return [...pedidos].sort((a, b) =>
      String(b.fechaPedido || '').localeCompare(String(a.fechaPedido || ''))
    );
  }, [pedidos]);

  const mesesDisponibles = useMemo(() => {
    const setMeses = new Set([obtenerMesActual()]);
    pedidosOrdenados.forEach((p) => {
      if (p.fechaPedido) setMeses.add(String(p.fechaPedido).slice(0, 7));
    });
    return [...setMeses].sort().reverse();
  }, [pedidosOrdenados]);

  const pedidosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return pedidosOrdenados.filter((p) => {
      const coincideTexto =
        !q ||
        String(p.clienteNombre || '').toLowerCase().includes(q) ||
        String(p.direccion || '').toLowerCase().includes(q) ||
        String(p.detalleTortas || '').toLowerCase().includes(q);

      if (q) return coincideTexto;

      const coincideMes =
        mesFiltro === 'todos' ||
        String(p.fechaPedido || '').slice(0, 7) === mesFiltro;
      return coincideMes;
    });
  }, [pedidosOrdenados, mesFiltro, busqueda]);

  const resumenMes = useMemo(() => {
    return pedidosFiltrados.reduce(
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
  }, [pedidosFiltrados]);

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
      </div>

      <div className="precio-grid">
        <div className="precio-campo">
          <span>Ventas del mes</span>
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
          <span>Ganancia del mes</span>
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

                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.clienteNombre}</strong>
                      <div className="celda-sub">
                        Fecha: {p.fechaPedido || 'Sin fecha'} ·{' '}
                        {p.cantidadVentas || 1} venta(s)
                      </div>
                      {p.detalleTortas && (
                        <div className="celda-sub">{p.detalleTortas}</div>
                      )}
                      {(p.telefono || p.direccion) && (
                        <div className="celda-sub">
                          {[p.telefono, p.direccion].filter(Boolean).join(' · ')}
                        </div>
                      )}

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
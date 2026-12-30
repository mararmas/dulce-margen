import { useState } from 'react';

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

function Presupuestos({
  presupuestos = [],
  onConfirmarPresupuesto,
  onRechazarPresupuesto,
  onBorrarPresupuesto,
}) {
  const [confirmandoId, setConfirmandoId] = useState(null);
  const [tieneSena, setTieneSena] = useState(true);
  const [montoSena, setMontoSena] = useState('');
  const [guardando, setGuardando] = useState(false);

  function abrirConfirmacion(p) {
    setConfirmandoId(p.id);
    setTieneSena(true);
    setMontoSena('');
  }

  async function handleConfirmar(e, p) {
    e.preventDefault();
    const senaFinal = tieneSena ? Math.max(0, Number(montoSena) || 0) : 0;
    setGuardando(true);
    try {
      await onConfirmarPresupuesto(p, senaFinal);
      setConfirmandoId(null);
      setMontoSena('');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <h2>Presupuestos</h2>

      <div className="tabla-wrap">
        <table className="tabla-responsive">
          <thead>
            <tr>
              <th>Cliente / Entrega</th>
              <th className="col-importe">Total / Costo</th>
              <th className="col-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {presupuestos.length === 0 ? (
              <tr>
                <td colSpan={3} className="app-cargando">
                  Todavía no hay presupuestos guardados desde Precio Final.
                </td>
              </tr>
            ) : (
              presupuestos.map((p) => {
                const estado = p.estado || 'pendiente';
                const estaConfirmando = confirmandoId === p.id;
                const numeroVisible = p.numeroPresupuesto || `PRES-${p.id}`;

                return (
                  <tr key={p.id}>
                    <td>
                      <div className="celda-sub">
                        <strong>{numeroVisible}</strong>
                      </div>
                      <strong>{p.clienteNombre || 'Sin nombre'}</strong>
                      <div className="celda-sub">
                        Entrega: {p.fechaEntrega || 'Sin fecha'} ·{' '}
                        {p.cantidadVentas || 1} torta(s)
                      </div>
                      {p.detalleTortas && (
                        <div className="celda-sub">{p.detalleTortas}</div>
                      )}
                      {(p.clienteTelefono || p.clienteDireccion) && (
                        <div className="celda-sub">
                          {[p.clienteTelefono, p.clienteDireccion]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                      <div className="celda-sub">
                        Estado:{' '}
                        <strong className={`estado-palabra estado-${estado}`}>
                          {estado}
                        </strong>
                      </div>

                      {estaConfirmando && (
                        <form
                          onSubmit={(e) => handleConfirmar(e, p)}
                          className="form-fila"
                          style={{ marginTop: 8 }}
                        >
                          <label className="celda-sub">
                            <input
                              type="checkbox"
                              checked={tieneSena}
                              onChange={(e) => {
                                setTieneSena(e.target.checked);
                                if (!e.target.checked) setMontoSena('0');
                              }}
                            />{' '}
                            ¿Entregó seña?
                          </label>
                          {tieneSena && (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Monto seña ($)"
                              value={montoSena}
                              onChange={(e) => setMontoSena(e.target.value)}
                              required
                            />
                          )}
                          <button type="submit" disabled={guardando}>
                            {guardando ? 'Guardando...' : 'Pasar a Clientes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmandoId(null)}
                          >
                            Cancelar
                          </button>
                        </form>
                      )}
                    </td>

                    <td className="col-importe">
                      <strong>${formatearMoneda(p.totalVenta)}</strong>
                      <div className="celda-sub">
                        Costo: ${formatearMoneda(p.costoEstimado)}
                      </div>
                    </td>

                    <td className="col-acciones">
                      <div className="acciones-stack">
                        {estado !== 'confirmado' && (
                          <button
                            type="button"
                            className="btn-agregar-torta"
                            onClick={() => abrirConfirmacion(p)}
                            style={{ whiteSpace: 'nowrap' }}
                          >
                            Confirmado
                          </button>
                        )}
                        {estado !== 'rechazado' && estado !== 'confirmado' && (
                          <button
                            type="button"
                            className="btn-agregar-torta"
                            onClick={() => onRechazarPresupuesto(p.id)}
                            style={{ whiteSpace: 'nowrap' }}
                          >
                            Rechazado
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onBorrarPresupuesto(p.id)}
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

export default Presupuestos;
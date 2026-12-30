import { useMemo } from 'react';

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

function Facturacion({ pedidos = [] }) {
  const resumenPorMes = useMemo(() => {
    const mapa = new Map();

    pedidos.forEach((p) => {
      const mes = String(p.fechaPedido || '').slice(0, 7) || 'Sin fecha';
      const actual = mapa.get(mes) || {
        mes,
        cantidadVentas: 0,
        totalVenta: 0,
        totalCosto: 0,
        ganancia: 0,
      };

      const venta = Number(p.totalVenta || 0);
      const costo = Number(p.costoEstimado || 0);

      actual.cantidadVentas += Number(p.cantidadVentas || 1);
      actual.totalVenta += venta;
      actual.totalCosto += costo;
      actual.ganancia += venta - costo;

      mapa.set(mes, actual);
    });

    return [...mapa.values()].sort((a, b) => b.mes.localeCompare(a.mes));
  }, [pedidos]);

  return (
    <div>
      <h2>Facturación</h2>

      <div className="tabla-wrap">
        <table className="tabla-responsive">
          <thead>
            <tr>
              <th>Mes</th>
              <th className="col-importe">Costos</th>
              <th className="col-importe">Ganancia</th>
            </tr>
          </thead>
          <tbody>
            {resumenPorMes.length === 0 ? (
              <tr>
                <td colSpan={3} className="app-cargando">
                  Todavía no hay ventas registradas para calcular facturación.
                </td>
              </tr>
            ) : (
              resumenPorMes.map((fila) => (
                <tr key={fila.mes}>
                  <td>
                    <strong>{fila.mes}</strong>
                    <div className="celda-sub">
                      {fila.cantidadVentas} venta(s) · Total: $
                      {formatearMoneda(fila.totalVenta)}
                    </div>
                  </td>
                  <td className="col-importe">
                    ${formatearMoneda(fila.totalCosto)}
                  </td>
                  <td className="col-importe">
                    <strong>${formatearMoneda(fila.ganancia)}</strong>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Facturacion;
import { useState } from 'react';

function PrecioFinal({ insumos, recetas }) {
  const listaTortas = [...new Set(recetas.map((r) => r.producto))];
  const [tortaElegida, setTortaElegida] = useState(listaTortas[0] || '');

  // Reglas de precio
  const [multiplicador, setMultiplicador] = useState(2);
  const [porcentajeExtra, setPorcentajeExtra] = useState(10);

  // Consumo eléctrico (horno / anafe)
  const [potenciaKw, setPotenciaKw] = useState(1.8); // Ej: 1.8 kW
  const [horasUso, setHorasUso] = useState(1); // Ej: 1 hora
  const [precioKwh, setPrecioKwh] = useState(150); // $/kWh (ajustable)

  const tortaActual = listaTortas.includes(tortaElegida)
    ? tortaElegida
    : listaTortas[0] || '';

  const ingredientes = recetas.filter((r) => r.producto === tortaActual);

  const costoIngredientes = ingredientes.reduce((suma, fila) => {
    const insumo = insumos.find((i) => i.id === fila.insumoId);
    const unitario = insumo && insumo.presentacion ? insumo.precio / insumo.presentacion : 0;
    return suma + unitario * fila.cantidad;
  }, 0);

  const costoEnergia =
    Number(potenciaKw) * Number(horasUso) * Number(precioKwh);

  const costoBase = costoIngredientes + costoEnergia;
  const conMultiplicador = costoBase * Number(multiplicador);
  const precioFinal = conMultiplicador * (1 + Number(porcentajeExtra) / 100);

  return (
    <div>
      <h2>Precio Final</h2>

      <div style={{ marginBottom: '16px' }}>
        <label>
          <strong>Elegir torta: </strong>
        </label>
        <select
          value={tortaActual}
          onChange={(e) => setTortaElegida(e.target.value)}
          style={{ width: '100%', maxWidth: '360px' }}
        >
          {listaTortas.map((torta) => (
            <option key={torta} value={torta}>
              {torta}
            </option>
          ))}
        </select>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>Multiplicador (ej: 2 = x2)</span>
          <input
            type="number"
            step="0.1"
            value={multiplicador}
            onChange={(e) => setMultiplicador(e.target.value)}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>Extra / Margen (%)</span>
          <input
            type="number"
            step="1"
            value={porcentajeExtra}
            onChange={(e) => setPorcentajeExtra(e.target.value)}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>Horno / Anafe (kW)</span>
          <input
            type="number"
            step="0.1"
            value={potenciaKw}
            onChange={(e) => setPotenciaKw(e.target.value)}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>Tiempo de uso (horas)</span>
          <input
            type="number"
            step="0.25"
            value={horasUso}
            onChange={(e) => setHorasUso(e.target.value)}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>Precio kWh ($)</span>
          <input
            type="number"
            step="1"
            value={precioKwh}
            onChange={(e) => setPrecioKwh(e.target.value)}
          />
        </label>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <table border="1" cellPadding="8" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            <tr>
              <td><strong>Ingredientes ({tortaActual || '—'})</strong></td>
              <td style={{ textAlign: 'right' }}>${costoIngredientes.toFixed(2)}</td>
            </tr>
            <tr>
              <td><strong>Horno / Anafe (kWh)</strong></td>
              <td style={{ textAlign: 'right' }}>${costoEnergia.toFixed(2)}</td>
            </tr>
            <tr>
              <td><strong>Costo base (ingredientes + energía)</strong></td>
              <td style={{ textAlign: 'right' }}>${costoBase.toFixed(2)}</td>
            </tr>
            <tr>
              <td><strong>Con multiplicador (x{multiplicador})</strong></td>
              <td style={{ textAlign: 'right' }}>${conMultiplicador.toFixed(2)}</td>
            </tr>
            <tr>
              <td><strong>Precio final (+{porcentajeExtra}%)</strong></td>
              <td style={{ textAlign: 'right' }}>
                <strong>${precioFinal.toFixed(2)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default PrecioFinal;
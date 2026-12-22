import { useState } from 'react';

function Recetas({
  insumos,
  recetas,
  setRecetas,
  onAgregarReceta,
  onEditarReceta,
  onBorrarReceta,
}) {
  const [tortaActiva, setTortaActiva] = useState('Cheesecake');
  const [nuevaTorta, setNuevaTorta] = useState('');
  const [insumoSeleccionado, setInsumoSeleccionado] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [guardando, setGuardando] = useState(false);

  const listaTortas = [...new Set(recetas.map((r) => r.producto))];
  if (tortaActiva && !listaTortas.includes(tortaActiva)) {
    listaTortas.push(tortaActiva);
  }

  const ingredientesDeLaTorta = recetas.filter((r) => r.producto === tortaActiva);

  const costoTotalTorta = ingredientesDeLaTorta.reduce((suma, fila) => {
    const insumo = insumos.find((i) => i.id === fila.insumoId);
    const precioUnitario =
      insumo && insumo.presentacion ? insumo.precio / insumo.presentacion : 0;
    return suma + precioUnitario * fila.cantidad;
  }, 0);

  const crearTorta = (e) => {
    e.preventDefault();
    const nombreLimpio = nuevaTorta.trim();
    if (!nombreLimpio) return;
    setTortaActiva(nombreLimpio);
    setNuevaTorta('');
  };

  const agregarIngredienteAReceta = async (e) => {
    e.preventDefault();
    if (!tortaActiva || !insumoSeleccionado || !cantidad || guardando) return;

    const nuevaFila = {
      id: Date.now(),
      producto: tortaActiva,
      insumoId: Number(insumoSeleccionado),
      cantidad: Number(cantidad),
    };

    setGuardando(true);
    try {
      if (onAgregarReceta) {
        await onAgregarReceta(nuevaFila);
      } else if (setRecetas) {
        setRecetas([...recetas, nuevaFila]);
      }
      setInsumoSeleccionado('');
      setCantidad('');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarDeReceta = async (id) => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (onBorrarReceta) {
        await onBorrarReceta(id);
      } else if (setRecetas) {
        setRecetas(recetas.filter((r) => r.id !== id));
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <h2>Recetas</h2>

      <div
        style={{
          display: 'flex',
          gap: '15px',
          marginBottom: '20px',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 220px' }}>
          <label>
            <strong>Ver receta de: </strong>
          </label>
          <select
            value={tortaActiva}
            onChange={(e) => setTortaActiva(e.target.value)}
            style={{ flex: 1 }}
          >
            {listaTortas.map((torta) => (
              <option key={torta} value={torta}>
                {torta}
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={crearTorta}
          style={{ display: 'flex', gap: '6px', flex: '1 1 240px', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            placeholder="Nueva torta (ej: Chocotorta)"
            value={nuevaTorta}
            onChange={(e) => setNuevaTorta(e.target.value)}
            style={{ flex: '1 1 160px' }}
          />
          <button type="submit" style={{ flex: '0 0 auto' }}>
            Crear
          </button>
        </form>
      </div>

      <h3>Receta seleccionada: {tortaActiva}</h3>

      <form
        onSubmit={agregarIngredienteAReceta}
        style={{ display: 'flex', gap: '8px', marginBottom: '15px', flexWrap: 'wrap' }}
      >
        <select
          value={insumoSeleccionado}
          onChange={(e) => setInsumoSeleccionado(e.target.value)}
          style={{ flex: '1 1 180px' }}
        >
          <option value="">Elegir ingrediente...</option>
          {insumos.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nombre}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Cantidad (g/ml/unid)"
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
          style={{ flex: '1 1 150px' }}
        />
        <button type="submit" disabled={guardando} style={{ flex: '1 1 160px' }}>
          Agregar a {tortaActiva}
        </button>
      </form>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <table
          border="1"
          cellPadding="8"
          style={{ width: '100%', minWidth: '520px', borderCollapse: 'collapse' }}
        >
          <thead>
            <tr>
              <th>Ingrediente</th>
              <th>Cantidad</th>
              <th>Precio unitario ($)</th>
              <th>Costo ($)</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            {ingredientesDeLaTorta.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center' }}>
                  Todavía no cargaste ingredientes para {tortaActiva}.
                </td>
              </tr>
            ) : (
              ingredientesDeLaTorta.map((fila) => {
                const insumo = insumos.find((i) => i.id === fila.insumoId);
                const precioUnitario =
                  insumo && insumo.presentacion ? insumo.precio / insumo.presentacion : 0;
                const costo = precioUnitario * fila.cantidad;

                return (
                  <tr key={fila.id}>
                    <td>{insumo ? insumo.nombre : 'Eliminado'}</td>
                    <td>{fila.cantidad}</td>
                    <td>${precioUnitario.toFixed(2)}</td>
                    <td>${costo.toFixed(2)}</td>
                    <td>
                      <button disabled={guardando} onClick={() => eliminarDeReceta(fila.id)}>
                        Borrar
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <h3 style={{ textAlign: 'right', marginTop: '15px' }}>
        Costo total de ingredientes: ${costoTotalTorta.toFixed(2)}
      </h3>
    </div>
  );
}

export default Recetas;
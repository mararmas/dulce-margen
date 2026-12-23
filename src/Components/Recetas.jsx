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

      <div className="recetas-cabecera">
        <div className="recetas-selector">
          <label>
            <strong>Ver receta de: </strong>
          </label>
          <select
            value={tortaActiva}
            onChange={(e) => setTortaActiva(e.target.value)}
          >
            {listaTortas.map((torta) => (
              <option key={torta} value={torta}>
                {torta}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={crearTorta} className="recetas-nueva-torta">
          <input
            type="text"
            placeholder="Nueva torta (ej: Chocotorta)"
            value={nuevaTorta}
            onChange={(e) => setNuevaTorta(e.target.value)}
          />
          <button type="submit">Crear</button>
        </form>
      </div>

      <h3>Receta seleccionada: {tortaActiva}</h3>

      <form onSubmit={agregarIngredienteAReceta} className="form-fila">
        <select
          value={insumoSeleccionado}
          onChange={(e) => setInsumoSeleccionado(e.target.value)}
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
        />
        <button type="submit" disabled={guardando}>
          Agregar a {tortaActiva}
        </button>
      </form>

      <div className="tabla-wrap">
        <table className="tabla-responsive">
          <thead>
            <tr>
              <th>Ingrediente</th>
              <th className="col-importe">Valores</th>
              <th className="col-acciones">Acción</th>
            </tr>
          </thead>
          <tbody>
            {ingredientesDeLaTorta.length === 0 ? (
              <tr>
                <td colSpan="3" style={{ textAlign: 'center' }}>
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
                    <td>
                      <div><strong>{insumo ? insumo.nombre : 'Eliminado'}</strong></div>
                      <div className="celda-sub">Cant.: {fila.cantidad}</div>
                    </td>
                    <td className="col-importe">
                      <div><strong>${costo.toFixed(2)}</strong></div>
                      <div className="celda-sub">Unit.: ${precioUnitario.toFixed(2)}</div>
                    </td>
                    <td className="col-acciones">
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

      <h3 className="recetas-total">
        Costo total de ingredientes: ${costoTotalTorta.toFixed(2)}
      </h3>
    </div>
  );
}

export default Recetas;
import { useState } from 'react';

function ListaPreciosInsumos({
  insumos,
  setInsumos,
  onAgregarInsumo,
  onEditarInsumo,
  onBorrarInsumo,
}) {
  const [nombreInsumo, setNombreInsumo] = useState('');
  const [presentacion, setPresentacion] = useState('');
  const [precio, setPrecio] = useState('');
  const [editandoId, setEditandoId] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const guardarInsumo = async (e) => {
    e.preventDefault();
    if (!nombreInsumo || !presentacion || !precio || guardando) return;

    const presentacionNum = Number(presentacion);
    const precioNum = Number(precio);

    setGuardando(true);
    try {
      if (editandoId) {
        const campos = {
          nombre: nombreInsumo,
          presentacion: presentacionNum,
          precio: precioNum,
        };

        if (onEditarInsumo) {
          await onEditarInsumo(editandoId, campos);
        } else if (setInsumos) {
          setInsumos(
            insumos.map((item) =>
              item.id === editandoId ? { ...item, ...campos } : item
            )
          );
        }
        setEditandoId(null);
      } else {
        const nuevo = {
          id: Date.now(),
          nombre: nombreInsumo,
          presentacion: presentacionNum,
          precio: precioNum,
        };

        if (onAgregarInsumo) {
          await onAgregarInsumo(nuevo);
        } else if (setInsumos) {
          setInsumos([...insumos, nuevo]);
        }
      }

      setNombreInsumo('');
      setPresentacion('');
      setPrecio('');
    } finally {
      setGuardando(false);
    }
  };

  const iniciarEdicion = (item) => {
    setEditandoId(item.id);
    setNombreInsumo(item.nombre);
    setPresentacion(item.presentacion);
    setPrecio(item.precio);
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setNombreInsumo('');
    setPresentacion('');
    setPrecio('');
  };

  const eliminarInsumo = async (id) => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (onBorrarInsumo) {
        await onBorrarInsumo(id);
      } else if (setInsumos) {
        setInsumos(insumos.filter((item) => item.id !== id));
      }
      if (editandoId === id) cancelarEdicion();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <h2>Insumos (Lista de precios)</h2>

      <form onSubmit={guardarInsumo} className="form-fila">
        <input
          type="text"
          placeholder="Insumo (ej: Manteca)"
          value={nombreInsumo}
          onChange={(e) => setNombreInsumo(e.target.value)}
        />
        <input
          type="number"
          placeholder="Presentación (g/ml/unid)"
          value={presentacion}
          onChange={(e) => setPresentacion(e.target.value)}
        />
        <input
          type="number"
          placeholder="Precio total ($)"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
        />
        <button type="submit" disabled={guardando}>
          {editandoId ? 'Guardar cambios' : 'Agregar Insumo'}
        </button>
        {editandoId && (
          <button type="button" onClick={cancelarEdicion}>
            Cancelar
          </button>
        )}
      </form>

      <div className="tabla-wrap">
        <table className="tabla-responsive">
          <thead>
            <tr>
              <th>Insumo</th>
              <th className="col-importe">Precios</th>
              <th className="col-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {insumos.map((item) => {
              const unitario = item.presentacion
                ? (item.precio / item.presentacion).toFixed(2)
                : '0.00';

              return (
                <tr key={item.id}>
                  <td>
                    <div><strong>{item.nombre}</strong></div>
                    <div className="celda-sub">Pres.: {item.presentacion}</div>
                  </td>
                  <td className="col-importe">
                    <div><strong>${item.precio}</strong></div>
                    <div className="celda-sub">Unit.: ${unitario}</div>
                  </td>
                  <td className="col-acciones">
                    <div className="acciones-stack">
                      <button onClick={() => iniciarEdicion(item)}>Editar</button>
                      <button disabled={guardando} onClick={() => eliminarInsumo(item.id)}>
                        Borrar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ListaPreciosInsumos;
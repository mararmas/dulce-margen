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

      <form
        onSubmit={guardarInsumo}
        style={{ display: 'flex', gap: '8px', marginBottom: '15px', flexWrap: 'wrap' }}
      >
        <input
          type="text"
          placeholder="Insumo (ej: Manteca)"
          value={nombreInsumo}
          onChange={(e) => setNombreInsumo(e.target.value)}
          style={{ flex: '1 1 160px' }}
        />
        <input
          type="number"
          placeholder="Presentación (g/ml/unid)"
          value={presentacion}
          onChange={(e) => setPresentacion(e.target.value)}
          style={{ flex: '1 1 160px' }}
        />
        <input
          type="number"
          placeholder="Precio total ($)"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
          style={{ flex: '1 1 160px' }}
        />
        <button type="submit" disabled={guardando} style={{ flex: '1 1 140px' }}>
          {editandoId ? 'Guardar cambios' : 'Agregar Insumo'}
        </button>
        {editandoId && (
          <button type="button" onClick={cancelarEdicion} style={{ flex: '0 0 auto' }}>
            Cancelar
          </button>
        )}
      </form>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <table
          border="1"
          cellPadding="8"
          style={{ width: '100%', minWidth: '520px', borderCollapse: 'collapse' }}
        >
          <thead>
            <tr>
              <th>Insumo</th>
              <th>Presentación</th>
              <th>Precio ($)</th>
              <th>Precio unitario ($)</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {insumos.map((item) => (
              <tr key={item.id}>
                <td>{item.nombre}</td>
                <td>{item.presentacion}</td>
                <td>${item.precio}</td>
                <td>${(item.precio / item.presentacion).toFixed(2)}</td>
                <td style={{ display: 'flex', gap: '6px' }}>
                  <button onClick={() => iniciarEdicion(item)}>Editar</button>
                  <button disabled={guardando} onClick={() => eliminarInsumo(item.id)}>
                    Borrar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ListaPreciosInsumos;
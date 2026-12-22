function BarraInferior({ pestana, setPestana }) {
  const estiloBoton = (activa) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    padding: '10px 0',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: activa ? 'bold' : 'normal',
    color: activa ? '#d63384' : '#666',
    borderTop: activa ? '3px solid #d63384' : '3px solid transparent',
  });

  return (
    <nav
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#ffffff',
        borderTop: '1px solid #e0e0e0',
        boxShadow: '0 -2px 10px rgba(0, 0, 0, 0.08)',
        display: 'flex',
        justifyContent: 'space-around',
        zIndex: 1000,
      }}
    >
      <button onClick={() => setPestana('precios')} style={estiloBoton(pestana === 'precios')}>
        <span style={{ fontSize: '20px' }}>🛒</span>
        <span>Insumos</span>
      </button>

      <button onClick={() => setPestana('recetas')} style={estiloBoton(pestana === 'recetas')}>
        <span style={{ fontSize: '20px' }}>🍰</span>
        <span>Recetas</span>
      </button>

      <button onClick={() => setPestana('final')} style={estiloBoton(pestana === 'final')}>
        <span style={{ fontSize: '20px' }}>💰</span>
        <span>Precio Final</span>
      </button>
    </nav>
  );
}

export default BarraInferior;
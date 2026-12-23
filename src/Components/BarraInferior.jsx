function BarraInferior({ pestana, setPestana }) {
  return (
    <nav className="barra-inferior">
      <button
        onClick={() => setPestana('precios')}
        className={`barra-btn ${pestana === 'precios' ? 'activa' : ''}`}
      >
        <span className="barra-icono">🛒</span>
        <span>Insumos</span>
      </button>

      <button
        onClick={() => setPestana('recetas')}
        className={`barra-btn ${pestana === 'recetas' ? 'activa' : ''}`}
      >
        <span className="barra-icono">🍰</span>
        <span>Recetas</span>
      </button>

      <button
        onClick={() => setPestana('final')}
        className={`barra-btn ${pestana === 'final' ? 'activa' : ''}`}
      >
        <span className="barra-icono">💰</span>
        <span>Precio Final</span>
      </button>
    </nav>
  );
}

export default BarraInferior;
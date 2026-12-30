function BarraInferior({ pestana, setPestana }) {
  return (
    <nav className="barra-inferior">
      <button
        type="button"
        onClick={() => setPestana('precios')}
        className={`barra-btn ${pestana === 'precios' ? 'activa' : ''}`}
      >
        <span className="barra-icono">🛒</span>
        <span>Insumos</span>
      </button>

      <button
        type="button"
        onClick={() => setPestana('recetas')}
        className={`barra-btn ${pestana === 'recetas' ? 'activa' : ''}`}
      >
        <span className="barra-icono">🍰</span>
        <span>Recetas</span>
      </button>

      <button
        type="button"
        onClick={() => setPestana('final')}
        className={`barra-btn ${pestana === 'final' ? 'activa' : ''}`}
      >
        <span className="barra-icono">💰</span>
        <span>Enviar Presupuesto</span>
      </button>

      <button
        type="button"
        onClick={() => setPestana('presupuestos')}
        className={`barra-btn ${pestana === 'presupuestos' ? 'activa' : ''}`}
      >
        <span className="barra-icono">📄</span>
        <span>Presupuestos</span>
      </button>

      <button
        type="button"
        onClick={() => setPestana('clientes')}
        className={`barra-btn ${pestana === 'clientes' ? 'activa' : ''}`}
      >
        <span className="barra-icono">👥</span>
        <span>Clientes</span>
      </button>

      <button
        type="button"
        onClick={() => setPestana('facturacion')}
        className={`barra-btn ${pestana === 'facturacion' ? 'activa' : ''}`}
      >
        <span className="barra-icono">📊</span>
        <span>Facturación</span>
      </button>
    </nav>
  );
}

export default BarraInferior;
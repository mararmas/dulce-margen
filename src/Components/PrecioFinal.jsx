import { useRef, useState } from 'react';
import { descargarPresupuestoPdf } from '../utils/presupuestoPdf';
import { usePersistedState } from '../hooks/usePersistedState';
import logoPatisserie from '../assets/logoPatisserie.png';
import { imagenUrlADataUrl } from '../utils/imagenADataUrl';

function calcularCostoIngredientes(torta, recetas, insumos) {
  const ingredientes = recetas.filter((r) => r.producto === torta);
  return ingredientes.reduce((suma, fila) => {
    const insumo = insumos.find((i) => i.id === fila.insumoId);
    const unitario =
      insumo && insumo.presentacion ? insumo.precio / insumo.presentacion : 0;
    return suma + unitario * fila.cantidad;
  }, 0);
}

function PrecioFinal({ insumos, recetas, userId = 'anon' }) {
  const listaTortas = [...new Set(recetas.map((r) => r.producto))];
  const prefix = `dulce_margen:${userId}:precio_final`;

  const [tortaElegida, setTortaElegida] = usePersistedState(
    `${prefix}:torta_elegida`,
    listaTortas[0] || ''
  );
  const [cantidadAgregar, setCantidadAgregar] = useState(1);
  const [itemsPresupuesto, setItemsPresupuesto] = usePersistedState(
    `${prefix}:items`,
    []
  );

  // Reglas de precio (persistidas)
  const [multiplicador, setMultiplicador] = usePersistedState(
    `${prefix}:multiplicador`,
    2
  );
  const [porcentajeExtra, setPorcentajeExtra] = usePersistedState(
    `${prefix}:porcentaje_extra`,
    10
  );

  // Consumo eléctrico (horno / anafe) (persistidos)
  const [potenciaKw, setPotenciaKw] = usePersistedState(
    `${prefix}:potencia_kw`,
    1.8
  );
  const [horasUso, setHorasUso] = usePersistedState(
    `${prefix}:horas_uso`,
    1
  );
  const [precioKwh, setPrecioKwh] = usePersistedState(
    `${prefix}:precio_kwh`,
    150
  );

  const [enviando, setEnviando] = useState(false);
  const [estadoEnvio, setEstadoEnvio] = useState('');
  const bloqueandoRef = useRef(false);

  const tortaActual = listaTortas.includes(tortaElegida)
    ? tortaElegida
    : listaTortas[0] || '';

  const tieneItems = itemsPresupuesto.length > 0;
  const totalUnidades = itemsPresupuesto.reduce(
    (acc, item) => acc + item.cantidad,
    0
  );

  const factorPrecio =
    Number(multiplicador) * (1 + Number(porcentajeExtra) / 100);
  const costoEnergia =
    Number(potenciaKw) * Number(horasUso) * Number(precioKwh);

  function calcularPrecioUnitarioTorta(torta) {
    const costoIng = calcularCostoIngredientes(torta, recetas, insumos);
    return (costoIng + costoEnergia) * factorPrecio;
  }

  const itemsDetallados = tieneItems
    ? itemsPresupuesto.map((item) => {
        const costoIngUnitario = calcularCostoIngredientes(
          item.torta,
          recetas,
          insumos
        );
        const precioUnitario = (costoIngUnitario + costoEnergia) * factorPrecio;
        const subtotal = precioUnitario * item.cantidad;
        return {
          torta: item.torta,
          cantidad: item.cantidad,
          costoIngredientes: costoIngUnitario * item.cantidad,
          precioUnitario,
          subtotal,
        };
      })
    : tortaActual
      ? [
          {
            torta: tortaActual,
            cantidad: 1,
            costoIngredientes: calcularCostoIngredientes(
              tortaActual,
              recetas,
              insumos
            ),
            precioUnitario: calcularPrecioUnitarioTorta(tortaActual),
            subtotal: calcularPrecioUnitarioTorta(tortaActual),
          },
        ]
      : [];

  const costoIngredientes = itemsDetallados.reduce(
    (suma, item) => suma + item.costoIngredientes,
    0
  );
  const costoBase = costoIngredientes + costoEnergia;
  const conMultiplicador = costoBase * Number(multiplicador);
  const precioFinal = tieneItems
    ? itemsDetallados.reduce((suma, item) => suma + item.subtotal, 0)
    : conMultiplicador * (1 + Number(porcentajeExtra) / 100);

  function handleAgregarTorta() {
    if (!tortaActual) return;
    const cant = Math.max(1, Number(cantidadAgregar) || 1);

    setItemsPresupuesto((prev) => {
      const idx = prev.findIndex((item) => item.torta === tortaActual);
      if (idx >= 0) {
        const copia = [...prev];
        copia[idx] = { ...copia[idx], cantidad: copia[idx].cantidad + cant };
        return copia;
      }
      return [...prev, { torta: tortaActual, cantidad: cant }];
    });
    setCantidadAgregar(1);
  }

  function handleCambiarCantidad(torta, delta) {
    setItemsPresupuesto((prev) =>
      prev
        .map((item) =>
          item.torta === torta
            ? { ...item, cantidad: item.cantidad + delta }
            : item
        )
        .filter((item) => item.cantidad > 0)
    );
  }

  function handleQuitarTorta(torta) {
    setItemsPresupuesto((prev) => prev.filter((item) => item.torta !== torta));
  }

  async function handleEnviarPresupuesto() {
    if (itemsDetallados.length === 0 || bloqueandoRef.current) return;
    bloqueandoRef.current = true;
    setEnviando(true);
    setEstadoEnvio('');

    try {
      let logoDataUrl = '';
      try {
        logoDataUrl = await imagenUrlADataUrl(logoPatisserie);
      } catch {
        logoDataUrl = '';
      }

      const marca = {
        instagram: '@mmepatisseriebymeri',
        telefono: '11 7112-7334',
        logoDataUrl,
        logoFormato: 'PNG',
      };

      const etiquetaResumen = tieneItems
        ? `${totalUnidades}-tortas`
        : tortaActual;

      const pdfBlob = await descargarPresupuestoPdf({
        torta: tieneItems ? `${totalUnidades} tortas` : tortaActual,
        items: itemsDetallados,
        reglas: {
          multiplicador: Number(multiplicador),
          porcentajeExtra: Number(porcentajeExtra),
          costoEnergia,
          costoBase,
          conMultiplicador,
        },
        precioFinal,
        marca,
        devolverBlob: true,
      });

      if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
        throw new Error('PDF vacío');
      }

      const nombreSlug = etiquetaResumen
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const nombreArchivo = `presupuesto-${nombreSlug || 'patisserie'}.pdf`;
      const archivoPdf = new File([pdfBlob], nombreArchivo, {
        type: 'application/pdf',
      });

      if (navigator.canShare && navigator.canShare({ files: [archivoPdf] })) {
        await navigator.share({
          files: [archivoPdf],
        });
        setEstadoEnvio('Listo para compartir.');
        return;
      }

      const url = URL.createObjectURL(archivoPdf);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombreArchivo;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(url);
      setEstadoEnvio('PDF descargado para adjuntar en WhatsApp o correo.');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setEstadoEnvio('No se pudo preparar el presupuesto.');
      }
    } finally {
      setEnviando(false);
      bloqueandoRef.current = false;
    }
  }

  return (
    <div>
      <h2>Precio Final</h2>

      <div className="precio-selector-top">
        <label htmlFor="select-torta-precio" className="precio-selector-label">
          <strong>Elegir torta:</strong>
        </label>
        <div className="precio-selector-controls">
          <select
            id="select-torta-precio"
            value={tortaActual}
            onChange={(e) => setTortaElegida(e.target.value)}
          >
            {listaTortas.map((torta) => (
              <option key={torta} value={torta}>
                {torta}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            autoComplete="off"
            data-lpignore="true"
            data-form-type="other"
            name="cant_unidades_torta_x"
            className="precio-cantidad-input"
            value={cantidadAgregar}
            onChange={(e) => setCantidadAgregar(e.target.value)}
            aria-label="Cantidad de tortas"
          />

          <button
            type="button"
            className="btn-agregar-torta"
            onClick={handleAgregarTorta}
            disabled={!tortaActual}
          >
            + Agregar torta
          </button>
        </div>
      </div>

      {tieneItems && (
        <div className="presupuesto-seleccionadas">
          <div className="presupuesto-seleccionadas-titulo">
            Tortas seleccionadas ({totalUnidades})
          </div>
          <div className="tabla-wrap">
            <table className="tabla-resumen">
              <tbody>
                {itemsDetallados.map((item) => (
                  <tr key={item.torta}>
                    <td>
                      <strong>{item.torta}</strong>
                      <div className="celda-sub">
                        {item.cantidad} x ${item.precioUnitario.toFixed(2)} c/u
                      </div>
                    </td>
                    <td>
                      <strong>${item.subtotal.toFixed(2)}</strong>
                    </td>
                    <td className="item-acciones-cell">
                      <button
                        type="button"
                        className="btn-qty"
                        onClick={() => handleCambiarCantidad(item.torta, -1)}
                      >
                        -
                      </button>
                      <button
                        type="button"
                        className="btn-qty"
                        onClick={() => handleCambiarCantidad(item.torta, 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="btn-quitar"
                        onClick={() => handleQuitarTorta(item.torta)}
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="precio-grid">
        <label className="precio-campo">
          <span>Multiplicador (ej: 2 = x2)</span>
          <input
            type="number"
            step="0.1"
            value={multiplicador}
            onChange={(e) => setMultiplicador(e.target.value)}
          />
        </label>

        <label className="precio-campo">
          <span>Extra / Margen (%)</span>
          <input
            type="number"
            step="1"
            value={porcentajeExtra}
            onChange={(e) => setPorcentajeExtra(e.target.value)}
          />
        </label>

        <label className="precio-campo">
          <span>Horno / Anafe (kW)</span>
          <input
            type="number"
            step="0.1"
            value={potenciaKw}
            onChange={(e) => setPotenciaKw(e.target.value)}
          />
        </label>

        <label className="precio-campo">
          <span>Tiempo de uso (horas)</span>
          <input
            type="number"
            step="0.25"
            value={horasUso}
            onChange={(e) => setHorasUso(e.target.value)}
          />
        </label>

        <label className="precio-campo">
          <span>Precio kWh ($)</span>
          <input
            type="number"
            step="1"
            value={precioKwh}
            onChange={(e) => setPrecioKwh(e.target.value)}
          />
        </label>
      </div>

      <div className="tabla-wrap">
        <table className="tabla-resumen">
          <tbody>
            {itemsDetallados.map((item) => (
              <tr key={`resumen-${item.torta}`}>
                <td>
                  <strong>
                    {item.torta} (x{item.cantidad})
                  </strong>
                  <div className="celda-sub">
                    Unitario: ${item.precioUnitario.toFixed(2)}
                  </div>
                </td>
                <td>${item.subtotal.toFixed(2)}</td>
              </tr>
            ))}
            <tr>
              <td>
                <strong>Precio total</strong>
              </td>
              <td>
                <strong>${precioFinal.toFixed(2)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <button
        type="button"
        className="btn-pdf-presupuesto"
        disabled={itemsDetallados.length === 0 || enviando}
        onClick={handleEnviarPresupuesto}
      >
        {enviando ? 'Preparando...' : 'Enviar presupuesto'}
      </button>

      {estadoEnvio && <p className="app-cargando">{estadoEnvio}</p>}
    </div>
  );
}

export default PrecioFinal;
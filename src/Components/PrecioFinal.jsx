import { useEffect, useRef, useState } from 'react';
import { descargarPresupuestoPdf } from '../utils/presupuestoPdf';
import { usePersistedState } from '../hooks/usePersistedState';
import logoPatisserie from '../assets/logoPatisserie.png';
import { imagenUrlADataUrl } from '../utils/imagenADataUrl';

function redondearArribaMil(valor) {
  const num = Number(valor) || 0;
  if (num <= 0) return 0;
  return Math.ceil(num / 1000) * 1000;
}

function formatearMonedaAr(valor) {
  const redondeado = redondearArribaMil(valor);
  return redondeado.toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatearMonedaExactaAr(valor) {
  const num = Number(valor) || 0;
  return num.toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatearTelefonoAr(valor) {
  const d = String(valor || '').replace(/\D/g, '').slice(0, 10);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `${d.slice(0, 2)} ${d.slice(2)}`;
  return `${d.slice(0, 2)} ${d.slice(2, 6)}-${d.slice(6)}`;
}

function capitalizarPalabras(valor) {
  return String(valor || '').replace(
    /(^|\s)([a-zA-ZáéíóúüñÁÉÍÓÚÜÑ])/g,
    (match, sep, letra) => `${sep}${letra.toUpperCase()}`
  );
}

function calcularCostoIngredientes(torta, recetas, insumos) {
  const ingredientes = recetas.filter((r) => r.producto === torta);
  return ingredientes.reduce((suma, fila) => {
    const insumo = insumos.find((i) => i.id === fila.insumoId);
    const unitario =
      insumo && insumo.presentacion ? insumo.precio / insumo.presentacion : 0;
    return suma + unitario * fila.cantidad;
  }, 0);
}

function generarNumeroPresupuesto(presupuestosExistentes = []) {
  const anio = new Date().getFullYear();
  const prefijo = `Presupuesto-${anio}-`;

  const maxCorrelativo = presupuestosExistentes.reduce((max, p) => {
    const num = String(p?.numeroPresupuesto || p?.numero_presupuesto || '');
    if (!num.startsWith(prefijo)) return max;
    const parte = Number(num.slice(prefijo.length));
    return Number.isFinite(parte) && parte > max ? parte : max;
  }, 0);

  return `${prefijo}${String(maxCorrelativo + 1).padStart(4, '0')}`;
}

function PrecioFinal({
  insumos,
  recetas,
  presupuestos = [],
  userId = 'anon',
  onGuardarPresupuesto,
}) {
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

  // Datos del cliente y entrega (persistidos)
  const [clienteNombre, setClienteNombre] = usePersistedState(
    `${prefix}:cliente_nombre`,
    ''
  );
  const [clienteTelefono, setClienteTelefono] = usePersistedState(
    `${prefix}:cliente_telefono`,
    ''
  );
  const [clienteDireccion, setClienteDireccion] = usePersistedState(
    `${prefix}:cliente_direccion`,
    ''
  );
  const [fechaEntrega, setFechaEntrega] = usePersistedState(
    `${prefix}:fecha_entrega`,
    ''
  );

  // Reglas de precio
  const [manoDeObraHora, setManoDeObraHora] = usePersistedState(
    `${prefix}:mano_de_obra_hora`,
    8000
  );
  const [packaging, setPackaging] = usePersistedState(
    `${prefix}:packaging`,
    2500
  );
  // Forzado en 40 (editable en el input, sin ser pisado por localStorage viejo)
  const [porcentajeExtra, setPorcentajeExtra] = useState(40);

  // Consumo eléctrico (horno / anafe)
  const [potenciaKw, setPotenciaKw] = usePersistedState(
    `${prefix}:potencia_kw`,
    1.8
  );
  // Forzado en 1 al actualizar/montar (editable en el input)
  const [horasUso, setHorasUso] = useState(1);
  // Forzado en 220 (editable en el input, sin ser pisado por localStorage viejo)
  const [precioKwh, setPrecioKwh] = useState(220);

  useEffect(() => {
    try {
      const clavesAEliminar = [
        `${prefix}:horas_uso`,
        `${prefix}:precio_kwh`,
        `${prefix}:precio_kwh_v2`,
        `${prefix}:porcentaje_extra`,
        `${prefix}:porcentaje_extra_v2`,
        `${prefix}:porcentaje_extra_v3`,
      ];
      clavesAEliminar.forEach((clave) => window.localStorage.removeItem(clave));
    } catch {
      // Ignorar errores de acceso a localStorage
    }
  }, [prefix]);

  const [enviando, setEnviando] = useState(false);
  const [estadoEnvio, setEstadoEnvio] = useState('');
  const [ultimoNumero, setUltimoNumero] = useState('');
  const [formularioKey, setFormularioKey] = useState(0);
  const bloqueandoRef = useRef(false);

  const tortaActual = listaTortas.includes(tortaElegida)
    ? tortaElegida
    : listaTortas[0] || '';

  const tieneItems = itemsPresupuesto.length > 0;
  const totalUnidades = itemsPresupuesto.reduce(
    (acc, item) => acc + item.cantidad,
    0
  );

  const horasNum = Math.max(0, Number(horasUso) || 0);
  const valorHoraNum = Math.max(0, Number(manoDeObraHora) || 0);
  const packagingUnitarioNum = Math.max(0, Number(packaging) || 0);
  const factorExtra = 1 + (Number(porcentajeExtra) || 0) / 100;

  // Electricidad (por tanda / presupuesto)
  const costoEnergia =
    Math.max(0, Number(potenciaKw) || 0) *
    horasNum *
    Math.max(0, Number(precioKwh) || 0);

  // Mano de obra: total de horas del lote (ej: 3 horas para 4 tortas)
  const costoManoObraTotal = horasNum * valorHoraNum;

  // Packaging: se suma por cada torta, sin redondear
  const costoPackagingTotal = packagingUnitarioNum * totalUnidades;

  // Prorrateo del tiempo de uso (mano de obra + electricidad) por cada torta
  const manoObraUnitaria =
    totalUnidades > 0 ? costoManoObraTotal / totalUnidades : 0;
  const energiaUnitaria = totalUnidades > 0 ? costoEnergia / totalUnidades : 0;

  const itemsDetallados = itemsPresupuesto.map((item) => {
    const costoIngUnitario = calcularCostoIngredientes(
      item.torta,
      recetas,
      insumos
    );
    const costoBaseUnitario =
      costoIngUnitario +
      packagingUnitarioNum +
      manoObraUnitaria +
      energiaUnitaria;
    const precioUnitario = redondearArribaMil(costoBaseUnitario * factorExtra);
    const subtotal = precioUnitario * item.cantidad;

    return {
      torta: item.torta,
      cantidad: item.cantidad,
      costoIngredientes: costoIngUnitario * item.cantidad,
      packagingSubtotal: packagingUnitarioNum * item.cantidad,
      manoObraSubtotal: manoObraUnitaria * item.cantidad,
      energiaSubtotal: energiaUnitaria * item.cantidad,
      precioUnitario,
      subtotal,
    };
  });

  const costoIngredientes = itemsDetallados.reduce(
    (suma, item) => suma + item.costoIngredientes,
    0
  );
  const subtotalTortasConExtra = itemsDetallados.reduce(
    (suma, item) => suma + item.subtotal,
    0
  );

  const costoEstimadoTotal =
    costoIngredientes +
    costoPackagingTotal +
    costoEnergia +
    costoManoObraTotal;

  const costoBase = costoEstimadoTotal;
  const conManoObra = costoIngredientes + costoManoObraTotal;
  const precioFinal = subtotalTortasConExtra;

  const numeroSiguiente = generarNumeroPresupuesto(presupuestos);

  function limpiarFormularioPresupuesto() {
    setClienteNombre('');
    setClienteTelefono('');
    setClienteDireccion('');
    setFechaEntrega('');
    setItemsPresupuesto([]);
    setCantidadAgregar(1);
    setTortaElegida(listaTortas[0] || '');
    setPorcentajeExtra(40);
    setHorasUso(1);
    setPrecioKwh(220);
    setFormularioKey((k) => k + 1);
  }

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
      let numeroPresupuesto = generarNumeroPresupuesto(presupuestos);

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

      const cliente = {
        nombre: capitalizarPalabras(clienteNombre.trim()),
        telefono: clienteTelefono.trim(),
        direccion: capitalizarPalabras(clienteDireccion.trim()),
        fechaEntrega: fechaEntrega || '',
      };

      const etiquetaResumen = `${totalUnidades}-tortas`;

      if (typeof onGuardarPresupuesto === 'function') {
        const detalleTortas = itemsDetallados
          .map((item) => `${item.cantidad}x ${item.torta}`)
          .join(', ');

        const guardado = await onGuardarPresupuesto({
          numeroPresupuesto,
          clienteNombre: cliente.nombre || 'Cliente sin nombre',
          clienteTelefono: cliente.telefono,
          clienteDireccion: cliente.direccion,
          fechaEntrega: cliente.fechaEntrega || null,
          detalleTortas,
          cantidadVentas: totalUnidades,
          totalVenta: redondearArribaMil(precioFinal),
          costoEstimado: redondearArribaMil(costoEstimadoTotal),
          estado: 'pendiente',
        });

        if (guardado?.numeroPresupuesto) {
          numeroPresupuesto = guardado.numeroPresupuesto;
        }
      }

      const pdfBlob = await descargarPresupuestoPdf({
        numeroPresupuesto,
        torta: `${totalUnidades} tortas`,
        items: itemsDetallados,
        cliente,
        reglas: {
          manoDeObraHora: valorHoraNum,
          costoManoObraTotal,
          packaging: packagingUnitarioNum,
          costoPackagingTotal,
          porcentajeExtra: Number(porcentajeExtra),
          costoEnergia,
          costoBase,
          conMultiplicador: conManoObra,
        },
        precioFinal,
        marca,
        devolverBlob: true,
      });

      if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
        throw new Error('PDF vacío');
      }

      setUltimoNumero(numeroPresupuesto);

      const nombreSlug = etiquetaResumen
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const nombreArchivo = `presupuesto-${numeroPresupuesto.toLowerCase()}-${nombreSlug || 'patisserie'}.pdf`;
      const archivoPdf = new File([pdfBlob], nombreArchivo, {
        type: 'application/pdf',
      });

      if (navigator.canShare && navigator.canShare({ files: [archivoPdf] })) {
        await navigator.share({
          files: [archivoPdf],
        });
        limpiarFormularioPresupuesto();
        setEstadoEnvio(
          `Presupuesto ${numeroPresupuesto} guardado y listo para compartir. Formulario listo para otro.`
        );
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

      limpiarFormularioPresupuesto();
      setEstadoEnvio(
        `PDF ${numeroPresupuesto} descargado y guardado. Formulario listo para otro.`
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setEstadoEnvio(err?.message || 'No se pudo preparar el presupuesto.');
      }
    } finally {
      setEnviando(false);
      bloqueandoRef.current = false;
    }
  }

  const formularioTieneAlgo =
    itemsDetallados.length > 0 ||
    Boolean(clienteNombre.trim()) ||
    Boolean(clienteTelefono.trim()) ||
    Boolean(clienteDireccion.trim()) ||
    Boolean(fechaEntrega);

  return (
    <div key={formularioKey}>
      <h2>Precio Final</h2>

      <div className="celda-sub" style={{ marginBottom: 10 }}>
        Próximo número: <strong>{numeroSiguiente}</strong>
        {ultimoNumero ? ` · Último generado: ${ultimoNumero}` : ''}
      </div>

      <div className="precio-grid">
        <label className="precio-campo">
          <span>Nombre del cliente</span>
          <input
            type="text"
            placeholder="Ej: María López"
            value={clienteNombre}
            onChange={(e) =>
              setClienteNombre(capitalizarPalabras(e.target.value))
            }
          />
        </label>

        <label className="precio-campo">
          <span>Teléfono</span>
          <input
            type="tel"
            placeholder="Ej: 11 5555-5555"
            value={clienteTelefono}
            onChange={(e) =>
              setClienteTelefono(formatearTelefonoAr(e.target.value))
            }
          />
        </label>

        <label className="precio-campo">
          <span>Dirección / Zona</span>
          <input
            type="text"
            placeholder="Ej: Villa Ballester"
            value={clienteDireccion}
            onChange={(e) =>
              setClienteDireccion(capitalizarPalabras(e.target.value))
            }
          />
        </label>

        <label className="precio-campo">
          <span>Fecha de entrega</span>
          <input
            type="date"
            value={fechaEntrega}
            onChange={(e) => setFechaEntrega(e.target.value)}
          />
        </label>
      </div>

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
                        {item.cantidad} x ${formatearMonedaExactaAr(item.precioUnitario)} c/u
                      </div>
                    </td>
                    <td>
                      <strong>${formatearMonedaExactaAr(item.subtotal)}</strong>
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
          <span>Mano de obra ($/hora)</span>
          <input
            type="number"
            min="0"
            step="100"
            value={manoDeObraHora}
            onChange={(e) => setManoDeObraHora(e.target.value)}
          />
        </label>

        <label className="precio-campo">
          <span>Packaging por torta ($)</span>
          <input
            type="number"
            min="0"
            step="100"
            value={packaging}
            onChange={(e) => setPackaging(e.target.value)}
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

      {tieneItems ? (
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
                      Unitario (c/ packaging + {Number(porcentajeExtra) || 0}%): $
                      {formatearMonedaExactaAr(item.precioUnitario)}
                    </div>
                  </td>
                  <td>${formatearMonedaExactaAr(item.subtotal)}</td>
                </tr>
              ))}
              <tr>
                <td>Packaging total ({totalUnidades} tortas · sin redondeo)</td>
                <td>${formatearMonedaExactaAr(costoPackagingTotal)}</td>
              </tr>
              <tr>
                <td>Mano de obra total ({horasNum} h)</td>
                <td>${formatearMonedaAr(costoManoObraTotal)}</td>
              </tr>
              <tr>
                <td>Electricidad ({horasNum} h)</td>
                <td>${formatearMonedaAr(costoEnergia)}</td>
              </tr>
              <tr>
                <td>
                  <strong>Precio total</strong>
                </td>
                <td>
                  <strong>${formatearMonedaAr(precioFinal)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="celda-sub" style={{ marginBottom: 12 }}>
          No hay tortas agregadas al presupuesto. Elegí una y tocá{' '}
          <strong>+ Agregar torta</strong>.
        </p>
      )}

      <button
        type="button"
        className="btn-pdf-presupuesto"
        disabled={itemsDetallados.length === 0 || enviando}
        onClick={handleEnviarPresupuesto}
      >
        {enviando ? 'Preparando...' : 'Enviar presupuesto'}
      </button>

      <button
        type="button"
        onClick={limpiarFormularioPresupuesto}
        disabled={!formularioTieneAlgo || enviando}
        style={{ width: '100%', marginTop: 8 }}
      >
        Limpiar presupuesto
      </button>

      {estadoEnvio && <p className="app-cargando">{estadoEnvio}</p>}
    </div>
  );
}

export default PrecioFinal;
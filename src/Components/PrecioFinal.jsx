import { useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { descargarPresupuestoPdf } from '../utils/presupuestoPdf';
import logoPatisserie from '../assets/logoPatisserie.png';
import { imagenUrlADataUrl } from '../utils/imagenADataUrl';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

async function pdfBlobAImagenPngBlob(pdfBlob, escala = 2) {
  const arrayBuffer = await pdfBlob.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pagina = await pdf.getPage(1);
  const viewport = pagina.getViewport({ scale: escala });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const ctx = canvas.getContext('2d');
  await pagina.render({ canvasContext: ctx, viewport }).promise;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo convertir el PDF a imagen.'));
    }, 'image/png');
  });
}

function PrecioFinal({ insumos, recetas }) {
  const listaTortas = [...new Set(recetas.map((r) => r.producto))];
  const [tortaElegida, setTortaElegida] = useState(listaTortas[0] || '');

  // Reglas de precio
  const [multiplicador, setMultiplicador] = useState(2);
  const [porcentajeExtra, setPorcentajeExtra] = useState(10);

  // Consumo eléctrico (horno / anafe)
  const [potenciaKw, setPotenciaKw] = useState(1.8);
  const [horasUso, setHorasUso] = useState(1);
  const [precioKwh, setPrecioKwh] = useState(150);

  const [enviando, setEnviando] = useState(false);
  const [estadoEnvio, setEstadoEnvio] = useState('');
  const bloqueandoRef = useRef(false);

  const tortaActual = listaTortas.includes(tortaElegida)
    ? tortaElegida
    : listaTortas[0] || '';

  const ingredientes = recetas.filter((r) => r.producto === tortaActual);

  const costoIngredientes = ingredientes.reduce((suma, fila) => {
    const insumo = insumos.find((i) => i.id === fila.insumoId);
    const unitario =
      insumo && insumo.presentacion ? insumo.precio / insumo.presentacion : 0;
    return suma + unitario * fila.cantidad;
  }, 0);

  const costoEnergia =
    Number(potenciaKw) * Number(horasUso) * Number(precioKwh);

  const costoBase = costoIngredientes + costoEnergia;
  const conMultiplicador = costoBase * Number(multiplicador);
  const precioFinal = conMultiplicador * (1 + Number(porcentajeExtra) / 100);

  async function handleEnviarPresupuesto() {
    if (!tortaActual || bloqueandoRef.current) return;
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

      const pdfBlob = await descargarPresupuestoPdf({
        torta: tortaActual,
        precioFinal,
        marca,
        devolverBlob: true,
      });

      const nombreSlug = tortaActual
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      let archivoParaCompartir = null;

      try {
        const pngBlob = await pdfBlobAImagenPngBlob(pdfBlob, 2);
        archivoParaCompartir = new File(
          [pngBlob],
          `presupuesto-${nombreSlug || 'patisserie'}.png`,
          { type: 'image/png' }
        );
      } catch {
        // Si el worker de pdfjs falla en el celular, usamos el PDF original como respaldo
        archivoParaCompartir = new File(
          [pdfBlob],
          `presupuesto-${nombreSlug || 'patisserie'}.pdf`,
          { type: 'application/pdf' }
        );
      }

      if (navigator.canShare && navigator.canShare({ files: [archivoParaCompartir] })) {
        await navigator.share({
          title: `Presupuesto ${tortaActual}`,
          files: [archivoParaCompartir],
        });
        setEstadoEnvio('Listo para compartir.');
        return;
      }

      // Fallback si el navegador no soporta compartir archivos
      const url = URL.createObjectURL(archivoParaCompartir);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = archivoParaCompartir.name;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(url);
      setEstadoEnvio('Archivo descargado para adjuntar en WhatsApp o correo.');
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

      <div className="precio-selector-wrap">
        <label>
          <strong>Elegir torta: </strong>
        </label>
        <select
          value={tortaActual}
          onChange={(e) => setTortaElegida(e.target.value)}
        >
          {listaTortas.map((torta) => (
            <option key={torta} value={torta}>
              {torta}
            </option>
          ))}
        </select>
      </div>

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
            <tr>
              <td>
                <strong>Ingredientes ({tortaActual || '—'})</strong>
              </td>
              <td>${costoIngredientes.toFixed(2)}</td>
            </tr>
            <tr>
              <td>
                <strong>Horno / Anafe (kWh)</strong>
              </td>
              <td>${costoEnergia.toFixed(2)}</td>
            </tr>
            <tr>
              <td>
                <strong>Costo base (ingredientes + energía)</strong>
              </td>
              <td>${costoBase.toFixed(2)}</td>
            </tr>
            <tr>
              <td>
                <strong>Con multiplicador (x{multiplicador})</strong>
              </td>
              <td>${conMultiplicador.toFixed(2)}</td>
            </tr>
            <tr>
              <td>
                <strong>Precio final (+{porcentajeExtra}%)</strong>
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
        disabled={!tortaActual || enviando}
        onClick={handleEnviarPresupuesto}
      >
        {enviando ? 'Preparando...' : 'Enviar presupuesto'}
      </button>

      {estadoEnvio && <p className="app-cargando">{estadoEnvio}</p>}
    </div>
  );
}

export default PrecioFinal;
import { jsPDF } from 'jspdf';

// Toma el color de la esquina del logo para igualar el fondo del encabezado
function obtenerColorFondoLogo(dataUrl, fallback = [42, 20, 34]) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const [r, g, b, a] = ctx.getImageData(2, 2, 1, 1).data;
        if (a < 20) {
          resolve(fallback);
        } else {
          resolve([r, g, b]);
        }
      } catch {
        resolve(fallback);
      }
    };
    img.onerror = () => resolve(fallback);
    img.src = dataUrl;
  });
}

// Dibuja el ícono de Instagram en vectorial
function dibujarIconoInstagram(doc, x, y, size = 10, color = [107, 99, 117]) {
  doc.setDrawColor(...color);
  doc.setFillColor(...color);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, size, size, size * 0.28, size * 0.28, 'S');
  doc.circle(x + size / 2, y + size / 2, size * 0.23, 'S');
  doc.circle(x + size * 0.77, y + size * 0.23, size * 0.075, 'F');
}

function esColorClaro([r, g, b]) {
  const luminancia = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminancia > 160;
}

export async function descargarPresupuestoPdf({
  torta = 'Torta personalizada',
  precioFinal = 0,
  porciones = '',
  senaPorcentaje = 50,
  validezDias = 7,
  notas = 'Elaboración artesanal a pedido. Consultar disponibilidad de fecha.',
  marca = {
    instagram: '@mmepatisseriebymeri',
    telefono: '', // Ej: '11 1234-5678'
    logoDataUrl: '',
    logoFormato: 'PNG',
    colorFondo: null,
  },
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const monto = Number(precioFinal) || 0;
  const sena = (monto * senaPorcentaje) / 100;
  const saldo = monto - sena;

  const formatoMonto = (valor) =>
    `$${valor.toLocaleString('es-AR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const fechaHoy = new Date().toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  let colorFondo = marca.colorFondo;
  if (!colorFondo) {
    colorFondo = marca.logoDataUrl
      ? await obtenerColorFondoLogo(marca.logoDataUrl)
      : [42, 20, 34];
  }

  const claro = esColorClaro(colorFondo);
  const colorTextoSuave = claro ? [92, 68, 82] : [249, 216, 232];

  // 1. Encabezado del mismo color del logo
  doc.setFillColor(...colorFondo);
  doc.rect(0, 0, 595, 128, 'F');

  let inicioTextoX = 42;

  if (marca.logoDataUrl) {
    try {
      const props = doc.getImageProperties(marca.logoDataUrl);
      const maxAncho = 92;
      const maxAlto = 92;
      const ratio = Math.min(maxAncho / props.width, maxAlto / props.height);
      const ancho = props.width * ratio;
      const alto = props.height * ratio;
      const yLogo = 18 + (maxAlto - alto) / 2;

      doc.addImage(marca.logoDataUrl, marca.logoFormato, 42, yLogo, ancho, alto);
      inicioTextoX = 42 + ancho + 20;
    } catch {
      // Si falla la imagen, sigue sin cortar el PDF
    }
  }

  // "PRESUPUESTO COMERCIAL" del mismo color que la fecha (sin Instagram arriba)
  doc.setTextColor(...colorTextoSuave);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PRESUPUESTO COMERCIAL', inicioTextoX, 68);

  // Fecha y validez a la derecha
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...colorTextoSuave);
  doc.text(`Fecha: ${fechaHoy}`, 553, 56, { align: 'right' });
  doc.text(`Validez: ${validezDias} días`, 553, 74, { align: 'right' });

  // 2. Detalle del pedido
  doc.setTextColor(107, 99, 117);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DETALLE DEL PEDIDO', 42, 168);

  doc.setDrawColor(229, 228, 231);
  doc.line(42, 178, 553, 178);

  doc.setTextColor(8, 6, 13);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(torta, 42, 208);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(107, 99, 117);
  doc.text(
    porciones ? `Presentación: ${porciones} porciones` : 'Presentación: Artesanal a medida',
    42,
    229
  );

  // 3. Caja de precio final
  doc.setFillColor(253, 246, 249);
  doc.setDrawColor(214, 51, 132);
  doc.roundedRect(42, 260, 511, 84, 10, 10, 'FD');

  doc.setTextColor(107, 99, 117);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PRECIO FINAL', 64, 294);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Incluye elaboración y presentación', 64, 316);

  doc.setTextColor(42, 20, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(formatoMonto(monto), 530, 310, { align: 'right' });

  // 4. Seña y saldo
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 228, 231);
  doc.roundedRect(42, 368, 245, 76, 8, 8, 'FD');
  doc.roundedRect(308, 368, 245, 76, 8, 8, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(107, 99, 117);
  doc.text(`SEÑA (${senaPorcentaje}%) PARA RESERVAR`, 58, 394);
  doc.text('SALDO CONTRA ENTREGA', 324, 394);

  doc.setFontSize(15);
  doc.setTextColor(8, 6, 13);
  doc.text(formatoMonto(sena), 58, 422);
  doc.text(formatoMonto(saldo), 324, 422);

  // 5. Notas + pie con Dulce Margen (izquierda) e Instagram + Teléfono (derecha)
  doc.setFontSize(10);
  doc.setTextColor(107, 99, 117);
  const lineasNotas = doc.splitTextToSize(`Notas: ${notas}`, 511);
  doc.text(lineasNotas, 42, 482);

  doc.setDrawColor(229, 228, 231);
  doc.line(42, 775, 553, 775);

  doc.setFontSize(9);
  doc.setTextColor(107, 99, 117);
  doc.text('Presupuesto generado con Dulce Margen', 42, 795);

  if (marca.instagram) {
    const anchoIg = doc.getTextWidth(marca.instagram);
    const xIg = 553 - anchoIg;
    dibujarIconoInstagram(doc, xIg - 13, 786.5, 9, [107, 99, 117]);
    doc.text(marca.instagram, xIg, 795);
  }

  if (marca.telefono) {
    doc.setFontSize(9);
    doc.setTextColor(107, 99, 117);
    doc.text(`Tel: ${marca.telefono}`, 553, 811, { align: 'right' });
  }

  const nombreArchivo = `presupuesto-${torta.toLowerCase().replace(/\s+/g, '-')}.pdf`;
  doc.save(nombreArchivo);
}
import { jsPDF } from 'jspdf';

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

function formatearFechaHoy() {
  const hoy = new Date();
  const dd = String(hoy.getDate()).padStart(2, '0');
  const mm = String(hoy.getMonth() + 1).padStart(2, '0');
  const yyyy = hoy.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatearFechaIso(fechaIso) {
  if (!fechaIso) return '';
  const partes = String(fechaIso).split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return String(fechaIso);
}

function redondearRect(doc, x, y, w, h, r, { fill, stroke, lineWidth = 1 } = {}) {
  doc.setLineWidth(lineWidth);
  if (fill) doc.setFillColor(...fill);
  if (stroke) doc.setDrawColor(...stroke);

  const style = fill && stroke ? 'FD' : fill ? 'F' : 'S';
  doc.roundedRect(x, y, w, h, r, r, style);
}

export async function descargarPresupuestoPdf({
  torta = '',
  items = [],
  cliente = {},
  precioFinal = 0,
  marca = {},
  fecha = formatearFechaHoy(),
  validezDias = 7,
  notas = 'Elaboración artesanal a pedido. Consultar disponibilidad de fecha.',
  devolverBlob = false,
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margenX = 36;
  const contentW = pageW - margenX * 2;

  const bannerColor = [176, 118, 128];
  const fucsiaBorde = [208, 48, 124];
  const fucsiaFondo = [253, 245, 249];
  const grisTexto = [105, 105, 112];
  const negroTexto = [24, 24, 28];
  const bordeSuave = [225, 225, 230];

  function dibujarPie() {
    const pieLineaY = pageH - 68;
    doc.setDrawColor(...bordeSuave);
    doc.setLineWidth(1);
    doc.line(margenX, pieLineaY, pageW - margenX, pieLineaY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...grisTexto);
    doc.text('Presupuesto generado con Dulce Margen', margenX, pieLineaY + 22);

    const ig = marca.instagram || '@mmepatisseriebymeri';
    const tel = marca.telefono || '11 7112-7334';
    doc.text(ig, pageW - margenX, pieLineaY + 22, { align: 'right' });
    doc.text(`Tel: ${tel}`, pageW - margenX, pieLineaY + 40, { align: 'right' });
  }

  // 1. Banner superior
  const bannerH = 128;
  doc.setFillColor(...bannerColor);
  doc.rect(0, 0, pageW, bannerH, 'F');

  if (marca.logoDataUrl) {
    try {
      doc.addImage(
        marca.logoDataUrl,
        marca.logoFormato || 'PNG',
        margenX,
        18,
        92,
        92
      );
    } catch {
      // Continúa sin logo si falla la carga
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(
    'PRESUPUESTO COMERCIAL',
    marca.logoDataUrl ? margenX + 114 : margenX,
    68
  );

  doc.setFontSize(11);
  doc.text(`Fecha: ${fecha}`, pageW - margenX, 54, { align: 'right' });
  doc.text(`Validez: ${validezDias} días`, pageW - margenX, 74, {
    align: 'right',
  });

  // 2. Detalle del pedido (soporta 1 o varias tortas)
  let y = bannerH + 42;

  const nombreCliente = String(cliente?.nombre || '').trim();
  const telefonoCliente = String(cliente?.telefono || '').trim();
  const direccionCliente = String(cliente?.direccion || '').trim();
  const fechaEntregaCliente = formatearFechaIso(cliente?.fechaEntrega);

  const lineasCliente = [
    nombreCliente ? `Cliente: ${nombreCliente}` : '',
    telefonoCliente ? `Teléfono: ${telefonoCliente}` : '',
    direccionCliente ? `Dirección: ${direccionCliente}` : '',
    fechaEntregaCliente ? `Fecha de entrega: ${fechaEntregaCliente}` : '',
  ].filter(Boolean);

  if (lineasCliente.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(...negroTexto);

    for (const linea of lineasCliente) {
      doc.text(linea, margenX, y, { maxWidth: contentW });
      y += 22;
    }

    y += 18;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...grisTexto);
  doc.text('DETALLE DEL PEDIDO', margenX, y);

  y += 10;
  doc.setDrawColor(...bordeSuave);
  doc.setLineWidth(1);
  doc.line(margenX, y, pageW - margenX, y);

  y += 28;

  const listaItems =
    Array.isArray(items) && items.length > 0
      ? items
      : [
          {
            torta: torta || 'Torta',
            cantidad: 1,
            presentacion: 'Artesanal a medida',
            precioUnitario: null,
            subtotal: null,
          },
        ];

  let sumaSubtotales = 0;

  for (const item of listaItems) {
    if (y > pageH - 340) {
      dibujarPie();
      doc.addPage();
      y = 56;
    }

    const cantidad = Number(item.cantidad) || 1;
    const precioUnitario =
      typeof item.precioUnitario === 'number'
        ? item.precioUnitario
        : typeof item.costoIngredientes === 'number'
          ? item.costoIngredientes / cantidad
          : null;
    const subtotal =
      typeof item.subtotal === 'number'
        ? item.subtotal
        : typeof precioUnitario === 'number'
          ? precioUnitario * cantidad
          : null;

    const esMultiple = listaItems.length > 1 || cantidad > 1;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...negroTexto);
    doc.text(esMultiple ? `${cantidad}x ${item.torta}` : item.torta, margenX, y);

    if (typeof subtotal === 'number') {
      const subtotalRedondeado = redondearArribaMil(subtotal);
      sumaSubtotales += subtotalRedondeado;
      if (esMultiple) {
        doc.text(`$${formatearMonedaAr(subtotalRedondeado)}`, pageW - margenX, y, {
          align: 'right',
        });
      }
    }

    y += 19;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(...grisTexto);
    const presentacion = item.presentacion || 'Artesanal a medida';
    const sublinea =
      typeof precioUnitario === 'number' && esMultiple
        ? `Presentación: ${presentacion} · Unitario: $${formatearMonedaAr(precioUnitario)}`
        : `Presentación: ${presentacion}`;
    doc.text(sublinea, margenX, y);

    y += 28;
  }

  // Si el bloque de totales no entra antes del pie, pasa a nueva página
  if (y + 240 > pageH - 68) {
    dibujarPie();
    doc.addPage();
    y = 56;
  }

  // 3. Caja PRECIO FINAL
  const totalFinal = redondearArribaMil(
    Number(precioFinal) > 0 ? Number(precioFinal) : sumaSubtotales
  );

  const cajaPrecioH = 92;
  redondearRect(doc, margenX, y, contentW, cajaPrecioH, 12, {
    fill: fucsiaFondo,
    stroke: fucsiaBorde,
    lineWidth: 1.2,
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...grisTexto);
  doc.text('PRECIO FINAL', margenX + 24, y + 36);
  doc.text('Incluye elaboración y presentación', margenX + 24, y + 58);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...negroTexto);
  doc.text(`$${formatearMonedaAr(totalFinal)}`, pageW - margenX - 24, y + 55, {
    align: 'right',
  });

  // 4. Seña 50% y Saldo contra entrega
  y += cajaPrecioH + 24;
  const gap = 18;
  const cardW = (contentW - gap) / 2;
  const cardH = 82;
  const sena = totalFinal * 0.5;
  const saldo = totalFinal - sena;

  redondearRect(doc, margenX, y, cardW, cardH, 10, {
    fill: [255, 255, 255],
    stroke: bordeSuave,
    lineWidth: 1,
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...grisTexto);
  doc.text('SEÑA (50%) PARA RESERVAR', margenX + 20, y + 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...negroTexto);
  doc.text(`$${formatearMonedaAr(sena)}`, margenX + 20, y + 58);

  const card2X = margenX + cardW + gap;
  redondearRect(doc, card2X, y, cardW, cardH, 10, {
    fill: [255, 255, 255],
    stroke: bordeSuave,
    lineWidth: 1,
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...grisTexto);
  doc.text('SALDO CONTRA ENTREGA', card2X + 20, y + 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...negroTexto);
  doc.text(`$${formatearMonedaAr(saldo)}`, card2X + 20, y + 58);

  // 5. Notas
  y += cardH + 28;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...grisTexto);
  doc.text(`Notas: ${notas}`, margenX, y);

  // 6. Pie de página
  dibujarPie();

  const blob = doc.output('blob');
  if (devolverBlob) return blob;

  const sufijo =
    listaItems.length > 1
      ? `${listaItems.reduce((acc, i) => acc + (Number(i.cantidad) || 1), 0)}-tortas`
      : (torta || listaItems[0]?.torta || 'patisserie')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');

  doc.save(`presupuesto-${sufijo || 'patisserie'}.pdf`);
}
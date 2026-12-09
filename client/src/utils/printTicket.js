import JsBarcode from 'jsbarcode';
import { getLabelConfig } from './labelConfig';

function createBarcodeSvgHtml(ticketCode, cfg) {
  const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    // Convert mm to ~96dpi px for crisp SVG viewBox sizing
    const heightPx = Math.max(18, Math.round(cfg.barcodeHeightMm * 3.78));
    JsBarcode(svgNode, ticketCode, {
      format: 'CODE128',
      width: cfg.barWidth,
      height: heightPx,
      displayValue: false,
      margin: 2
    });
  } catch (err) {
    console.error('JsBarcode generation error:', err);
  }
  return svgNode.outerHTML;
}

/**
 * Generates HTML for N-up (1, 2, or 3 columns) barcode-only labels for TVS LP46 Neo.
 * Prints ONLY barcodes and optional ticket codes (no temple or customer details).
 */
export function generateTicketBatchHtml(tickets, settings = {}) {
  const cfg = getLabelConfig(settings);
  const list = Array.isArray(tickets) ? tickets : [tickets].filter(Boolean);

  const rows = [];
  for (let i = 0; i < list.length; i += cfg.columns) {
    const row = [];
    for (let c = 0; c < cfg.columns; c++) {
      row.push(list[i + c] || null);
    }
    rows.push(row);
  }

  const maxSvgWidthMm = Math.max(12, Number((cfg.cellWidthMm - 3).toFixed(2)));
  const codeFontPt = cfg.heightMm <= 14 ? 6.5 : cfg.heightMm <= 26 ? 8 : 9.5;

  const renderCell = (ticket) => {
    if (!ticket) {
      return '<div class="label-cell empty"></div>';
    }
    const barcodeSvgHtml = createBarcodeSvgHtml(ticket.ticket_code, cfg);
    return `
      <div class="label-cell">
        <div class="barcode-wrap">${barcodeSvgHtml}</div>
        ${cfg.showCode ? `<div class="ticket-code">${ticket.ticket_code}</div>` : ''}
      </div>
    `;
  };

  const rowsHtml = rows
    .map((rowTickets, idx) => `
      <div class="label-row ${idx < rows.length - 1 ? 'page-break' : ''}">
        ${rowTickets.map(renderCell).join('')}
      </div>
    `)
    .join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Barcodes (${list.length})</title>
      <style>
        @page {
          size: ${cfg.widthMm}mm ${cfg.heightMm}mm;
          margin: 0;
        }
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        html, body {
          width: ${cfg.widthMm}mm;
          background: #fff;
          color: #000;
          font-family: 'Consolas', 'Courier New', monospace;
        }
        .label-row {
          width: ${cfg.widthMm}mm;
          height: ${cfg.heightMm}mm;
          padding-top: ${cfg.topOffsetMm}mm;
          padding-left: ${cfg.leftOffsetMm}mm;
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: flex-start;
          gap: ${cfg.colGapMm}mm;
          overflow: hidden;
        }
        .page-break {
          page-break-after: always;
          break-after: page;
        }
        .label-cell {
          width: ${cfg.cellWidthMm}mm;
          height: ${cfg.heightMm}mm;
          padding: 0.5mm 1mm;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .barcode-wrap {
          width: 100%;
          height: ${cfg.barcodeHeightMm}mm;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .barcode-wrap svg {
          width: 100%;
          max-width: ${maxSvgWidthMm}mm;
          height: ${cfg.barcodeHeightMm}mm;
          display: block;
        }
        .ticket-code {
          font-size: ${codeFontPt}pt;
          font-weight: bold;
          letter-spacing: 0.4px;
          line-height: 1;
          margin-top: 0.4mm;
          text-align: center;
        }
      </style>
    </head>
    <body>
      ${rowsHtml}
    </body>
    </html>
  `;
}

export function generateTicketHtml(ticket, settings = {}) {
  return generateTicketBatchHtml([ticket], settings);
}

async function sendHtmlToPrinter(htmlContent, settings) {
  const cfg = getLabelConfig(settings);

  // Check if running in Electron environment
  if (window.electronAPI && typeof window.electronAPI.printTicketHtml === 'function') {
    try {
      const printer = settings?.selected_printer || '';
      return await window.electronAPI.printTicketHtml(htmlContent, printer, {
        pageSize: cfg.pageSizeMicrons
      });
    } catch (e) {
      console.warn('Electron silent print failed, falling back to iframe print:', e);
    }
  }

  // Browser fallback using hidden iframe
  return new Promise((resolve) => {
    let iframe = document.getElementById('ticket-print-iframe');
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'ticket-print-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0px';
      iframe.style.height = '0px';
      iframe.style.border = 'none';
      document.body.appendChild(iframe);
    }

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(htmlContent);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      try {
        iframe.contentWindow.print();
      } catch (err) {
        console.error('Iframe print error:', err);
      }
      resolve({ success: true });
    }, 250);
  });
}

/**
 * Print a batch of tickets according to configured label dimensions & columns
 */
export async function printTicketBatch(tickets, settings = {}) {
  if (!tickets || tickets.length === 0) return { success: false };
  const htmlContent = generateTicketBatchHtml(tickets, settings);
  return sendHtmlToPrinter(htmlContent, settings);
}

/**
 * Print single ticket (or list) using configured label dimensions
 */
export async function printTicket(ticket, settings = {}) {
  return printTicketBatch(Array.isArray(ticket) ? ticket : [ticket], settings);
}

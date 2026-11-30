import JsBarcode from 'jsbarcode';

/**
 * Generates an 80mm thermal receipt HTML string ready for printing
 * Renders Tamil text cleanly with system Tamil fonts and embeds Code128 barcode
 */
export function generateTicketHtml(ticket, settings) {
  // Generate barcode SVG string
  const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    JsBarcode(svgNode, ticket.ticket_code, {
      format: 'CODE128',
      width: 2.2,
      height: 60,
      displayValue: false,
      margin: 4
    });
  } catch (err) {
    console.error('JsBarcode generation error:', err);
  }

  const barcodeSvgHtml = svgNode.outerHTML;

  const templeEn = settings.temple_name_en || 'Arulmigu Sri Meenakshi Sundareswarar Temple';
  const templeTa = settings.temple_name_ta || 'அருள்மிகு மீனாட்சி சுந்தரேஸ்வரர் திருக்கோயில்';
  const addressEn = settings.temple_address_en || 'Madurai, Tamil Nadu';
  const addressTa = settings.temple_address_ta || 'மதுரை, தமிழ்நாடு';
  const footerEn = settings.ticket_footer_en || 'Valid for single entry only on the date of issue.';
  const footerTa = settings.ticket_footer_ta || 'வழங்கப்பட்ட தேதியில் ஒரு முறை மட்டுமே செல்லுபடியாகும்.';

  const validDateFormatted = ticket.valid_date 
    ? new Date(ticket.valid_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('en-IN');

  const issueTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Ticket - ${ticket.ticket_code}</title>
      <style>
        @page {
          size: 80mm auto;
          margin: 0;
        }
        body {
          width: 72mm;
          margin: 0 auto;
          padding: 8px 4px;
          font-family: 'Noto Sans Tamil', 'Latha', 'Inter', Arial, sans-serif;
          color: #000;
          background: #fff;
          font-size: 11px;
          line-height: 1.3;
          text-align: center;
        }
        .header-title-ta {
          font-size: 13px;
          font-weight: bold;
          margin-bottom: 2px;
        }
        .header-title-en {
          font-size: 11px;
          font-weight: 600;
          margin-bottom: 2px;
        }
        .address {
          font-size: 9px;
          color: #333;
          margin-bottom: 4px;
        }
        .divider {
          border-top: 1px dashed #000;
          margin: 6px 0;
        }
        .double-divider {
          border-top: 2px solid #000;
          margin: 6px 0;
        }
        .ticket-type-box {
          padding: 4px;
          background: #eee;
          border: 1px solid #000;
          margin: 4px 0;
        }
        .type-ta {
          font-size: 14px;
          font-weight: bold;
        }
        .type-en {
          font-size: 12px;
          font-weight: 600;
        }
        .price {
          font-size: 18px;
          font-weight: bold;
          margin: 4px 0;
        }
        .meta-table {
          width: 100%;
          text-align: left;
          font-size: 10px;
          margin: 4px 0;
        }
        .meta-table td {
          padding: 2px 0;
        }
        .meta-label {
          font-weight: bold;
          width: 45%;
        }
        .barcode-container {
          margin: 8px auto 4px auto;
          text-align: center;
        }
        .barcode-container svg {
          max-width: 100%;
          height: auto;
        }
        .ticket-code {
          font-family: monospace;
          font-size: 13px;
          font-weight: bold;
          letter-spacing: 1px;
          margin-top: 2px;
        }
        .footer {
          font-size: 8.5px;
          margin-top: 6px;
          color: #222;
        }
        @media print {
          body {
            width: 72mm;
          }
        }
      </style>
    </head>
    <body>
      <div class="header-title-ta">${templeTa}</div>
      <div class="header-title-en">${templeEn}</div>
      <div class="address">${addressTa} | ${addressEn}</div>
      <div class="divider"></div>

      <div class="ticket-type-box">
        <div class="type-ta">${ticket.ticket_type_name_ta || ''}</div>
        <div class="type-en">${ticket.ticket_type_name_en || ''}</div>
      </div>

      <div class="price">₹ ${parseFloat(ticket.price || 0).toFixed(2)}</div>

      <div class="divider"></div>

      <table class="meta-table">
        <tr>
          <td class="meta-label">Bill No / ரசீது:</td>
          <td>${ticket.bill_no || '-'}</td>
        </tr>
        <tr>
          <td class="meta-label">Visit Date / தேதி:</td>
          <td><b>${validDateFormatted}</b></td>
        </tr>
        ${ticket.slot ? `
        <tr>
          <td class="meta-label">Slot / பூஜை:</td>
          <td>${ticket.slot}</td>
        </tr>` : ''}
        ${ticket.devotee_name ? `
        <tr>
          <td class="meta-label">Devotee / பக்தர்:</td>
          <td>${ticket.devotee_name}</td>
        </tr>` : ''}
        <tr>
          <td class="meta-label">Issued Time:</td>
          <td>${issueTime}</td>
        </tr>
      </table>

      <div class="divider"></div>

      <div class="barcode-container">
        ${barcodeSvgHtml}
        <div class="ticket-code">${ticket.ticket_code}</div>
      </div>

      <div class="divider"></div>
      <div class="footer">
        <div>${footerTa}</div>
        <div>${footerEn}</div>
        <div style="margin-top: 4px; font-weight: bold;">*** ONE ENTRY ONLY / ஒரு முறை மட்டுமே ***</div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Print ticket silently via Electron IPC or printable browser frame
 */
export async function printTicket(ticket, settings) {
  const htmlContent = generateTicketHtml(ticket, settings);

  // Check if running in Electron environment
  if (window.electronAPI && typeof window.electronAPI.printTicketHtml === 'function') {
    try {
      const printer = settings.selected_printer || '';
      return await window.electronAPI.printTicketHtml(htmlContent, printer);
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

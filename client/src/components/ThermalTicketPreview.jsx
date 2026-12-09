import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { useSettings } from '../context/SettingsContext';
import { printTicketBatch } from '../utils/printTicket';
import { getLabelConfig } from '../utils/labelConfig';
import { Printer, X } from 'lucide-react';

function BarcodeCell({ ticket, cfg }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (ticket && svgRef.current) {
      try {
        const pxHeight = Math.max(18, Math.round(cfg.barcodeHeightMm * 3));
        JsBarcode(svgRef.current, ticket.ticket_code, {
          format: 'CODE128',
          width: cfg.barWidth,
          height: pxHeight,
          displayValue: false,
          margin: 2
        });
      } catch (err) {
        console.error('JsBarcode render error in preview:', err);
      }
    }
  }, [ticket, cfg.barcodeHeightMm, cfg.barWidth]);

  if (!ticket) {
    return (
      <div
        style={{ height: `${Math.max(44, Math.min(90, cfg.heightMm * 3.2))}px` }}
        className="flex-1 border border-dashed border-gray-200 rounded flex items-center justify-center text-[9px] text-gray-300"
      >
        Empty
      </div>
    );
  }

  return (
    <div
      style={{ height: `${Math.max(44, Math.min(90, cfg.heightMm * 3.2))}px` }}
      className="flex-1 bg-white border border-gray-300 rounded px-1.5 py-1 flex flex-col items-center justify-center overflow-hidden"
    >
      <svg
        ref={svgRef}
        style={{ height: `${Math.max(22, Math.min(68, cfg.barcodeHeightMm * 2.8))}px` }}
        className="w-full max-w-[160px]"
      />
      {cfg.showCode && (
        <div className="font-mono font-bold text-[9px] tracking-wider text-gray-900 leading-none mt-0.5">
          {ticket.ticket_code}
        </div>
      )}
    </div>
  );
}

export default function ThermalTicketPreview({ ticket, tickets, onClose }) {
  const { settings } = useSettings();
  const cfg = getLabelConfig(settings);
  const list = tickets && tickets.length > 0 ? tickets : (ticket ? [ticket] : []);

  if (list.length === 0) return null;

  const rows = [];
  for (let i = 0; i < list.length; i += cfg.columns) {
    const row = [];
    for (let c = 0; c < cfg.columns; c++) {
      row.push(list[i + c] || null);
    }
    rows.push(row);
  }

  const handlePrint = async () => {
    await printTicketBatch(list, settings);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-temple-gold flex flex-col">
        {/* Header */}
        <div className="bg-temple-maroon text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Printer className="w-4 h-4 text-amber-300" />
            <span className="font-bold text-sm">
              {cfg.widthMm}×{cfg.heightMm}mm Barcode Preview ({cfg.columns}-up)
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-amber-200 hover:text-white p-1 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Label Rows */}
        <div className="p-5 overflow-y-auto max-h-[65vh] bg-stone-100 space-y-2">
          <div className="text-[11px] text-center text-gray-500 font-medium mb-2">
            {list.length} {list.length === 1 ? 'barcode' : 'barcodes'} • {rows.length} label {rows.length === 1 ? 'row' : 'rows'} ({cfg.widthMm}mm × {cfg.heightMm}mm)
          </div>
          {rows.map((rowTickets, idx) => (
            <div
              key={idx}
              style={{ gap: `${Math.max(4, cfg.colGapMm * 2)}px` }}
              className="bg-white p-1.5 rounded-lg border border-gray-300 shadow-sm flex"
            >
              {rowTickets.map((tkt, colIdx) => (
                <BarcodeCell key={colIdx} ticket={tkt} cfg={cfg} />
              ))}
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className="bg-gray-50 p-3 flex space-x-2 border-t">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-lg border border-gray-300 text-gray-700 font-semibold text-xs hover:bg-gray-100"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 py-2 rounded-lg bg-temple-maroon hover:bg-temple-maroon-dark text-white font-bold text-xs shadow flex items-center justify-center space-x-1"
          >
            <Printer className="w-3.5 h-3.5 text-amber-300" />
            <span>Print Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}

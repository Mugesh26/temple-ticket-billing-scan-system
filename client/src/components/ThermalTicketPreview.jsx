import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { useSettings } from '../context/SettingsContext';
import { Printer, X } from 'lucide-react';
import { printTicket } from '../utils/printTicket';

export default function ThermalTicketPreview({ ticket, onClose }) {
  const { settings } = useSettings();
  const barcodeRef = useRef(null);

  useEffect(() => {
    if (ticket && barcodeRef.current) {
      try {
        JsBarcode(barcodeRef.current, ticket.ticket_code, {
          format: 'CODE128',
          width: 2,
          height: 50,
          displayValue: false,
          margin: 0
        });
      } catch (err) {
        console.error('JsBarcode render error in preview:', err);
      }
    }
  }, [ticket]);

  if (!ticket) return null;

  const validDateFormatted = ticket.valid_date 
    ? new Date(ticket.valid_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('en-IN');

  const handlePrint = async () => {
    await printTicket(ticket, settings);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border-2 border-temple-gold flex flex-col">
        
        {/* Header */}
        <div className="bg-temple-maroon text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Printer className="w-4 h-4 text-amber-300" />
            <span className="font-bold text-sm">80mm Thermal Ticket Preview</span>
          </div>
          <button 
            onClick={onClose}
            className="text-amber-200 hover:text-white p-1 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 80mm Receipt Content */}
        <div className="p-6 overflow-y-auto max-h-[70vh] bg-amber-50/20 text-center text-xs">
          <div className="font-bold text-sm text-gray-900 font-tamil">
            {settings.temple_name_ta || 'அருள்மிகு மீனாட்சி சுந்தரேஸ்வரர் திருக்கோயில்'}
          </div>
          <div className="font-semibold text-xs text-gray-800">
            {settings.temple_name_en || 'Arulmigu Sri Meenakshi Sundareswarar Temple'}
          </div>
          <div className="text-[10px] text-gray-600 mt-1">
            {settings.temple_address_ta} | {settings.temple_address_en}
          </div>

          <div className="border-t border-dashed border-gray-400 my-3"></div>

          <div className="bg-gray-100 p-2 rounded border border-gray-300 my-2">
            <div className="font-bold text-sm text-temple-maroon font-tamil">
              {ticket.ticket_type_name_ta}
            </div>
            <div className="font-semibold text-xs text-gray-800">
              {ticket.ticket_type_name_en}
            </div>
          </div>

          <div className="text-xl font-black text-gray-900 my-2">
            ₹ {parseFloat(ticket.price || 0).toFixed(2)}
          </div>

          <div className="border-t border-dashed border-gray-400 my-3"></div>

          <div className="text-left space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-gray-600 font-medium">Bill No / ரசீது:</span>
              <span className="font-mono font-bold">{ticket.bill_no || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600 font-medium">Date / தேதி:</span>
              <span className="font-bold">{validDateFormatted}</span>
            </div>
            {ticket.devotee_name && (
              <div className="flex justify-between">
                <span className="text-gray-600 font-medium">Devotee / பக்தர்:</span>
                <span className="font-semibold">{ticket.devotee_name}</span>
              </div>
            )}
            {ticket.slot && (
              <div className="flex justify-between">
                <span className="text-gray-600 font-medium">Slot:</span>
                <span>{ticket.slot}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-gray-400 my-3"></div>

          {/* Barcode Section */}
          <div className="my-2 flex flex-col items-center">
            <svg ref={barcodeRef} className="max-w-full h-14"></svg>
            <div className="font-mono font-bold text-xs tracking-widest mt-1 text-gray-900">
              {ticket.ticket_code}
            </div>
          </div>

          <div className="border-t border-dashed border-gray-400 my-3"></div>

          <div className="text-[9px] text-gray-600 space-y-1 font-tamil">
            <div>{settings.ticket_footer_ta}</div>
            <div className="font-sans">{settings.ticket_footer_en}</div>
            <div className="font-bold text-gray-800 mt-2">*** ONE ENTRY ONLY / ஒரு முறை மட்டுமே ***</div>
          </div>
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

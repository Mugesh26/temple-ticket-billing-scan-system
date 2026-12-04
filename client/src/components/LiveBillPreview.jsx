import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { useSettings } from '../context/SettingsContext';
import { Receipt, Printer, Eye } from 'lucide-react';

export default function LiveBillPreview({
  selectedItems,
  devoteeName,
  devoteePhone,
  visitDate,
  slot,
  paymentMode,
  totalAmount,
  totalQuantity,
  lastBill,
  onPreviewTicket
}) {
  const { settings } = useSettings();
  const barcodeRef = useRef(null);

  const hasDraftInput =
    totalQuantity > 0 ||
    Boolean(devoteeName && devoteeName.trim()) ||
    Boolean(devoteePhone && devoteePhone.trim()) ||
    Boolean(slot && slot.trim());

  const showingGenerated = !hasDraftInput && Boolean(lastBill);
  const firstGeneratedTicket = showingGenerated ? lastBill.tickets?.[0] : null;

  const dateCompact = (visitDate || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const barcodeValue = showingGenerated && firstGeneratedTicket
    ? firstGeneratedTicket.ticket_code
    : `TKT-${dateCompact}-0001`;

  useEffect(() => {
    if (barcodeRef.current && barcodeValue) {
      try {
        JsBarcode(barcodeRef.current, barcodeValue, {
          format: 'CODE128',
          width: 1.8,
          height: 44,
          displayValue: false,
          margin: 0
        });
      } catch (err) {
        console.error('JsBarcode preview error:', err);
      }
    }
  }, [barcodeValue]);

  const displayDateSource = showingGenerated && firstGeneratedTicket?.valid_date
    ? firstGeneratedTicket.valid_date
    : visitDate;

  const formattedDate = displayDateSource
    ? new Date(displayDateSource).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : new Date().toLocaleDateString('en-IN');

  const displayDevotee = showingGenerated ? lastBill.devotee_name : devoteeName.trim();
  const displayPhone = showingGenerated ? lastBill.devotee_phone : devoteePhone.trim();
  const displaySlot = showingGenerated ? firstGeneratedTicket?.slot : slot.trim();
  const displayPayment = showingGenerated ? lastBill.payment_mode : paymentMode;
  const displayTotal = showingGenerated
    ? parseFloat(lastBill.total_amount || 0)
    : totalAmount;

  // Group generated tickets by type for bill line items
  const generatedItems = showingGenerated && lastBill.tickets
    ? Object.values(
        lastBill.tickets.reduce((acc, tkt) => {
          const key = `${tkt.ticket_type_id || tkt.ticket_type_name_en}`;
          if (!acc[key]) {
            acc[key] = {
              id: key,
              name_en: tkt.ticket_type_name_en,
              name_ta: tkt.ticket_type_name_ta,
              price: parseFloat(tkt.price || 0),
              quantity: 0
            };
          }
          acc[key].quantity += 1;
          return acc;
        }, {})
      )
    : [];

  const lineItems = showingGenerated ? generatedItems : selectedItems;
  const ticketCount = showingGenerated ? (lastBill.tickets?.length || 0) : totalQuantity;

  return (
    <div className="bg-white rounded-2xl border border-temple-sandalwood-border shadow-md overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-amber-50/90 border-b border-temple-sandalwood-border flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Receipt className="w-4 h-4 text-temple-maroon" />
          <span className="text-xs font-bold text-temple-maroon uppercase tracking-wider">
            {showingGenerated ? 'Generated Bill / உருவாக்கப்பட்ட ரசீது' : 'Bill Preview / ரசீது முன்னோட்டம்'}
          </span>
        </div>
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            showingGenerated
              ? 'bg-green-100 text-green-800 border border-green-300'
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}
        >
          {showingGenerated ? lastBill.bill_no : 'LIVE DRAFT'}
        </span>
      </div>

      {/* 80mm Thermal Slip Preview */}
      <div className="p-4 bg-stone-100/80 flex justify-center">
        <div className="w-full max-w-[300px] bg-white border border-gray-300 shadow-sm rounded-lg p-4 text-center text-xs text-gray-900">
          {/* Temple Header */}
          <div className="font-bold text-[13px] text-gray-900 font-tamil leading-snug">
            {settings.temple_name_ta || 'அருள்மிகு அஷ்டபுஜ பெருமாள் திருக்கோயில்'}
          </div>
          <div className="font-semibold text-[11px] text-gray-800 mt-0.5">
            {settings.temple_name_en || 'Ashtabhuja Perumal Kovil Temple'}
          </div>
          <div className="text-[9px] text-gray-500 mt-0.5">
            {settings.temple_address_ta} | {settings.temple_address_en}
          </div>

          <div className="border-t border-dashed border-gray-400 my-2.5" />

          {/* Line Items */}
          {lineItems.length > 0 ? (
            <div className="space-y-1.5 text-left">
              {lineItems.map((item) => {
                const subtotal = Number(item.price) * item.quantity;
                return (
                  <div key={item.id} className="flex items-start justify-between text-[11px] bg-gray-50 px-2 py-1 rounded border border-gray-200">
                    <div className="pr-2">
                      <div className="font-bold text-temple-maroon font-tamil leading-tight">
                        {item.name_ta}
                      </div>
                      <div className="text-[10px] text-gray-700 font-medium">
                        {item.name_en} × {item.quantity}
                      </div>
                    </div>
                    <div className="font-bold text-gray-900 whitespace-nowrap">
                      ₹ {subtotal.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-2.5 px-2 bg-amber-50/60 border border-dashed border-amber-300 rounded text-[11px] text-amber-800">
              Select ticket types on the left to preview items
            </div>
          )}

          {/* Total Amount */}
          <div className="mt-2.5 pt-2 border-t border-gray-300 flex items-baseline justify-between">
            <span className="text-[11px] font-bold text-gray-700">
              Total ({ticketCount} {ticketCount === 1 ? 'Ticket' : 'Tickets'})
            </span>
            <span className="text-lg font-black text-gray-900">
              ₹ {displayTotal.toFixed(2)}
            </span>
          </div>

          <div className="border-t border-dashed border-gray-400 my-2.5" />

          {/* Devotee & Visit Metadata */}
          <div className="text-left space-y-1 text-[10.5px]">
            <div className="flex justify-between">
              <span className="text-gray-500 font-medium">Bill No / ரசீது:</span>
              <span className="font-mono font-bold text-gray-900">
                {showingGenerated ? lastBill.bill_no : 'DRAFT (Auto)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-medium">Visit Date / தேதி:</span>
              <span className="font-bold">{formattedDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-medium">Payment / கட்டணம்:</span>
              <span className="font-bold">{displayPayment}</span>
            </div>
            {displayDevotee && (
              <div className="flex justify-between">
                <span className="text-gray-500 font-medium">Devotee / பக்தர்:</span>
                <span className="font-semibold text-right max-w-[155px] truncate">{displayDevotee}</span>
              </div>
            )}
            {displayPhone && (
              <div className="flex justify-between">
                <span className="text-gray-500 font-medium">Phone / எண்:</span>
                <span className="font-mono font-semibold">{displayPhone}</span>
              </div>
            )}
            {displaySlot && (
              <div className="flex justify-between">
                <span className="text-gray-500 font-medium">Slot / பூஜை:</span>
                <span className="font-semibold">{displaySlot}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-gray-400 my-2.5" />

          {/* Barcode Preview */}
          <div className="my-1.5 flex flex-col items-center">
            <svg ref={barcodeRef} className="max-w-full h-11" />
            <div className="font-mono font-bold text-[11px] tracking-widest mt-0.5 text-gray-800">
              {showingGenerated ? barcodeValue : `${barcodeValue} (Sample)`}
            </div>
            {ticketCount > 1 && (
              <div className="text-[9.5px] text-temple-maroon font-semibold mt-1">
                Prints {ticketCount} individual entry tickets (1 barcode each)
              </div>
            )}
          </div>

          {/* Clickable Ticket List when viewing last generated bill */}
          {showingGenerated && lastBill.tickets && lastBill.tickets.length > 0 && onPreviewTicket && (
            <div className="mt-2 pt-2 border-t border-dashed border-gray-300 space-y-1">
              <div className="text-[9.5px] font-bold text-gray-500 uppercase">Generated Tickets</div>
              <div className="flex flex-wrap gap-1 justify-center">
                {lastBill.tickets.map((tkt) => (
                  <button
                    key={tkt.id || tkt.ticket_code}
                    type="button"
                    onClick={() => onPreviewTicket(tkt)}
                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[10px] font-mono font-semibold text-temple-maroon transition"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{tkt.ticket_code}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-dashed border-gray-400 my-2.5" />

          {/* Footer */}
          <div className="text-[8.5px] text-gray-500 space-y-0.5 font-tamil">
            <div>{settings.ticket_footer_ta}</div>
            <div className="font-sans">{settings.ticket_footer_en}</div>
            <div className="font-bold text-gray-800 pt-1 flex items-center justify-center space-x-1">
              <Printer className="w-3 h-3 text-temple-maroon" />
              <span>*** ONE ENTRY ONLY / ஒரு முறை மட்டுமே ***</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

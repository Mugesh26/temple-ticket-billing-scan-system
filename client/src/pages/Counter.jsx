import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { printTicketBatch } from '../utils/printTicket';
import { getLabelConfig } from '../utils/labelConfig';
import ThermalTicketPreview from '../components/ThermalTicketPreview';
import LiveBillPreview from '../components/LiveBillPreview';
import {
  Plus,
  Minus,
  Printer,
  RotateCcw,
  CreditCard,
  Banknote,
  QrCode,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function Counter() {
  const { t, i18n } = useTranslation();
  const { token } = useAuth();
  const { settings } = useSettings();

  const [ticketTypes, setTicketTypes] = useState([]);
  const [quantities, setQuantities] = useState({}); // { [typeId]: number }
  const [visitDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  );
  const [paymentMode, setPaymentMode] = useState('CASH');

  const [submitting, setSubmitting] = useState(false);
  const [lastBill, setLastBill] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [previewTickets, setPreviewTickets] = useState(null);

  useEffect(() => {
    fetchTicketTypes();
  }, [token]);

  const fetchTicketTypes = async () => {
    try {
      const res = await fetch('/api/ticket-types', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const activeOnly = (data.data || []).filter((tt) => tt.is_active !== false);
        const generalOnly = activeOnly.filter((tt) =>
          tt.name_en?.toLowerCase().includes('general darshan')
        );
        setTicketTypes(generalOnly.length > 0 ? generalOnly : activeOnly);
      }
    } catch (err) {
      console.error('Error fetching ticket types:', err);
    }
  };

  // Keyboard shortcut: Enter key triggers print
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Enter' && !submitting && totalQuantity > 0) {
        if (e.target.tagName !== 'TEXTAREA') {
          handleTakePayment();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const updateQuantity = (typeId, delta) => {
    setQuantities((prev) => {
      const current = prev[typeId] || 0;
      const updated = Math.min(50, Math.max(0, current + delta));
      return { ...prev, [typeId]: updated };
    });
  };

  const setDirectQuantity = (typeId, value) => {
    const parsed = parseInt(value, 10);
    setQuantities((prev) => ({
      ...prev,
      [typeId]: isNaN(parsed) || parsed < 0 ? 0 : Math.min(50, parsed)
    }));
  };

  const clearSelection = () => {
    setQuantities({});
    setStatusMessage(null);
  };

  const totalAmount = ticketTypes.reduce((sum, tt) => {
    const qty = quantities[tt.id] || 0;
    return sum + Number(tt.price) * qty;
  }, 0);

  const totalQuantity = ticketTypes.reduce((sum, tt) => {
    return sum + (quantities[tt.id] || 0);
  }, 0);

  const handleTakePayment = async () => {
    if (totalQuantity <= 0 || submitting) return;

    setSubmitting(true);
    setStatusMessage(null);

    const items = Object.entries(quantities)
      .filter(([_, qty]) => qty > 0)
      .map(([typeId, qty]) => ({
        ticket_type_id: parseInt(typeId, 10),
        quantity: qty
      }));

    const idempotencyKey = `bill_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    try {
      const res = await fetch('/api/bills', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          items,
          payment_mode: paymentMode,
          valid_date: visitDate,
          idempotency_key: idempotencyKey
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to generate barcodes');
      }

      const createdBill = data.data;
      setLastBill(createdBill);

      setStatusMessage({
        type: 'success',
        text: t('counter.bill_created_success', {
          billNo: createdBill.bill_no,
          count: createdBill.tickets?.length || totalQuantity
        })
      });

      // Print all barcodes 2-up across 80x12mm rows in one batch job
      if (createdBill.tickets && createdBill.tickets.length > 0) {
        await printTicketBatch(createdBill.tickets, settings);
      }

      setQuantities({});
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Error generating barcodes'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReprintLastBill = async () => {
    if (!lastBill || !lastBill.tickets || lastBill.tickets.length === 0) return;
    await printTicketBatch(lastBill.tickets, settings);
    setStatusMessage({
      type: 'success',
      text: `Reprinted ${lastBill.tickets.length} barcodes (${lastBill.bill_no})`
    });
  };

  const labelCfg = getLabelConfig(settings);
  const isTamil = i18n.language.startsWith('ta');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 select-none">
      {/* Notifications */}
      {statusMessage && (
        <div
          className={`mb-5 p-4 rounded-xl flex items-center justify-between border ${
            statusMessage.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span className="font-semibold text-sm">{statusMessage.text}</span>
          </div>
          {lastBill?.tickets?.length > 0 && statusMessage.type === 'success' && (
            <button
              onClick={() => setPreviewTickets(lastBill.tickets)}
              className="text-xs bg-green-200/80 hover:bg-green-300 px-3 py-1.5 rounded-lg font-bold text-green-900 transition"
            >
              View Barcodes
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: General Darshan Ticket Selector */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between bg-temple-sandalwood-card p-4 rounded-xl border border-temple-sandalwood-border shadow-sm">
            <div>
              <h2 className="text-base font-bold text-temple-maroon">{t('counter.ticket_types')}</h2>
              <p className="text-xs text-gray-500">
                Select General Darshan ticket count for {labelCfg.widthMm}×{labelCfg.heightMm}mm ({labelCfg.columns}-up) barcode printing
              </p>
            </div>
            {lastBill && (
              <button
                type="button"
                onClick={handleReprintLastBill}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-temple-saffron-light hover:bg-temple-saffron text-white rounded-lg text-xs font-bold shadow-sm transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('counter.reprint_last')}</span>
              </button>
            )}
          </div>

          {/* General Darshan Card(s) */}
          <div className="grid grid-cols-1 gap-4">
            {ticketTypes.map((type) => {
              const qty = quantities[type.id] || 0;
              const isSelected = qty > 0;
              return (
                <div
                  key={type.id}
                  className={`p-6 rounded-2xl border-2 transition-all flex flex-col justify-between shadow-sm ${
                    isSelected
                      ? 'border-temple-maroon bg-amber-50/60 shadow-md ring-2 ring-temple-maroon/20'
                      : 'border-gray-200 bg-white hover:border-temple-gold'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-xl text-temple-maroon font-tamil">
                        {isTamil ? type.name_ta : type.name_en}
                      </h3>
                      <p className="text-sm text-gray-500 font-medium">
                        {isTamil ? type.name_en : type.name_ta}
                      </p>
                    </div>
                    <span className="text-lg font-black text-gray-900 bg-amber-100/60 px-3 py-1.5 rounded-lg">
                      {Number(type.price) === 0 ? t('counter.free') : `₹${type.price}`}
                    </span>
                  </div>

                  {/* Quick Quantity Buttons */}
                  <div className="mt-5 flex flex-wrap gap-2">
                    {[1, 2, 4, 6, 8, 10].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDirectQuantity(type.id, preset)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                          qty === preset
                            ? 'bg-temple-maroon text-white border-temple-maroon shadow'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-temple-maroon'
                        }`}
                      >
                        {preset} {preset === 1 ? 'Ticket' : 'Tickets'}
                      </button>
                    ))}
                  </div>

                  {/* Quantity Stepper */}
                  <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => updateQuantity(type.id, -1)}
                      disabled={qty === 0}
                      className="w-12 h-12 rounded-xl bg-gray-100 hover:bg-red-100 text-gray-700 hover:text-red-700 flex items-center justify-center font-bold text-lg transition disabled:opacity-30 disabled:pointer-events-none active:scale-95"
                    >
                      <Minus className="w-5 h-5" />
                    </button>

                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={qty}
                      onChange={(e) => setDirectQuantity(type.id, e.target.value)}
                      className="w-24 text-center text-2xl font-black bg-transparent border-b-2 border-temple-maroon/30 focus:border-temple-maroon outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => updateQuantity(type.id, 1)}
                      className="w-12 h-12 rounded-xl bg-temple-maroon hover:bg-temple-maroon-dark text-white flex items-center justify-center font-bold text-lg transition shadow active:scale-95"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Action Summary & Live 80x12mm Double Barcode Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-temple-sandalwood-border shadow-md space-y-4">
            {/* Show payment mode selector only when price > 0 */}
            {totalAmount > 0 && (
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  {t('counter.payment_mode')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { mode: 'CASH', label: t('counter.cash'), icon: Banknote },
                    { mode: 'UPI', label: t('counter.upi'), icon: QrCode },
                    { mode: 'CARD', label: t('counter.card'), icon: CreditCard }
                  ].map((item) => {
                    const Icon = item.icon;
                    const isSelected = paymentMode === item.mode;
                    return (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() => setPaymentMode(item.mode)}
                        className={`py-3 px-2 rounded-xl border flex flex-col items-center justify-center space-y-1 transition text-xs font-bold ${
                          isSelected
                            ? 'border-temple-maroon bg-temple-maroon text-amber-200 shadow-inner'
                            : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Summary Box */}
            <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200/60 space-y-2">
              <div className="flex justify-between text-xs text-gray-600">
                <span>Selected Tickets:</span>
                <span className="font-bold text-gray-900">{totalQuantity} tickets</span>
              </div>
              <div className="flex justify-between text-xs text-gray-600">
                <span>Label Rows ({labelCfg.widthMm}×{labelCfg.heightMm}mm, {labelCfg.columns}-up):</span>
                <span className="font-bold text-gray-900">{Math.ceil(totalQuantity / labelCfg.columns)} rows</span>
              </div>
              {totalAmount > 0 && (
                <div className="flex justify-between items-baseline pt-2 border-t border-amber-200/50">
                  <span className="text-sm font-bold text-temple-maroon">{t('counter.running_total')}</span>
                  <span className="text-2xl font-black text-gray-900">₹ {totalAmount.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleTakePayment}
                disabled={submitting || totalQuantity === 0}
                className="w-full py-4 px-6 rounded-xl bg-temple-maroon hover:bg-temple-maroon-dark text-white font-black text-base shadow-lg transition flex items-center justify-center space-x-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.99] border-2 border-temple-gold"
              >
                {submitting ? (
                  <span>{t('counter.printing_in_progress')}</span>
                ) : (
                  <>
                    <Printer className="w-5 h-5 text-amber-300" />
                    <span>Print Barcodes ({totalQuantity})</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={clearSelection}
                disabled={totalQuantity === 0}
                className="w-full py-2 rounded-lg text-xs font-semibold text-gray-500 hover:text-gray-800 disabled:opacity-30 transition"
              >
                {t('counter.clear')}
              </button>
            </div>
          </div>

          {/* Live 80x12mm Double Barcode Preview */}
          <LiveBillPreview
            visitDate={visitDate}
            totalQuantity={totalQuantity}
            lastBill={lastBill}
            onPreviewAll={() => lastBill?.tickets && setPreviewTickets(lastBill.tickets)}
          />
        </div>
      </div>

      {/* Barcode Preview Modal */}
      {previewTickets && (
        <ThermalTicketPreview
          tickets={previewTickets}
          onClose={() => setPreviewTickets(null)}
        />
      )}
    </div>
  );
}

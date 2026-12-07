import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { printTicket } from '../utils/printTicket';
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
  AlertCircle,
  Clock,
  User,
  Phone,
  Calendar,
  Sparkles
} from 'lucide-react';

export default function Counter() {
  const { t, i18n } = useTranslation();
  const { token } = useAuth();
  const { settings } = useSettings();

  const [ticketTypes, setTicketTypes] = useState([]);
  const [quantities, setQuantities] = useState({}); // { [typeId]: number }
  const [devoteeName, setDevoteeName] = useState('');
  const [devoteePhone, setDevoteePhone] = useState('');
  const [visitDate, setVisitDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  );
  const [slot, setSlot] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');

  const [submitting, setSubmitting] = useState(false);
  const [lastBill, setLastBill] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: '' }
  const [previewTicket, setPreviewTicket] = useState(null);

  // Fetch ticket types on mount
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
        setTicketTypes(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching ticket types:', err);
    }
  };

  // Keyboard shortcut: Enter key triggers payment & print
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Enter' && !submitting && totalQuantity > 0) {
        // Prevent firing if focused inside an input other than barcode/standard
        if (e.target.tagName !== 'TEXTAREA') {
          handleTakePayment();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const updateQuantity = (typeId, delta) => {
    setQuantities(prev => {
      const current = prev[typeId] || 0;
      const updated = Math.max(0, current + delta);
      return { ...prev, [typeId]: updated };
    });
  };

  const setDirectQuantity = (typeId, value) => {
    const parsed = parseInt(value, 10);
    setQuantities(prev => ({
      ...prev,
      [typeId]: isNaN(parsed) || parsed < 0 ? 0 : parsed
    }));
  };

  const clearSelection = () => {
    setQuantities({});
    setDevoteeName('');
    setDevoteePhone('');
    setSlot('');
    setStatusMessage(null);
  };

  // Compute totals
  const totalAmount = ticketTypes.reduce((sum, tt) => {
    const qty = quantities[tt.id] || 0;
    return sum + (Number(tt.price) * qty);
  }, 0);

  const totalQuantity = ticketTypes.reduce((sum, tt) => {
    return sum + (quantities[tt.id] || 0);
  }, 0);

  const selectedItems = ticketTypes
    .filter((tt) => (quantities[tt.id] || 0) > 0)
    .map((tt) => ({
      id: tt.id,
      name_en: tt.name_en,
      name_ta: tt.name_ta,
      price: tt.price,
      quantity: quantities[tt.id]
    }));

  const handleTakePayment = async () => {
    if (totalQuantity <= 0 || submitting) return;

    setSubmitting(true);
    setStatusMessage(null);

    const items = Object.entries(quantities)
      .filter(([_, qty]) => qty > 0)
      .map(([typeId, qty]) => ({
        ticket_type_id: parseInt(typeId, 10),
        quantity: qty,
        slot: slot || undefined
      }));

    // Idempotency key to guarantee no duplicate bills on rapid double clicking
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
          devotee_name: devoteeName.trim() || undefined,
          devotee_phone: devoteePhone.trim() || undefined,
          valid_date: visitDate,
          idempotency_key: idempotencyKey
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to create bill');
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

      // Automatically print each ticket
      if (createdBill.tickets && createdBill.tickets.length > 0) {
        for (const ticket of createdBill.tickets) {
          await printTicket(ticket, settings);
        }
      }

      // Reset cart
      setQuantities({});
      setDevoteeName('');
      setDevoteePhone('');
      setSlot('');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Error creating bill'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReprintLastBill = async () => {
    if (!lastBill || !lastBill.tickets || lastBill.tickets.length === 0) return;
    for (const ticket of lastBill.tickets) {
      await printTicket(ticket, settings);
    }
    setStatusMessage({
      type: 'success',
      text: `Reprinted last bill ${lastBill.bill_no} (${lastBill.tickets.length} tickets)`
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 select-none">
      
      {/* Notifications */}
      {statusMessage && (
        <div className={`mb-5 p-4 rounded-xl flex items-center justify-between border ${
          statusMessage.type === 'success' 
            ? 'bg-green-50 border-green-300 text-green-800' 
            : 'bg-red-50 border-red-300 text-red-800'
        }`}>
          <div className="flex items-center space-x-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span className="font-semibold text-sm">{statusMessage.text}</span>
          </div>
          {lastBill && statusMessage.type === 'success' && (
            <button
              onClick={() => setPreviewTicket(lastBill.tickets[0])}
              className="text-xs bg-green-200/80 hover:bg-green-300 px-3 py-1.5 rounded-lg font-bold text-green-900 transition"
            >
              View Preview
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Ticket Types Large Touch Cards */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between bg-temple-sandalwood-card p-4 rounded-xl border border-temple-sandalwood-border shadow-sm">
            <div>
              <h2 className="text-base font-bold text-temple-maroon">{t('counter.ticket_types')}</h2>
              <p className="text-xs text-gray-500">{t('counter.subtitle')}</p>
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

          {/* Grid of Ticket Types */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {ticketTypes.map((type) => {
              const qty = quantities[type.id] || 0;
              const isSelected = qty > 0;
              const isTamil = i18n.language.startsWith('ta');
              return (
                <div
                  key={type.id}
                  className={`p-4 rounded-2xl border-2 transition-all flex flex-col justify-between shadow-sm ${
                    isSelected
                      ? 'border-temple-maroon bg-amber-50/60 shadow-md ring-2 ring-temple-maroon/20'
                      : 'border-gray-200 bg-white hover:border-temple-gold'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-base text-temple-maroon font-tamil">
                          {isTamil ? type.name_ta : type.name_en}
                        </h3>
                        <p className="text-xs text-gray-500 font-medium">
                          {isTamil ? type.name_en : type.name_ta}
                        </p>
                      </div>
                      <span className="text-base font-black text-gray-900 bg-amber-100/60 px-2.5 py-1 rounded-lg">
                        {Number(type.price) === 0 ? t('counter.free') : `₹${type.price}`}
                      </span>
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => updateQuantity(type.id, -1)}
                      disabled={qty === 0}
                      className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-red-100 text-gray-700 hover:text-red-700 flex items-center justify-center font-bold text-lg transition disabled:opacity-30 disabled:pointer-events-none active:scale-95"
                    >
                      <Minus className="w-5 h-5" />
                    </button>

                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={qty}
                      onChange={(e) => setDirectQuantity(type.id, e.target.value)}
                      className="w-16 text-center text-lg font-black bg-transparent border-b-2 border-temple-maroon/30 focus:border-temple-maroon outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => updateQuantity(type.id, 1)}
                      className="w-10 h-10 rounded-xl bg-temple-maroon hover:bg-temple-maroon-dark text-white flex items-center justify-center font-bold text-lg transition shadow active:scale-95"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Devotee Info, Payment Mode, & Total */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-temple-sandalwood-border shadow-md space-y-4">
            
            <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider pb-2 border-b border-gray-100 flex items-center space-x-2">
              <User className="w-4 h-4 text-temple-saffron" />
              <span>Devotee & Visit Details</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t('counter.devotee_name')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    value={devoteeName}
                    onChange={(e) => setDevoteeName(e.target.value)}
                    placeholder="Sundaram / சுந்தரம்"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-temple-saffron outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t('counter.devotee_phone')}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="tel"
                    value={devoteePhone}
                    onChange={(e) => setDevoteePhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-temple-saffron outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t('counter.visit_date')}
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-temple-saffron outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t('counter.slot')}
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    value={slot}
                    onChange={(e) => setSlot(e.target.value)}
                    placeholder="Morning / Sayarakshai"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-temple-saffron outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Mode Selector */}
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

            {/* Summary Box */}
            <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200/60 space-y-2">
              <div className="flex justify-between text-xs text-gray-600">
                <span>Selected Tickets:</span>
                <span className="font-bold text-gray-900">{totalQuantity} tickets</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-amber-200/50">
                <span className="text-sm font-bold text-temple-maroon">{t('counter.running_total')}</span>
                <span className="text-2xl font-black text-gray-900">₹ {totalAmount.toFixed(2)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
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
                    <span>{t('counter.take_payment_print')}</span>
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

          {/* Live Bill Preview directly below Devotee & Visit Details */}
          <LiveBillPreview
            selectedItems={selectedItems}
            devoteeName={devoteeName}
            devoteePhone={devoteePhone}
            visitDate={visitDate}
            slot={slot}
            paymentMode={paymentMode}
            totalAmount={totalAmount}
            totalQuantity={totalQuantity}
            lastBill={lastBill}
            onPreviewTicket={(tkt) => setPreviewTicket(tkt)}
          />
        </div>

      </div>

      {/* Ticket Preview Modal */}
      {previewTicket && (
        <ThermalTicketPreview
          ticket={previewTicket}
          onClose={() => setPreviewTicket(null)}
        />
      )}

    </div>
  );
}

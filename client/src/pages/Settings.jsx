import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { printTicket } from '../utils/printTicket';
import { 
  Settings as SettingsIcon, 
  Printer, 
  Building, 
  Save, 
  Network, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { token } = useAuth();
  const { settings, setSettings, printers, updateSettingLocal } = useSettings();

  const [formData, setFormData] = useState({ ...settings });
  const [statusMsg, setStatusMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      const d = await res.json();
      if (!res.ok) throw new Error(d.message || 'Failed to save settings');

      setSettings(formData);
      updateSettingLocal('selected_printer', formData.selected_printer);
      setStatusMsg({ type: 'success', text: t('common.success') + ': Settings updated successfully' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrint = async () => {
    const testTicket = {
      ticket_code: 'T20261127999999',
      ticket_type_name_en: 'Test Darshan Pass',
      ticket_type_name_ta: 'மாதிரி தரிசன அனுமதி',
      price: 0,
      bill_no: 'B20261127999999',
      devotee_name: 'Test Devotee / பக்தர்',
      valid_date: new Date().toISOString().slice(0, 10),
      slot: 'Test Print'
    };
    await printTicket(testTicket, formData);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 select-none space-y-6">
      
      <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-temple-maroon">{t('settings.title')}</h2>
          <p className="text-xs text-gray-500">Configure temple details, 80mm thermal printer, and gate parameters</p>
        </div>
        <button
          onClick={handleTestPrint}
          className="flex items-center space-x-1.5 px-3 py-2 bg-temple-saffron hover:bg-temple-saffron-dark text-white rounded-lg text-xs font-bold shadow-sm transition"
        >
          <Printer className="w-4 h-4" />
          <span>{t('settings.test_print')}</span>
        </button>
      </div>

      {statusMsg && (
        <div className={`p-4 rounded-xl flex items-center space-x-2 text-xs font-semibold ${
          statusMsg.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <AlertCircle className="w-4 h-4 text-red-600" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Temple Information */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-gray-800 flex items-center space-x-2">
            <Building className="w-4 h-4 text-temple-saffron" />
            <span>{t('settings.temple_info')}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">{t('settings.temple_name_en')}</label>
              <input
                type="text"
                value={formData.temple_name_en || ''}
                onChange={(e) => handleChange('temple_name_en', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1 font-tamil">{t('settings.temple_name_ta')}</label>
              <input
                type="text"
                value={formData.temple_name_ta || ''}
                onChange={(e) => handleChange('temple_name_ta', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron font-tamil"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">{t('settings.address_en')}</label>
              <input
                type="text"
                value={formData.temple_address_en || ''}
                onChange={(e) => handleChange('temple_address_en', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1 font-tamil">{t('settings.address_ta')}</label>
              <input
                type="text"
                value={formData.temple_address_ta || ''}
                onChange={(e) => handleChange('temple_address_ta', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron font-tamil"
              />
            </div>
          </div>
        </div>

        {/* Ticket Layout & Printer */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-gray-800 flex items-center space-x-2">
            <Printer className="w-4 h-4 text-temple-maroon" />
            <span>Thermal Printer & Ticket Footer Notice</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">{t('settings.gate_name')}</label>
              <input
                type="text"
                value={formData.gate_name || ''}
                onChange={(e) => handleChange('gate_name', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">{t('settings.printer_selection')}</label>
              {printers.length > 0 ? (
                <select
                  value={formData.selected_printer || ''}
                  onChange={(e) => handleChange('selected_printer', e.target.value)}
                  className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron"
                >
                  <option value="">Default OS Printer</option>
                  {printers.map(p => (
                    <option key={p.name} value={p.name}>{p.name} {p.isDefault ? '(Default)' : ''}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="POS-80 / Thermal Printer / Empty for default"
                  value={formData.selected_printer || ''}
                  onChange={(e) => handleChange('selected_printer', e.target.value)}
                  className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron"
                />
              )}
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">{t('settings.ticket_footer_en')}</label>
              <input
                type="text"
                value={formData.ticket_footer_en || ''}
                onChange={(e) => handleChange('ticket_footer_en', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1 font-tamil">{t('settings.ticket_footer_ta')}</label>
              <input
                type="text"
                value={formData.ticket_footer_ta || ''}
                onChange={(e) => handleChange('ticket_footer_ta', e.target.value)}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-temple-saffron font-tamil"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center space-x-2 px-6 py-3 bg-temple-maroon hover:bg-temple-maroon-dark text-white rounded-xl text-sm font-bold shadow-lg transition disabled:opacity-50"
          >
            <Save className="w-4 h-4 text-amber-300" />
            <span>{saving ? t('common.loading') : t('settings.save_settings')}</span>
          </button>
        </div>

      </form>

    </div>
  );
}

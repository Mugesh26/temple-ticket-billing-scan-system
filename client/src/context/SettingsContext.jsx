import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const { token } = useAuth();
  const [settings, setSettings] = useState({
    temple_name_en: 'Ashtabhuja Perumal Kovil Temple',
    temple_name_ta: 'அருள்மிகு அஷ்டபுஜ பெருமாள் திருக்கோயில்',
    temple_address_en: 'Kanchipuram, Tamil Nadu - 631501',
    temple_address_ta: 'காஞ்சிபுரம், தமிழ்நாடு - 631501',
    ticket_footer_en: 'Valid for single entry only on the date of issue. No refunds.',
    ticket_footer_ta: 'வழங்கப்பட்ட தேதியில் ஒரு முறை மட்டுமே செல்லுபடியாகும். கட்டணம் திரும்பப் பெறப்படாது.',
    gate_name: 'Main Gopuram Gate',
    selected_printer: localStorage.getItem('temple_printer') || ''
  });

  const [printers, setPrinters] = useState([]);

  useEffect(() => {
    async function fetchSettings() {
      if (!token) return;
      try {
        const res = await fetch('/api/settings', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSettings(prev => ({
            ...prev,
            ...data.data,
            selected_printer: localStorage.getItem('temple_printer') || data.data.selected_printer || ''
          }));
        }
      } catch (err) {
        console.error('Error fetching settings:', err);
      }
    }

    fetchSettings();

    // Query available printers from Electron if present
    if (window.electronAPI && typeof window.electronAPI.getPrinters === 'function') {
      window.electronAPI.getPrinters().then(list => {
        if (Array.isArray(list)) {
          setPrinters(list);
        }
      }).catch(err => console.warn('Could not query printers:', err));
    }
  }, [token]);

  const updateSettingLocal = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    if (key === 'selected_printer') {
      localStorage.setItem('temple_printer', value);
    }
  };

  return (
    <SettingsContext.Provider value={{ settings, setSettings, printers, updateSettingLocal }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

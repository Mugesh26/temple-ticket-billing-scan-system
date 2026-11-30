import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { playValidBeep, playInvalidBeep, playWarningBeep } from '../utils/audio';
import { 
  ScanLine, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  RotateCcw, 
  Clock, 
  Ticket, 
  User, 
  ShieldAlert, 
  HelpCircle,
  Building
} from 'lucide-react';

export default function GateScan() {
  const { t, i18n } = useTranslation();
  const { token } = useAuth();
  const { settings } = useSettings();

  const [ticketInput, setTicketInput] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [isManualMode, setIsManualMode] = useState(false);
  const [recentScans, setRecentScans] = useState([]);
  const [scanning, setScanning] = useState(false);

  // Scan result state: null | { result: 'VALID'|'ALREADY_USED'|'NOT_FOUND'|'CANCELLED'|'WRONG_DATE'|'EXPIRED', message: '', ticket: {} }
  const [scanResult, setScanResult] = useState(null);
  const [countdown, setCountdown] = useState(3);

  const barcodeInputRef = useRef(null);
  const resetTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  // Keep auto-focus on scanner input unless in manual mode
  useEffect(() => {
    const focusScanner = () => {
      if (!isManualMode && barcodeInputRef.current) {
        barcodeInputRef.current.focus();
      }
    };

    focusScanner();
    const interval = setInterval(focusScanner, 1000);
    const handleClick = () => focusScanner();
    window.addEventListener('click', handleClick);

    return () => {
      clearInterval(interval);
      window.removeEventListener('click', handleClick);
    };
  }, [isManualMode, scanResult]);

  // Fetch recent scans on mount
  useEffect(() => {
    fetchRecentScans();
  }, [token]);

  const fetchRecentScans = async () => {
    try {
      const res = await fetch('/api/scan/recent?limit=25', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setRecentScans(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching recent scans:', err);
    }
  };

  // Process ticket scan code
  const processScan = async (code) => {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode || scanning) return;

    setScanning(true);
    setTicketInput('');
    setManualCode('');

    // Clear any previous auto-reset timer
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ticket_code: cleanCode,
          gate_name: settings.gate_name || 'Main Gate'
        })
      });

      const data = await res.json();
      setScanResult(data);

      // Play audio feedback based on status
      if (data.result === 'VALID') {
        playValidBeep();
      } else if (data.result === 'WRONG_DATE') {
        playWarningBeep();
      } else {
        playInvalidBeep();
      }

      // Refresh recent logs
      fetchRecentScans();

      // Start 3-second auto-reset countdown
      setCountdown(3);
      countdownIntervalRef.current = setInterval(() => {
        setCountdown((prev) => (prev > 1 ? prev - 1 : 1));
      }, 1000);

      resetTimerRef.current = setTimeout(() => {
        setScanResult(null);
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        if (barcodeInputRef.current) barcodeInputRef.current.focus();
      }, 3000);

    } catch (err) {
      console.error('Scan error:', err);
      setScanResult({
        result: 'NOT_FOUND',
        message: 'Network error communicating with server',
        message_ta: 'சர்வர் தொடர்பு பிழை'
      });
      playInvalidBeep();
    } finally {
      setScanning(false);
    }
  };

  // Keyboard wedge scanner handler: detects Enter key
  const handleScannerKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      processScan(ticketInput);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    processScan(manualCode);
    setIsManualMode(false);
  };

  const isTamil = i18n.language.startsWith('ta');

  // Determine flash screen theme
  let flashBg = 'bg-gray-100';
  let FlashIcon = ScanLine;
  let flashTitle = t('gate.ready_prompt');
  let flashSubtitle = '';

  if (scanResult) {
    if (scanResult.result === 'VALID') {
      flashBg = 'bg-green-600 text-white';
      FlashIcon = CheckCircle;
      flashTitle = isTamil ? 'செல்லுபடியாகும் - உள்ளே செல்லலாம்' : 'VALID TICKET - ENTRY GRANTED';
      flashSubtitle = isTamil ? scanResult.message_ta : scanResult.message;
    } else if (scanResult.result === 'WRONG_DATE') {
      flashBg = 'bg-amber-500 text-white';
      FlashIcon = AlertTriangle;
      flashTitle = isTamil ? 'தவறான தரிசன தேதி' : 'WRONG DATE - ENTRY DENIED';
      flashSubtitle = isTamil ? scanResult.message_ta : scanResult.message;
    } else {
      flashBg = 'bg-red-600 text-white';
      FlashIcon = XCircle;
      flashTitle = isTamil ? 'செல்லுபடியாகாது - அனுமதி இல்லை' : 'INVALID - ENTRY DENIED';
      flashSubtitle = isTamil ? (scanResult.message_ta || scanResult.message) : scanResult.message;
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col select-none">
      
      {/* Hidden auto-focused scanner input for keyboard-wedge barcode scanner */}
      <input
        ref={barcodeInputRef}
        type="text"
        value={ticketInput}
        onChange={(e) => setTicketInput(e.target.value)}
        onKeyDown={handleScannerKeyDown}
        className="opacity-0 absolute pointer-events-none w-0 h-0"
        autoFocus
      />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        
        {/* Main Scanning Flash Panel (Col 8) */}
        <div className={`lg:col-span-8 p-6 flex flex-col justify-between transition-colors duration-200 ${
          scanResult ? flashBg : 'bg-gradient-to-b from-amber-50/60 to-temple-sandalwood-light'
        }`}>
          
          {/* Top Bar: Gate name and mode switch */}
          <div className="flex items-center justify-between">
            <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-bold ${
              scanResult ? 'bg-black/20 text-white' : 'bg-temple-maroon text-amber-200 shadow'
            }`}>
              <Building className="w-4 h-4" />
              <span>{settings.gate_name || 'Main South Gopuram Gate'}</span>
            </div>

            <button
              onClick={() => setIsManualMode(!isManualMode)}
              className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition ${
                scanResult 
                  ? 'bg-black/20 text-white hover:bg-black/30' 
                  : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 shadow-sm'
              }`}
            >
              {isManualMode ? 'Switch to Auto Scanner' : t('gate.manual_entry')}
            </button>
          </div>

          {/* Central Flash Display Area */}
          <div className="my-auto text-center py-8">
            <div className="flex justify-center mb-6">
              <div className={`p-6 rounded-full transition-all transform duration-150 ${
                scanResult ? 'bg-white/20 scale-110' : 'bg-temple-maroon/10'
              }`}>
                <FlashIcon className={`w-28 h-28 sm:w-36 sm:h-36 ${
                  scanResult ? 'text-white drop-shadow-md animate-pulse' : 'text-temple-maroon'
                }`} />
              </div>
            </div>

            <h1 className={`text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight font-tamil ${
              scanResult ? 'text-white' : 'text-temple-maroon'
            }`}>
              {flashTitle}
            </h1>

            <p className={`mt-2 text-base sm:text-xl font-semibold max-w-xl mx-auto ${
              scanResult ? 'text-white/95' : 'text-gray-600'
            }`}>
              {flashSubtitle || (isTamil ? 'டிக்கெட்டை ஸ்கேனரின் கீழ் காட்டவும்' : 'Present ticket under the barcode scanner')}
            </p>

            {/* Ticket details if available */}
            {scanResult && scanResult.ticket && (
              <div className="mt-6 max-w-md mx-auto bg-black/20 backdrop-blur-md rounded-2xl p-5 text-white text-left shadow-lg border border-white/20">
                <div className="flex justify-between items-center pb-2 border-b border-white/20">
                  <span className="text-xs uppercase font-bold text-white/80">Ticket Code:</span>
                  <span className="font-mono font-black text-sm tracking-widest">{scanResult.ticket.ticket_code}</span>
                </div>
                
                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-white/80">{t('gate.ticket_type')}:</span>
                    <span className="font-bold text-sm font-tamil">
                      {isTamil ? scanResult.ticket.ticket_type_name_ta : scanResult.ticket.ticket_type_name_en}
                    </span>
                  </div>
                  {scanResult.ticket.devotee_name && (
                    <div className="flex justify-between">
                      <span className="text-white/80">{t('gate.devotee')}:</span>
                      <span className="font-semibold">{scanResult.ticket.devotee_name}</span>
                    </div>
                  )}
                  {scanResult.ticket.used_at && (
                    <div className="flex justify-between">
                      <span className="text-white/80">{t('gate.scanned_at')}:</span>
                      <span className="font-semibold">{new Date(scanResult.ticket.used_at).toLocaleTimeString('en-IN')}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Auto reset indicator */}
            {scanResult && (
              <div className="mt-6 inline-flex items-center space-x-2 text-xs font-bold text-white/90 bg-black/30 px-4 py-1.5 rounded-full">
                <Clock className="w-3.5 h-3.5 animate-spin" />
                <span>Auto-reset in {countdown}s...</span>
              </div>
            )}
          </div>

          {/* Bottom Controls / Manual Code Input */}
          <div>
            {isManualMode ? (
              <form onSubmit={handleManualSubmit} className="max-w-md mx-auto flex space-x-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Enter ticket code (e.g. T20261127000001)"
                  className="flex-1 px-4 py-3 rounded-xl border border-gray-300 shadow-inner font-mono text-sm outline-none focus:ring-2 focus:ring-temple-saffron"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-6 py-3 bg-temple-maroon hover:bg-temple-maroon-dark text-white rounded-xl font-bold text-sm shadow transition"
                >
                  {t('gate.submit_code')}
                </button>
              </form>
            ) : (
              <div className="text-center text-xs text-gray-500 font-medium">
                Scanner ready • Keyboard-wedge mode active • Auto-refocus enabled
              </div>
            )}
          </div>

        </div>

        {/* Right Sidebar: Recent Gate Scans Log (Col 4) */}
        <div className="lg:col-span-4 bg-white border-l border-temple-sandalwood-border p-4 flex flex-col justify-between overflow-hidden">
          
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-temple-saffron" />
                <h2 className="font-bold text-sm text-gray-800">{t('gate.recent_scans')}</h2>
              </div>
              <button
                onClick={fetchRecentScans}
                className="p-1 rounded-md text-gray-400 hover:text-gray-700 transition"
                title="Refresh logs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* List of recent scans */}
            <div className="mt-3 space-y-2 overflow-y-auto max-h-[75vh] pr-1">
              {recentScans.length === 0 ? (
                <div className="text-center py-8 text-xs text-gray-400">
                  No scans logged yet today
                </div>
              ) : (
                recentScans.map((log) => {
                  const isValid = log.result === 'VALID';
                  const isWrongDate = log.result === 'WRONG_DATE';
                  const scanTime = new Date(log.scanned_at).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  });

                  return (
                    <div
                      key={log.id}
                      className={`p-3 rounded-xl border transition-all text-xs flex items-center justify-between ${
                        isValid
                          ? 'border-green-200 bg-green-50/60'
                          : isWrongDate
                          ? 'border-amber-200 bg-amber-50/60'
                          : 'border-red-200 bg-red-50/60'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center space-x-2">
                          <span className={`font-mono font-bold ${
                            isValid ? 'text-green-800' : isWrongDate ? 'text-amber-800' : 'text-red-800'
                          }`}>
                            {log.ticket_code}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                            isValid ? 'bg-green-200 text-green-900' : isWrongDate ? 'bg-amber-200 text-amber-900' : 'bg-red-200 text-red-900'
                          }`}>
                            {log.result}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-600 font-medium">
                          {isTamil ? (log.ticket_type_name_ta || log.ticket_type_name_en) : log.ticket_type_name_en || '-'}
                          {log.devotee_name ? ` • ${log.devotee_name}` : ''}
                        </div>
                      </div>

                      <div className="text-right text-[10px] text-gray-400 font-mono">
                        {scanTime}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}

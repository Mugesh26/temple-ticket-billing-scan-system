import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { Building2, KeyRound, User, AlertCircle, LogIn, Globe2 } from 'lucide-react';

export default function Login() {
  const { t, i18n } = useTranslation();
  const { user, login } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [dbWarning, setDbWarning] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.role === 'GATE') {
        navigate('/gate', { replace: true });
      } else {
        navigate('/counter', { replace: true });
      }
    }
  }, [user, navigate]);

  useEffect(() => {
    fetch('/api/health')
      .then(res => res.json())
      .then(data => {
        if (data.status !== 'healthy') {
          setDbWarning(true);
        }
      })
      .catch(() => setDbWarning(true));
  }, []);

  const toggleLanguage = () => {
    const nextLang = i18n.language.startsWith('ta') ? 'en' : 'ta';
    i18n.changeLanguage(nextLang);
    localStorage.setItem('temple_lang', nextLang);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || t('login.invalid_credentials'));
      }

      login(data.token, data.user);

      // Route based on role
      if (data.user.role === 'GATE') {
        navigate('/gate', { replace: true });
      } else {
        navigate('/counter', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-temple-sandalwood-light via-temple-sandalwood to-amber-100/50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      
      {/* Top right language switch */}
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleLanguage}
          type="button"
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white/80 hover:bg-white border border-temple-maroon/20 text-temple-maroon text-xs font-bold shadow-sm transition"
        >
          <Globe2 className="w-3.5 h-3.5 text-temple-saffron" />
          <span>{i18n.language.startsWith('ta') ? 'English' : 'தமிழ்'}</span>
        </button>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex p-3 bg-temple-maroon rounded-2xl shadow-lg border-2 border-temple-gold mb-3">
          <Building2 className="w-10 h-10 text-amber-300" />
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-temple-maroon tracking-wide">
          {i18n.language.startsWith('ta') ? settings.temple_name_ta : settings.temple_name_en}
        </h2>
        <p className="mt-1 text-sm text-temple-saffron-dark font-semibold">
          {t('app_title')}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-xl rounded-2xl sm:px-10 border border-temple-sandalwood-border">
          
          <div className="mb-6 text-center">
            <h3 className="text-lg font-bold text-gray-800">{t('login.title')}</h3>
            <p className="text-xs text-gray-500 mt-1">{t('login.subtitle')}</p>
          </div>

          {dbWarning && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">PostgreSQL Not Connected:</span> Ensure PostgreSQL service is running on the Server PC, or configure your database credentials.
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center space-x-2 text-red-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                {t('login.username')}
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <User className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-temple-saffron focus:border-temple-saffron outline-none"
                  placeholder="admin / counter1 / gate1"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                {t('login.password')}
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <KeyRound className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-temple-saffron focus:border-temple-saffron outline-none"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center space-x-2 py-3 px-4 border border-transparent rounded-lg shadow-md text-sm font-bold text-white bg-temple-maroon hover:bg-temple-maroon-dark focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-temple-maroon transition duration-150 disabled:opacity-50"
            >
              {loading ? (
                <span>{t('common.loading')}</span>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-temple-gold" />
                  <span>{t('login.sign_in')}</span>
                </>
              )}
            </button>
          </form>

          {/* Quick info credentials hint for operators */}
          <div className="mt-6 pt-4 border-t border-gray-100 text-center space-y-2">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Quick Fill Test Accounts:</span>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => { setUsername('admin'); setPassword('TempleAdmin@2026'); }}
                className="px-2.5 py-1 text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded font-medium transition"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => { setUsername('counter1'); setPassword('Counter@2026'); }}
                className="px-2.5 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300 rounded font-medium transition"
              >
                Counter
              </button>
              <button
                type="button"
                onClick={() => { setUsername('gate1'); setPassword('Gate@2026'); }}
                className="px-2.5 py-1 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded font-medium transition"
              >
                Gate
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

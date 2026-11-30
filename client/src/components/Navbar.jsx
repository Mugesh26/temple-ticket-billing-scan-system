import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { 
  CreditCard, 
  ScanLine, 
  ShieldCheck, 
  BarChart3, 
  Settings as SettingsIcon, 
  LogOut, 
  Globe2,
  Building2
} from 'lucide-react';

export default function Navbar() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const location = useLocation();

  if (!user) return null;

  const currentLang = i18n.language || 'ta';

  const toggleLanguage = () => {
    const nextLang = currentLang.startsWith('ta') ? 'en' : 'ta';
    i18n.changeLanguage(nextLang);
    localStorage.setItem('temple_lang', nextLang);
  };

  const templeTitle = currentLang.startsWith('ta')
    ? (settings.temple_name_ta || 'அருள்மிகு அஷ்டபுஜ பெருமாள் திருக்கோயில்')
    : (settings.temple_name_en || 'Ashtabhuja Perumal Kovil Temple');

  // Role-based navigation items
  const navItems = [];

  if (user.role === 'ADMIN' || user.role === 'COUNTER') {
    navItems.push({
      to: '/counter',
      label: t('nav.counter'),
      icon: CreditCard
    });
  }

  if (user.role === 'ADMIN' || user.role === 'GATE') {
    navItems.push({
      to: '/gate',
      label: t('nav.gate_scan'),
      icon: ScanLine
    });
  }

  if (user.role === 'ADMIN') {
    navItems.push({
      to: '/admin',
      label: t('nav.admin'),
      icon: ShieldCheck
    });
    navItems.push({
      to: '/reports',
      label: t('nav.reports'),
      icon: BarChart3
    });
    navItems.push({
      to: '/settings',
      label: t('nav.settings'),
      icon: SettingsIcon
    });
  }

  return (
    <header className="bg-temple-maroon text-white shadow-md border-b-2 border-temple-gold select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand & Temple Title */}
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-temple-saffron rounded-lg shadow-inner text-white">
              <Building2 className="w-6 h-6 text-amber-100" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-wide text-amber-200">
                {templeTitle}
              </h1>
              <div className="text-xs text-amber-100/80 font-medium">
                {t('app_title')}
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex space-x-1 lg:space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-temple-maroon-dark text-amber-300 shadow-inner border border-temple-gold/40'
                      : 'text-amber-100/90 hover:bg-temple-maroon-light hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 text-amber-300" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Language Switch, User Badge & Logout */}
          <div className="flex items-center space-x-3">
            
            {/* Language Switch Button */}
            <button
              onClick={toggleLanguage}
              type="button"
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-temple-maroon-dark hover:bg-temple-maroon-light border border-temple-gold/50 text-amber-200 text-xs font-bold transition shadow-sm"
              title="Switch language / மொழியை மாற்றுக"
            >
              <Globe2 className="w-3.5 h-3.5 text-amber-300" />
              <span>{currentLang.startsWith('ta') ? 'English' : 'தமிழ்'}</span>
            </button>

            {/* User Profile Badge */}
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-amber-100">{user.name}</span>
              <span className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                {t(`roles.${user.role}`)}
              </span>
            </div>

            {/* Logout Button */}
            <button
              onClick={logout}
              type="button"
              className="p-2 rounded-lg bg-temple-maroon-dark hover:bg-red-800 text-amber-200 hover:text-white transition shadow-sm"
              title={t('nav.logout')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>
    </header>
  );
}

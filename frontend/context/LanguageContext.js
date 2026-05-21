/**
 * LanguageContext.js - Global multilingual context for VisionForge AI
 * Provides language state and translation helpers to all components.
 */
import { createContext, useContext, useState, useEffect } from 'react';
import Cookies from 'js-cookie';
import api from '../utils/api';

const LanguageContext = createContext(null);

// Fallback UI strings for offline/loading scenarios
const FALLBACK_UI = {
  app_name: 'VisionForge AI',
  login: 'Login',
  dashboard: 'Dashboard',
  annotate: 'Annotate',
  submit: 'Submit',
  leaderboard: 'Leaderboard',
  points: 'Points',
  badges: 'Badges',
};

export const SUPPORTED_LANGS = [
  { code: 'en', name: 'English',    native: 'English' },
  { code: 'hi', name: 'Hindi',      native: 'हिन्दी' },
  { code: 'mr', name: 'Marathi',    native: 'मराठी' },
  { code: 'ta', name: 'Tamil',      native: 'தமிழ்' },
  { code: 'te', name: 'Telugu',     native: 'తెలుగు' },
  { code: 'kn', name: 'Kannada',    native: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'Malayalam',  native: 'മലയാളം' },
  { code: 'bn', name: 'Bengali',    native: 'বাংলা' },
  { code: 'gu', name: 'Gujarati',   native: 'ગુજરાતી' },
  { code: 'pa', name: 'Punjabi',    native: 'ਪੰਜਾਬੀ' },
];

export function LanguageProvider({ children }) {
  // Read persisted language from cookie (default English)
  const [lang, setLangState] = useState('en');
  const [translations, setTranslations] = useState({});

  useEffect(() => {
    const saved = Cookies.get('ba_lang') || 'en';
    setLangState(saved);
    loadTranslations(saved);
  }, []);

  /** Load label translations for selected language from API */
  async function loadTranslations(code) {
    try {
      const res = await api.get(`/api/translations/${code}`);
      setTranslations(res.data.translations || {});
    } catch (e) {
      console.warn('Could not load translations:', e.message);
    }
  }

  /** Change language and persist to cookie */
  function setLang(code) {
    setLangState(code);
    Cookies.set('ba_lang', code, { expires: 365 });
    loadTranslations(code);
  }

  /**
   * Translate an object detection label.
   * Looks up in the fetched translation dictionary first.
   */
  function t(label) {
    if (!label) return '';
    const key = label.toLowerCase().replace(/ /g, '_');
    return translations[key] || FALLBACK_UI[key] || label;
  }

  /** Get current language name (native) */
  const currentLang = SUPPORTED_LANGS.find(l => l.code === lang) || SUPPORTED_LANGS[0];

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, translations, currentLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

/** Hook to consume language context */
export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be inside LanguageProvider');
  return ctx;
}

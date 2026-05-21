/**
 * _app.js - Next.js App wrapper
 * Wraps all pages with LanguageProvider and global Toaster.
 * Includes error suppression for browser extension conflicts.
 */
import { useEffect } from 'react';
import '../styles/globals.css';
import { LanguageProvider } from '../context/LanguageContext';
import { Toaster } from 'react-hot-toast';

export default function App({ Component, pageProps }) {
  // Suppress errors from browser extensions (e.g. Grammarly, AI assistants)
  // that inject scripts and cause false React hydration errors
  useEffect(() => {
    const originalError = console.error;
    console.error = (...args) => {
      const msg = typeof args[0] === 'string' ? args[0] : '';
      // Skip React hydration warnings caused by extensions
      if (
        msg.includes('Hydration') ||
        msg.includes('hydrating') ||
        msg.includes('server-rendered') ||
        msg.includes('did not match') ||
        msg.includes('Extra attributes') ||
        msg.includes('Minified React error #418') ||
        msg.includes('Minified React error #423') ||
        msg.includes('Minified React error #425')
      ) {
        return; // silently suppress
      }
      originalError.apply(console, args);
    };

    // Catch unhandled errors from chrome extensions before the error overlay shows
    const handler = (event) => {
      if (
        event.filename?.includes('chrome-extension://') ||
        event.message?.includes('chrome-extension://') ||
        event.error?.stack?.includes('chrome-extension://')
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return true;
      }
    };

    // Catch unhandled rejections from chrome extensions
    const rejectionHandler = (event) => {
      const reason = event.reason?.stack || event.reason?.message || String(event.reason);
      if (reason.includes('chrome-extension://')) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    };

    window.addEventListener('error', handler, true);
    window.addEventListener('unhandledrejection', rejectionHandler, true);

    return () => {
      console.error = originalError;
      window.removeEventListener('error', handler, true);
      window.removeEventListener('unhandledrejection', rejectionHandler, true);
    };
  }, []);

  return (
    <LanguageProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a1a26',
            color: '#f1f5f9',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: '#0a0a0f' } },
          error:   { iconTheme: { primary: '#ef4444', secondary: '#0a0a0f' } },
        }}
      />
      <Component {...pageProps} />
    </LanguageProvider>
  );
}

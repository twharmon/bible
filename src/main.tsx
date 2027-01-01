import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { loadSettings } from './data/settings';
import { applyTheme } from './data/themes';
import './index.css';

// Apply saved theme & meta theme-color synchronously before first paint
const initialSettings = loadSettings();
applyTheme(initialSettings.themeId, initialSettings.colorMode);

// Automatically check for PWA updates and reload seamlessly once a new SW activates
if ('serviceWorker' in navigator) {
  let reloading = false;
  const reloadOnce = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };

  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnce);
  }

  registerSW({
    immediate: true,
    onNeedReload: reloadOnce,
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;

      let lastCheck = Date.now();
      let checking = false;

      const checkForUpdate = async () => {
        if (checking || registration.installing || !navigator.onLine) return;
        checking = true;
        try {
          const resp = await fetch(swUrl, {
            cache: 'no-store',
            headers: {
              cache: 'no-store',
              'cache-control': 'no-cache',
            },
          });
          if (resp.status === 200) {
            lastCheck = Date.now();
            await registration.update();
          }
        } catch {
          // Ignore transient offline/network errors
        } finally {
          checking = false;
        }
      };

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 15_000) {
          void checkForUpdate();
        }
      });

      window.addEventListener('online', () => {
        void checkForUpdate();
      });

      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void checkForUpdate();
        }
      }, 30 * 60 * 1000);
    },
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

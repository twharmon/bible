import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { loadSettings } from './data/settings';
import { applyTheme } from './data/themes';
import './index.css';

// Apply saved theme & meta theme-color synchronously before first paint
const initialSettings = loadSettings();
applyTheme(initialSettings.themeId, initialSettings.colorMode);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

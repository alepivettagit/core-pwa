import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { initPwaInstallListener } from './core/lib/pwaInstall';
import './styles/index.css';

initPwaInstallListener();

try {
  // Rilascia eventuali blocchi di orientamento ereditati su tablet Android/Samsung
  if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.unlock === 'function') {
    screen.orientation.unlock();
  }
} catch {
  // Ignora se non supportato o non in fullscreen/standalone
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

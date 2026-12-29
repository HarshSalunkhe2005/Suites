import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { storePdfData } from './offline';
import './styles.css';

// A file dropped beside the target would otherwise replace the whole page.
for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => e.preventDefault());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

if (import.meta.env.PROD) {
  // Wait for the page to settle. Failing is fine: it is retried on the next visit.
  window.addEventListener('load', () => setTimeout(() => storePdfData().catch(() => {}), 2000));
}

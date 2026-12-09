import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Silently swallow WebSocket connection errors in cloud dev/preview environments
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const msg = event.reason?.message || String(event.reason || '');
    if (
      msg.includes('WebSocket') ||
      msg.includes('ws') ||
      msg.includes('closed without opened')
    ) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setDefaultOptions } from 'date-fns';
import { he } from 'date-fns/locale';
import App from './App';
import './index.css';

/** Hebrew everywhere: weekday and month names, and Sunday as the first day. */
setDefaultOptions({ locale: he });

const container = document.getElementById('root');
if (!container) throw new Error('אלמנט השורש #root לא נמצא ב-index.html');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

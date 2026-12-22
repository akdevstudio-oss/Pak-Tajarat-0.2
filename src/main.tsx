import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initGlobalErrorReporter } from './services/errorReporter';
import { initPerfReporter } from './services/perfReporter';

initGlobalErrorReporter();
initPerfReporter();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

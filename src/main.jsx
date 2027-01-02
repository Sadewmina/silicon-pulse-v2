import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { GraphicsProvider } from './context/GraphicsContext.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GraphicsProvider>
      <App />
    </GraphicsProvider>
  </StrictMode>
);

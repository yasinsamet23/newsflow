import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { applyTheme, getInitialTheme } from './hooks/useTheme.js';
import './styles/global.css';

// Apply the theme before the first paint (prevents a flash).
applyTheme(getInitialTheme());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installStretchFix } from './lib/stretch';
import './styles/variables.css';
import './styles/globals.css';
import './styles/sections.css';
import './styles/projects.css';
import './styles/buttons.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

installStretchFix();

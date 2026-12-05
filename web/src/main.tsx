import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import '@fontsource/open-sans/latin-400.css';
import '@fontsource/open-sans/latin-600.css';
import '@fontsource/open-sans/latin-700.css';
import '@fontsource/open-sans/latin-800.css';
import './styles.css';
import { App } from './App.tsx';

hydrateRoot(
  document.getElementById('root')!,
  <StrictMode>
    <App page={location.pathname.startsWith('/privacy') ? 'privacy' : 'home'} />
  </StrictMode>,
);

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App, type Page } from './App.tsx';
import { jsonLd } from './content.ts';

export function render(page: Page) {
  return renderToString(
    <StrictMode>
      <App page={page} />
    </StrictMode>,
  );
}

export { jsonLd };

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../src/App';

describe('smoke', () => {
  it('renders the page title', () => {
    expect(renderToStaticMarkup(<App />)).toContain('<h1>¿Cuántos pisos se pueden construir aquí?</h1>');
  });
});

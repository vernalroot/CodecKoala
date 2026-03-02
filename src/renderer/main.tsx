import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';

const showFatal = (message: string) => {
  const existing = document.getElementById('fatal');
  if (existing) {
    existing.textContent = message;
    return;
  }
  const div = document.createElement('div');
  div.id = 'fatal';
  div.style.position = 'fixed';
  div.style.inset = '0';
  div.style.background = '#0b0b0f';
  div.style.color = '#ff6b6b';
  div.style.padding = '24px';
  div.style.fontFamily = 'monospace';
  div.style.whiteSpace = 'pre-wrap';
  div.textContent = message;
  document.body.appendChild(div);
};

window.addEventListener('error', (event) => {
  showFatal(`Renderer error:\\n${event.message}`);
});

window.addEventListener('unhandledrejection', (event) => {
  showFatal(`Unhandled promise rejection:\\n${String(event.reason)}`);
});

const container = document.getElementById('root');
if (container) {
  try {
    createRoot(container).render(<App />);
  } catch (err: any) {
    showFatal(`Render failed:\\n${err?.message || err}`);
  }
}

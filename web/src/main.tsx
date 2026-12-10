import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App';
import { crearStore } from './store';
import './estilos.css';

const raiz = document.getElementById('raiz');
if (raiz === null) {
  throw new Error('No se encontró el elemento #raiz');
}

createRoot(raiz).render(
  <StrictMode>
    <Provider store={crearStore()}>
      <App />
    </Provider>
  </StrictMode>,
);

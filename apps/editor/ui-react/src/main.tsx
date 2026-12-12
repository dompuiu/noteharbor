import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { hydrateDesktopAllNotesTableState } from './lib/allNotesColumns';
import { hydrateDesktopTableStates } from './lib/notesTableState';
import './styles.css';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root element not found');
}

const root = ReactDOM.createRoot(container);

function renderApp() {
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

// The desktop shell's localStorage origin changes with the embedded server's
// port, so the saved table structures are restored from the file-backed
// preferences before the first render reads them.
Promise.all([
  hydrateDesktopTableStates(),
  hydrateDesktopAllNotesTableState(),
])
  .catch(() => {})
  .finally(renderApp);

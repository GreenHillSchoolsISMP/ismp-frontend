import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/montserrat';
import App from './App';
import { logApiBaseUrl } from './api/devLog';
import { UpdateBar } from './components/UpdateBar/UpdateBar';
import './index.css';
import './layoutFrame.css';
import './darkTheme.css';
import './styles/fieldBox.css';

logApiBaseUrl();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      {/* Registers the worker, keeps it up to date and asks before reloading. */}
      <UpdateBar />
    </BrowserRouter>
  </React.StrictMode>
);
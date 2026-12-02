import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import moment from 'moment';
import 'moment/locale/he';

import 'bootstrap/dist/css/bootstrap.rtl.min.css';
import 'react-toastify/dist/ReactToastify.css';
import 'react-datepicker/dist/react-datepicker.css';
import './index.css';
import './styles/theme.css';
import './styles/interactive.css';

import App from './App';
import { AuthProvider } from './context/AuthContext';

moment.locale('he');

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <ToastContainer position="top-left" autoClose={3500} rtl newestOnTop />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

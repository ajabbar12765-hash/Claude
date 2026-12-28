import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bagel-fat-one/latin.css';
import '@fontsource/bagel-fat-one/latin-ext.css';
import '@fontsource-variable/figtree';
import './tokens.css';
import './styles.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);

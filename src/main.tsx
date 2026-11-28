import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { CrypticBus } from './integrations/cryptic/cryptic-bus.ts';
import { CrypticConsole } from './integrations/cryptic/cryptic-console.ts';
import { JoinerCommandBus } from './engine/joinerCommandBus.ts';

declare global {
  interface Window {
    CrypticBus?: typeof CrypticBus;
    CrypticConsole?: typeof CrypticConsole;
    JoinerCommandBus?: typeof JoinerCommandBus;
  }
}

window.CrypticBus = CrypticBus;
window.CrypticConsole = CrypticConsole;
window.JoinerCommandBus = JoinerCommandBus;

createRoot(document.getElementById('root')!).render(<App />);

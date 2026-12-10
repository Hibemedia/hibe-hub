import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { passwordLinkTarget } from './lib/passwordRecovery'

const passwordTarget = passwordLinkTarget(new URL(window.location.href));
if (passwordTarget) window.history.replaceState(window.history.state, '', passwordTarget);
createRoot(document.getElementById("root")!).render(<App />);

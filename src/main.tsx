import { AppRegistry } from 'react-native';
import App from './App';
import './index.css';
import { formatUserFriendlyError } from './utils/apiResilience';

if (typeof (globalThis as { global?: unknown }).global === 'undefined') {
  (globalThis as { global?: unknown }).global = globalThis;
}

const rootElement = document.getElementById('root');

if (rootElement) {
  try {
    AppRegistry.registerComponent('TaskTrack', () => App);
    AppRegistry.runApplication('TaskTrack', { rootTag: rootElement });
  } catch (err) {
    const wrapper = document.createElement('div');
    wrapper.style.cssText =
      'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;background:#fffaf5;color:#0f172a;';

    const card = document.createElement('div');
    card.setAttribute('role', 'alert');
    card.style.cssText =
      'max-width:440px;width:100%;border:1px solid #fed7aa;background:#ffffff;border-radius:16px;padding:24px;box-shadow:0 4px 20px rgba(0,0,0,0.06);';

    const title = document.createElement('h2');
    title.textContent = 'Unable to start TaskTrack';
    title.style.cssText = 'margin:0 0 8px 0;font-size:18px;font-weight:700;';

    const message = document.createElement('p');
    message.textContent = formatUserFriendlyError(err);
    message.style.cssText = 'margin:0 0 16px 0;font-size:14px;line-height:1.5;color:#475569;';

    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.textContent = 'Reload Application';
    reloadBtn.style.cssText =
      'padding:10px 16px;border:none;border-radius:10px;background:#ea580c;color:#ffffff;font-size:14px;font-weight:600;cursor:pointer;';
    reloadBtn.onclick = () => window.location.reload();

    card.appendChild(title);
    card.appendChild(message);
    card.appendChild(reloadBtn);
    wrapper.appendChild(card);
    rootElement.replaceChildren(wrapper);
  }
}

// Only in the version on the website: works offline after the first visit, and can be added to the Home Screen.
export const WEB = !!import.meta.env.VITE_WEB, INSTALLED = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
let ask = null; export const canAsk = () => !!ask;
/** Android's own install question; true if it could be shown */
export async function install() { if (!ask) return false; const a = ask; ask = null; a.prompt(); await a.userChoice; return true; }
export function start(changed) { if (!WEB) return; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; changed(); }); addEventListener('appinstalled', () => { ask = null; changed(true); }); }
/** once the game is up: keep a copy for playing without a connection */
export function keep() { if (WEB && import.meta.env.PROD) setTimeout(() => navigator.serviceWorker?.register('sw.js').catch(() => {}), 4000); }

/** Records every way a page can keep or send something. The calls still work. */
export const spy = () => {
  const log = (window.__log = []);
  const wrap = (obj, fn, name) => { const o = obj?.[fn]; if (typeof o === 'function') obj[fn] = function (...a) { log.push(`${name}.${fn}`); return o.apply(this, a); }; };
  for (const f of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) wrap(Storage.prototype, f, 'Storage');
  for (const s of ['localStorage', 'sessionStorage']) { const d = Object.getOwnPropertyDescriptor(Window.prototype, s) ?? Object.getOwnPropertyDescriptor(window, s); if (d?.get) Object.defineProperty(window, s, {configurable: true, get() { log.push(s); return d.get.call(window); }}); }
  for (const f of ['open', 'deleteDatabase', 'databases']) wrap(IDBFactory.prototype, f, 'indexedDB');
  if (window.CacheStorage) for (const f of ['open', 'match', 'has', 'keys']) wrap(CacheStorage.prototype, f, 'caches');
  if (window.CookieStore) for (const f of ['set', 'get', 'getAll', 'delete']) wrap(CookieStore.prototype, f, 'cookieStore');
  if (window.ServiceWorkerContainer) wrap(ServiceWorkerContainer.prototype, 'register', 'serviceWorker');
  if (window.StorageManager) wrap(StorageManager.prototype, 'getDirectory', 'opfs');
  const c = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
  Object.defineProperty(document, 'cookie', {configurable: true, get() { log.push('cookie read'); return c.get.call(document); }, set(v) { log.push('cookie write'); c.set.call(document, v); }});
  const n = Object.getOwnPropertyDescriptor(Window.prototype, 'name') ?? Object.getOwnPropertyDescriptor(window, 'name');
  if (n?.set) Object.defineProperty(window, 'name', {configurable: true, get: () => n.get.call(window), set(v) { log.push('window.name write'); n.set.call(window, v); }});
  for (const f of ['pushState', 'replaceState']) wrap(History.prototype, f, 'history');
  wrap(window, 'fetch', 'net'); wrap(Navigator.prototype, 'sendBeacon', 'net'); wrap(XMLHttpRequest.prototype, 'open', 'xhr'); wrap(window, 'open', 'window');
  for (const k of ['WebSocket', 'EventSource', 'BroadcastChannel', 'SharedWorker', 'Worker', 'RTCPeerConnection']) if (window[k]) window[k] = new Proxy(window[k], {construct(t, a) { log.push(k); return new t(...a); }});
  window.print = () => { window.__sheet = document.getElementById('print').innerHTML; };
};

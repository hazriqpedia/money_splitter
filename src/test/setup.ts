import '@testing-library/jest-dom';

// Newer Node versions ship their own `localStorage`, which shadows jsdom's and is unusable without
// --localstorage-file (it is undefined). Fall back to a small in-memory Storage in that case.
if (typeof globalThis.localStorage?.clear !== 'function') {
  const data = new Map<string, string>();
  const memory: Storage = {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true });
}

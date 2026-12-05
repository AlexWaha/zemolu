// Minimal chrome.* stand-in so newtab.html can be checked in a normal tab (node dev/serve.mjs).
(() => {
  const listeners = [];
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  const makeArea = (name, KEY) => {
    const read = () => JSON.parse(localStorage.getItem(KEY) || '{}');
    const write = (data, changes) => {
      localStorage.setItem(KEY, JSON.stringify(data));
      if (Object.keys(changes).length) listeners.forEach((fn) => fn(changes, name));
    };
    return {
        async get(keys) {
          const all = read();
          if (keys == null) return all;
          const list = typeof keys === 'string' ? [keys] : keys;
          return Object.fromEntries(list.filter((k) => k in all).map((k) => [k, all[k]]));
        },
        async set(items) {
          const all = read();
          const changes = {};
          for (const [k, v] of Object.entries(items)) {
            changes[k] = { oldValue: all[k], newValue: clone(v) };
            all[k] = clone(v);
          }
          write(all, changes);
        },
        async remove(keys) {
          const all = read();
          const changes = {};
          for (const k of typeof keys === 'string' ? [keys] : keys) {
            if (k in all) changes[k] = { oldValue: all[k] };
            delete all[k];
          }
          write(all, changes);
        },
    };
  };

  window.chrome = {
    storage: {
      local: makeArea('local', 'chrome-mock-storage'),
      sync: makeArea('sync', 'chrome-mock-sync'),
      onChanged: { addListener: (fn) => listeners.push(fn) },
    },
    runtime: {
      getURL: (p) => p,
      sendMessage: async () => false,
    },
    tabs: { create: ({ url }) => window.open(url, '_blank') },
    identity: {
      getRedirectURL: () => 'https://example.chromiumapp.org/',
      launchWebAuthFlow: async () => { throw new Error('Not available in dev'); },
    },
  };
})();

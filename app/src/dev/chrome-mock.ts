// Minimal chrome.* stand-in so the new tab page runs under `npm run dev` in a normal browser tab.
// Imported first by main.tsx and dev/ui-bible.tsx; the whole body is dropped from production builds.
import { pageMetaPatch } from '../format.ts';
import { fetchOgImage } from '../site.ts';

if (import.meta.env.DEV && !(globalThis as any).chrome?.storage) {
  type Data = Record<string, any>;
  type Listener = (changes: Data, area: string) => void;
  const listeners: Listener[] = [];
  const clone = (v: unknown) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  const makeArea = (name: string, key: string) => {
    const read = (): Data => JSON.parse(localStorage.getItem(key) || '{}');
    const write = (data: Data, changes: Data) => {
      localStorage.setItem(key, JSON.stringify(data));
      if (Object.keys(changes).length) listeners.forEach((fn) => fn(changes, name));
    };
    return {
      async get(keys: string | string[] | null) {
        const all = read();
        if (keys == null) return all;
        const list = typeof keys === 'string' ? [keys] : keys;
        return Object.fromEntries(list.filter((k) => k in all).map((k) => [k, all[k]]));
      },
      async set(items: Data) {
        const all = read();
        const changes: Data = {};
        for (const [k, v] of Object.entries(items)) {
          changes[k] = { oldValue: all[k], newValue: clone(v) };
          all[k] = clone(v);
        }
        write(all, changes);
      },
      async remove(keys: string | string[]) {
        const all = read();
        const changes: Data = {};
        for (const k of typeof keys === 'string' ? [keys] : keys) {
          if (k in all) changes[k] = { oldValue: all[k] };
          delete all[k];
        }
        write(all, changes);
      },
    };
  };

  (globalThis as any).chrome = {
    storage: {
      local: makeArea('local', 'chrome-mock-storage'),
      sync: makeArea('sync', 'chrome-mock-sync'),
      onChanged: { addListener: (fn: Listener) => listeners.push(fn) },
    },
    runtime: {
      // The real /_favicon/ endpoint only exists inside the extension.
      getURL: (p: string) => (p.startsWith('/_favicon/') ? '/icons/48.png' : p),
      getManifest: () => ({ version: 'dev' }),
      // No tabs to screenshot here: "refresh preview" and new tiles both get the page's og:image.
      sendMessage: async (msg: { type: string; dialId: string; patch?: Data }) => {
        const area = (globalThis as any).chrome.storage.local;
        // There is no service worker here: backups and Drive changes cannot run, and the page must not claim they did.
        if (msg.type === 'meta') {
          const { backupMeta } = await area.get('backupMeta');
          await area.set({ backupMeta: { ...backupMeta, ...pageMetaPatch(msg.patch ?? {}) } });
          return {};
        }
        if (['backup', 'keepSurplus', 'deleteSurplus', 'connected', 'disconnect'].includes(msg.type)) return { error: 'Not available in dev' };
        if (msg.type !== 'ogPreview' && msg.type !== 'refreshPreview') return false;
        const find = async () => {
          const { state } = await area.get('state');
          return { state, dial: state?.dials.find((d: { id: string }) => d.id === msg.dialId) };
        };
        const first = (await find()).dial;
        const image = first && (await fetchOgImage(first.url));
        if (!image) return false;
        // Re-read: the page may have saved changes (e.g. the fetched title) while the image was loading.
        const { state, dial } = await find();
        if (!dial) return false;
        Object.assign(dial, { thumb: 'og', thumbAt: Date.now() });
        await area.set({ ['t:' + dial.id]: image, state });
        return true;
      },
    },
    tabs: { create: ({ url }: { url: string }) => void window.open(url, '_blank') },
    // Fixed browser language so the page opens in English; set localStorage 'chrome-mock-ui-language' (for example 'de-DE') to try another.
    i18n: { getUILanguage: () => localStorage.getItem('chrome-mock-ui-language') || 'en-US' },
    identity: {
      getRedirectURL: () => 'https://example.chromiumapp.org/',
      launchWebAuthFlow: async () => {
        throw new Error('Not available in dev');
      },
    },
  };
}

export {};

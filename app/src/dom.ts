// Small DOM helpers for the new tab page.

/** Elements the page markup guarantees to exist. */
export const $ = <T extends HTMLElement = HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector<T>(sel)!;

export type Child = Node | string | null | undefined | false;
// Attribute values, `class`, `style`/`dataset` objects and `on*` handlers.
type Props = Record<string, any>;

const present = (c: Child): c is Node | string => c != null && c !== false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) el.style.setProperty(sk.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), String(sv));
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.flat().filter(present));
  return el;
}

/** Replace an element's children, skipping empty ones. */
export const fill = (el: Element, ...children: Child[]) => el.replaceChildren(...children.filter(present));

/** Inline SVG icon from path markup (24x24 viewBox, stroked by CSS). */
export function icon(paths: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.innerHTML = paths;
  return svg;
}

export const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="16" cy="10" r="1.5"/><path d="M3 16l5-4 4 3 3-2 6 4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  cloud: '<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2"/><path d="M18 2v4h-4M6 22v-4h4"/>',
};

export function toast(text: string) {
  // a popover sits in the top layer, so the toast shows above open modal dialogs too
  const el = h('div', { class: 'toast', popover: 'manual' }, text);
  document.body.append(el);
  el.showPopover();
  setTimeout(() => el.remove(), 2600);
}

export function readFile(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Downscale an uploaded image so it does not bloat storage and backups. */
export async function shrinkImage(dataUrl: string, maxWidth: number): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  if (img.naturalWidth <= maxWidth) return dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = maxWidth;
  canvas.height = Math.round((img.naturalHeight * maxWidth) / img.naturalWidth);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

/** Close a modal dialog when a click starts and ends on its backdrop (not on its content). */
export function closeOnBackdrop(dlg: HTMLDialogElement) {
  let downOnBackdrop = false;
  dlg.addEventListener('mousedown', (e) => (downOnBackdrop = e.target === dlg));
  dlg.addEventListener('click', (e) => {
    if (downOnBackdrop && e.target === dlg) dlg.close();
  });
}

/**
 * Accept images dropped on an element: files or links dragged from another page.
 * `onImage` gets a data URL for files, a plain URL for links.
 */
export function imageDropZone(el: HTMLElement, onImage: (src: { file?: string; url?: string }) => void) {
  const hasImage = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].some((t) => t === 'Files' || t === 'text/uri-list');
  el.addEventListener('dragover', (e) => {
    if (!hasImage(e)) return;
    e.preventDefault();
    el.classList.add('drop-hover');
  });
  el.addEventListener('dragleave', () => el.classList.remove('drop-hover'));
  el.addEventListener('drop', async (e) => {
    el.classList.remove('drop-hover');
    const dt = e.dataTransfer;
    if (!dt) return;
    e.preventDefault();
    const file = [...dt.files].find((f) => f.type.startsWith('image/'));
    if (file) return onImage({ file: await readFile(file) });
    const url = dt.getData('text/uri-list').split('\n').find((l) => /^https?:/.test(l.trim()));
    if (url) onImage({ url: url.trim() });
  });
}

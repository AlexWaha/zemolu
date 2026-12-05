import './toast.css';

/** Short message at the bottom of the screen, shown above open dialogs (popover top layer). */
export function toast(text: string) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.popover = 'manual';
  el.textContent = text;
  document.body.append(el);
  el.showPopover();
  setTimeout(() => el.remove(), 2600);
}

const LINE = 40;
const PAGE = 0.875;

/** Elements that use scroll keys themselves: text fields, sliders and menus. */
const OWN_KEYS = 'input, textarea, select, [contenteditable], #menu';

const MAC = /Mac/.test(navigator.platform);

/** Scrolls on its own, or keeps the wheel to itself (the settings panel). */
function scrollsItself(el: Element, style: CSSStyleDeclaration): boolean {
  return /auto|scroll/.test(style.overflowY) && (el.scrollHeight > el.clientHeight || style.overscrollBehaviorY !== 'auto');
}

/** The key as the page scroller reads it: on macOS Cmd+Up/Down and Option+Up/Down act as Home/End and PageUp/PageDown. '' = not ours. */
function scrollKey(e: KeyboardEvent): string {
  const arrow = MAC && (e.key === 'ArrowUp' || e.key === 'ArrowDown');
  if (arrow && e.metaKey && !e.ctrlKey && !e.altKey) return e.key === 'ArrowUp' ? 'Home' : 'End';
  if (arrow && e.altKey && !e.ctrlKey && !e.metaKey) return e.key === 'ArrowUp' ? 'PageUp' : 'PageDown';
  if (e.altKey || e.metaKey || (e.ctrlKey && e.key !== 'Home' && e.key !== 'End')) return '';
  return e.key;
}

/**
 * The page scrolls inside <body>, not the window, so with focus on a fixed button or nowhere, and with the
 * wheel over a fixed layer (scrim, Fab, dialog, menu, toast), the browser would hand the scroll to the window,
 * which cannot scroll. Forward both in one place, the way the window used to behave.
 */
export function followPageKeys() {
  addEventListener('keydown', (e) => {
    const key = scrollKey(e);
    if (!key || e.defaultPrevented) return;
    // Shift+arrows, Home and End extend a text selection: native
    if (e.shiftKey && getSelection()?.type === 'Range' && /^(Arrow|Home$|End$)/.test(key)) return;
    // an open panel or dialog owns the keys (its own scroller, fields, emoji grid): native behavior
    if (document.querySelector('#settings.open, dialog[open]')) return;
    const target = e.target as Element;
    if (target.closest?.(OWN_KEYS)) return;
    // Space on a button activates it
    if (key === ' ' && target.closest?.('button, summary')) return;
    // inside an element that scrolls itself (a list with the focus on one of its buttons) the keys belong to it
    for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) if (scrollsItself(el, getComputedStyle(el))) return;

    const page = document.body;
    const behavior = 'instant'; // a smooth script scroll takes 3x longer than the browser's own key scroll and restarts on every repeat
    const down = key === ' ' ? !e.shiftKey : key === 'PageDown' || key === 'ArrowDown';
    if (key === 'Home') page.scrollTo({ top: 0, behavior });
    else if (key === 'End') page.scrollTo({ top: page.scrollHeight, behavior });
    else if (key === 'PageUp' || key === 'PageDown' || key === ' ') page.scrollBy({ top: (down ? 1 : -1) * page.clientHeight * PAGE, behavior });
    else if (key === 'ArrowUp' || key === 'ArrowDown') page.scrollBy({ top: (down ? 1 : -1) * LINE, behavior });
    else return;
    e.preventDefault();
  });

  addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY) return; // zoom, sideways, or no vertical move
    for (let el = e.target as Element | null; el && el !== document.body; el = el.parentElement) {
      const style = getComputedStyle(el);
      if (scrollsItself(el, style)) return;
      if (style.position === 'fixed') return void document.body.scrollBy(0, e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? document.body.clientHeight * PAGE : 1));
    }
  }, { passive: true });
}

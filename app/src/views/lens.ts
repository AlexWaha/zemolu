/** The Glass style's refraction. For each distinct element size it builds an SVG filter (a displacement map of a
 *  convex glass rim, by Snell's law) and the lit rim as an image, and hands both to the elements as `--lens` and
 *  `--spec` (styles/boards/glass.css). The menu and the buttons filter their backdrop, live. A title capsule lies on
 *  its tile's still picture, so it filters its own copy of it (`--copy-*`) and nothing is filtered while the page
 *  scrolls. It also tells each capsule whether that picture is light or dark (`data-under` on the tile). */
import { useEffect } from 'preact/hooks';

const TARGETS = '#groups, #addGroup, #openSettings, .fab, .grid .tile-title';
/** A resize or a slider drag is over when nothing changed for this long: only then are filters built and dropped. */
const SETTLE_MS = 200;
/** Refraction index of glass. */
const IOR = 1.5;
/** Average luminance (0-255) above which a picture counts as light. */
const LIGHT_FROM = 135;

/** How far a ray through the rim lands from where it entered, in px. t: 0 at the edge, 1 where the glass gets flat. */
export function refraction(t: number, bezel: number, depth: number): number {
  const u = 1 - Math.min(Math.max(t, 0), 1);
  const k = Math.max(1 - u ** 4, 1e-6);
  const angle = Math.atan(Math.min(u ** 3 / k ** 0.75, 60));
  return (k ** 0.25 * bezel + depth) * Math.tan(angle - Math.asin(Math.sin(angle) / IOR));
}

/** The shift in px of a pixel `d` px inside the rim of a pane `across` px wide at its narrowest: the refraction, stopped
 *  3px short of the far side. Past it there is nothing to sample, and red, which bends furthest, drops out first. */
export function reach(d: number, bezel: number, depth: number, across: number): number {
  if (d >= bezel) return 0;
  const inside = Math.max(d, 0);
  return Math.min(refraction(inside / bezel, bezel, depth), across - 3 - inside);
}

/** Distance inside the rounded rectangle and the outward normal at (x, y). */
function edge(x: number, y: number, w: number, h: number, r: number) {
  const px = x - w / 2;
  const py = y - h / 2;
  const qx = Math.abs(px) - (w / 2 - r);
  const qy = Math.abs(py) - (h / 2 - r);
  let nx = 0;
  let ny = 0;
  if (qx > 0 && qy > 0) {
    const length = Math.hypot(qx, qy);
    nx = qx / length;
    ny = qy / length;
  } else if (qx > qy) nx = 1;
  else ny = 1;
  const d = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
  return [d, nx * Math.sign(px), ny * Math.sign(py)];
}

function paint(w: number, h: number, scale: number, pixel: (x: number, y: number) => number[]) {
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const context = canvas.getContext('2d', { willReadFrequently: true })!; // in memory: toDataURL need not wait for the GPU
  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0, i = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++, i += 4) image.data.set(pixel((x + 0.5) / scale, (y + 0.5) / scale), i);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

type Shape = [w: number, h: number, r: number, bezel: number, depth: number, blur: number];
type Lens = { filter: string; spec: string; node: Element };

let filters = 0;

type Place = { x: number; y: number };
type Box = Place & { width: string; height: string };

/** `at`: where a capsule lies in its picture. The filter then runs on the copy of the picture, not on a backdrop. */
function build([w, h, r, bezel, depth, blur]: Shape, defs: Element, at?: Place): Lens {
  let max = 0;
  for (let t = 0; t <= 1; t += 0.01) max = Math.max(max, refraction(t, bezel, depth));
  // rays bend toward the middle, so the rim shows what lies further inside. The map goes 1px past the right and bottom:
  // `w` and `h` are whole pixels, the pane is not, and where the map is missing the filter reads the longest shift up and
  // left, which lands red outside the picture and leaves a cyan dash
  const map = paint(w + 1, h + 1, 1, (x, y) => {
    const [d, nx, ny] = edge(x, y, w, h, r);
    const shift = reach(d, bezel, depth, Math.min(w, h)) / max;
    return [128 - nx * shift * 127, 128 - ny * shift * 127, 128, 255];
  });
  // light from the top left: the rim shines there and, through the glass, at the opposite corner
  const spec = paint(w, h, 2, (x, y) => {
    const [d, nx, ny] = edge(x, y, w, h, r);
    if (d < 0) return [0, 0, 0, 0];
    const facing = Math.abs(nx * 0.55 + ny * 0.83) ** 2;
    const rim = Math.exp(-(((d - 0.7) / 0.75) ** 2)) * (0.16 + 0.84 * facing);
    const glow = d < bezel ? (1 - d / bezel) ** 2.5 * 0.24 * facing : 0;
    return [255, 255, 255, 255 * Math.min(1, rim + glow)];
  });
  const id = `zm-lens-${filters++}`;
  const only = (...keep: number[]) => [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((col) => +(row === col && keep.includes(row))).join(' ')).join(' ') + ' 0 0 0 1 0';
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  const { x, y } = at ?? { x: 0, y: 0 };
  const around = at ? 8 : 0; // the copy goes on past the pane: the blur at the edge samples real picture
  const region = { x: x - around, y: y - around, width: w + 2 * around, height: h + 2 * around };
  for (const [name, value] of Object.entries({ id, filterUnits: 'userSpaceOnUse', ...region, 'color-interpolation-filters': 'sRGB' })) node.setAttribute(name, String(value));
  const image = (href: string, result: string, past = 0) => `<feImage href="${href}" x="${x}" y="${y}" width="${w + past}" height="${h + past}" preserveAspectRatio="none" result="${result}"/>`;
  // red bends a little further than green and blue: the colored fringe of real glass. Two passes, not three:
  // with one per channel a board of capsules drops to half the frame rate
  const pass = (bend: number, result: string, ...keep: number[]) =>
    `<feDisplacementMap in="b" in2="m" scale="${2 * max * bend}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${only(...keep)}" result="${result}"/>`;
  node.innerHTML = `<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/>${image(map, 'm', 1)}`
    + pass(1, 'red', 0) + pass(0.88, 'rest', 1, 2)
    + '<feBlend in="red" in2="rest" mode="screen"/><feColorMatrix type="saturate" values="1.5" result="seen"/>'
    // the capsule's background, where the rim is otherwise painted, lies under the copy
    + (at ? `${image(spec, 'rim')}<feMerge><feMergeNode in="seen"/><feMergeNode in="rim"/></feMerge>` : '');
  defs.append(node);
  return { filter: `url(#${id})`, spec: `url(${spec})`, node };
}

/** Rim width, glass thickness and blur of each kind of element. */
function glassOf(el: HTMLElement) {
  if (el.id === 'groups') return [24, 46, 0.8] as const;
  if (el.classList.contains('tile-title')) return [18, 30, 2] as const;
  return [24, 40, 0.6] as const;
}

function shapeOf(el: HTMLElement): Shape | undefined {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (!w || !h) return;
  const r = Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2));
  const [bezel, depth, blur] = glassOf(el);
  // square corners still have a rim to bend at
  return [w, h, r, Math.min(bezel, h / 2, w / 2, Math.max(r, 10)), depth, blur];
}

function apply(el: HTMLElement, lens?: Lens) {
  const filter = lens?.filter ?? '';
  if (el.style.getPropertyValue('--lens') === filter) return;
  el.style.setProperty('--lens', filter);
  el.style.setProperty('--spec', lens?.spec ?? '');
}

type Tone = 'light' | 'dark';
/** What was read from each picture element; null while it is read, and for good when it cannot be. Not by the picture
 *  itself: hashing a board of data URLs on every change of the page costs tens of ms. An entry is dropped when the
 *  element's picture changes. */
type Tones = WeakMap<Element, { tone: Tone | null }>;

/** The tone of the part of the picture the capsule lies on: `cover, center` at the tile's shape, lower quarter. */
async function readTone(url: string, ratio: number): Promise<Tone | null> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image;
  const shownW = Math.min(w, h * ratio);
  const shownH = Math.min(h, w / ratio);
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 4;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, (w - shownW) / 2, (h - shownH) / 2 + shownH * 0.7, shownW, shownH * 0.24, 0, 0, 16, 4);
  const px = context.getImageData(0, 0, 16, 4).data; // throws for a picture from another site
  let light = 0;
  let cover = 0;
  for (let i = 0; i < px.length; i += 4) {
    light += (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) * px[i + 3];
    cover += px[i + 3];
  }
  // a mostly transparent picture shows the tile's surface, which the scheme colors already match
  if (cover < 64 * 128) return null;
  return light / cover > LIGHT_FROM ? 'light' : 'dark';
}

/** `data-under` on the tile; without it the capsule follows the color scheme. */
function tone(tile: HTMLElement, shot: HTMLElement | null, ratio: number, tones: Tones, read: () => void) {
  let known = shot && tones.get(shot);
  if (shot && !known) {
    const entry = (known = { tone: null as Tone | null });
    tones.set(shot, entry);
    const url = shot.style.backgroundImage.slice(5, -2); // url("...")
    readTone(url, ratio).then((found) => {
      entry.tone = found;
      read();
    }, () => {}); // unreadable: stays null
  }
  if (!known?.tone) delete tile.dataset.under;
  else if (tile.dataset.under !== known.tone) tile.dataset.under = known.tone;
}

const COPY = ['--copy-x', '--copy-y', '--copy-w', '--copy-h', '--copy-shot'];

function dropCopy(capsule: HTMLElement) {
  delete capsule.dataset.copy;
  for (const name of COPY) capsule.style.removeProperty(name);
}

/** Where a capsule lies in the box of the picture under it, and that box's size. Used values: fractional, and blind to
 *  the transforms of the entrance. */
function place(capsule: HTMLElement, shot: HTMLElement): Box {
  const own = getComputedStyle(capsule);
  const { width, height } = getComputedStyle(shot.parentElement!);
  const x = parseFloat(own.left);
  const y = parseFloat(height) - parseFloat(own.bottom) - parseFloat(own.height);
  return { x, y, width, height };
}

/** Gives a capsule its copy of the picture. `changed`: the picture is new, so its URL is written again (it is long:
 *  not on every pass). */
function copy(capsule: HTMLElement, shot: HTMLElement, { x, y, width, height }: Box, changed: boolean) {
  for (const [name, value] of [['--copy-x', `${-x}px`], ['--copy-y', `${-y}px`], ['--copy-w', width], ['--copy-h', height]])
    if (capsule.style.getPropertyValue(name) !== value) capsule.style.setProperty(name, value);
  if (changed || !('copy' in capsule.dataset)) {
    capsule.style.setProperty('--copy-shot', shot.style.backgroundImage);
    capsule.dataset.copy = '';
  }
}

/** Lenses on the board until the returned function is called. */
function start() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  document.documentElement.append(svg);
  const lenses = new Map<string, Lens>();
  const tones: Tones = new WeakMap();
  let frame = 0;
  let timer = 0;
  let stopped = false;

  // an element whose size has a filter gets it at once; a new size stays a plain blur until it has settled
  const fit = (settled: boolean) => {
    if (document.body.classList.contains('is-dragging')) return;
    // read everything before writing anything: a write between two reads lays the board out again for every pane
    const panes = [...document.querySelectorAll<HTMLElement>(TARGETS)].map((el) => {
      const tile = el.closest<HTMLElement>('.tile');
      const shot = tile?.querySelector<HTMLElement>('.shot') ?? null;
      const shape = shapeOf(el);
      const box = shot && shape ? place(el, shot) : undefined;
      return { el, tile, shot, shape, box, ratio: tile ? tile.offsetWidth / tile.offsetHeight || 1.6 : 0 };
    });
    const used = new Set<string>();
    for (const { el, tile, shot, shape, box, ratio } of panes) {
      sizes.observe(el);
      const changed = !!shot && !tones.has(shot);
      if (tile) tone(tile, shot, ratio, tones, run);
      if (shot && box) {
        sizes.observe(shot.parentElement!); // another ratio moves the capsule in its picture without resizing it
        copy(el, shot, box, changed);
      } else if (tile) dropCopy(el);
      const at = box && { x: Math.round(box.x * 10) / 10, y: Math.round(box.y * 10) / 10 };
      const key = `${shape} ${at?.x} ${at?.y}`;
      let lens = shape && lenses.get(key);
      if (shape && !lens && settled) lenses.set(key, (lens = build(shape, svg, at)));
      if (lens) used.add(key);
      apply(el, lens);
    }
    if (!settled) return;
    for (const [key, lens] of lenses) {
      if (used.has(key)) continue;
      lens.node.remove();
      lenses.delete(key);
    }
  };
  const run = () => {
    if (stopped) return; // a picture read can end after Glass was left
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => fit(false));
    clearTimeout(timer);
    timer = window.setTimeout(() => fit(true), SETTLE_MS);
  };

  const sizes = new ResizeObserver(run);
  // tiles added, renamed, removed, another group, a new picture; on <html>, the sliders (radius changes no size)
  const changes = new MutationObserver((records) => {
    // the same element may now show another picture
    for (const { attributeName, target } of records) if (attributeName === 'style') tones.delete(target as Element);
    run();
  });
  changes.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] });
  changes.observe(document.documentElement, { attributeFilter: ['style'] });
  // the board that is already there gets its lenses right after its next paint: not inside the mount, which would
  // hold that paint back, and not a settle later, which the changes that follow the mount would push back further
  requestAnimationFrame(() => setTimeout(() => stopped || fit(true)));

  return () => {
    stopped = true;
    changes.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    svg.remove();
    for (const el of document.querySelectorAll<HTMLElement>(TARGETS)) {
      apply(el);
      dropCopy(el);
    }
    for (const tile of document.querySelectorAll<HTMLElement>('.tile[data-under]')) delete tile.dataset.under;
  };
}

/** Lenses while the board style is Glass. Called once, by App. */
export function useLenses(): void {
  useEffect(() => {
    const root = document.documentElement;
    let stop: (() => void) | undefined;
    const follow = () => {
      if (root.dataset.style === 'glass') stop ??= start();
      else {
        stop?.();
        stop = undefined;
      }
    };
    const style = new MutationObserver(follow);
    style.observe(root, { attributeFilter: ['data-style'] });
    follow();
    return () => {
      style.disconnect();
      stop?.();
    };
  }, []);
}

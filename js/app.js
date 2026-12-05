import { runBackup } from './backup.js';
import * as drive from './drive.js';
import { buildBackup, hostOf, normalizeState, parseImport, uid } from './format.js';
import * as store from './store.js';
import { restoreIfEmpty } from './sync.js';

const $ = (sel, el = document) => el.querySelector(sel);

let state;
let thumbs = {};
let bgData = null;
let meta = {};
let drag = null; // { type: 'dial' | 'group', id }

// ---------- helpers ----------

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) el.style.setProperty(sk.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), sv);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null));
  return el;
}

const faviconUrl = (url) => `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=64`;

const hue = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

const fmtDate = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function toast(text) {
  const el = h('div', { class: 'toast' }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Downscale an uploaded image so it does not bloat storage and backups. */
async function shrinkImage(dataUrl, maxWidth) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  if (img.naturalWidth <= maxWidth) return dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = maxWidth;
  canvas.height = Math.round((img.naturalHeight * maxWidth) / img.naturalWidth);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function confirmBox(text, okLabel = 'OK') {
  const dlg = $('#confirmDlg');
  $('#confirmText').textContent = text;
  $('#confirmYes').textContent = okLabel;
  dlg.showModal();
  return new Promise((resolve) => dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true }));
}

function normalizeUrl(raw) {
  const s = raw.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s;
}

async function fetchTitle(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html.slice(0, 200_000), 'text/html');
    return doc.title.trim();
  } catch {
    return '';
  }
}

// ---------- state ----------

const currentGroupId = () =>
  state.groups.some((g) => g.id === state.settings.lastGroup) ? state.settings.lastGroup : state.groups[0].id;

async function commit() {
  render();
  await store.saveState(state);
}

function groupDials(groupId) {
  const list = state.dials.filter((d) => d.groupId === groupId);
  if (state.settings.sortBy === 'name') return list.sort((a, b) => a.title.localeCompare(b.title));
  if (state.settings.sortBy === 'visits') return list.sort((a, b) => (b.visits || 0) - (a.visits || 0));
  return list;
}

// ---------- rendering ----------

function applySettings() {
  const s = state.settings;
  const root = document.documentElement.style;
  root.setProperty('--cols', s.columns);
  root.setProperty('--maxw', s.maxWidth + 'px');
  root.setProperty('--gap', s.gap + 'px');
  root.setProperty('--ratio', s.ratio);
  root.setProperty('--radius', s.radius + 'px');
  root.setProperty('--dim', s.bgDim);

  const dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  root.setProperty('--bg-color', dark ? s.bgColorDark : s.bgColorLight);

  const image = bgData || s.bgImageUrl;
  $('#bg').style.backgroundImage = image ? `url("${image.replace(/"/g, '%22')}")` : '';
  $('#bg').classList.toggle('has-image', !!image);

  const cls = document.body.classList;
  cls.toggle('has-image', !!image);
  cls.toggle('no-shadow', !s.shadow);
  cls.toggle('hide-titles', !s.showTitles);
  cls.toggle('title-left', s.titleAlign === 'left');
  $('#board').classList.toggle('centered', s.centered);
}

function render() {
  applySettings();
  renderGroups();
  renderGrid();
  renderBanner();
}

function renderGroups() {
  const active = currentGroupId();
  $('#groups').replaceChildren(
    ...state.groups.map((g) =>
      h('button', {
        class: 'group-tab' + (g.id === active ? ' active' : ''),
        draggable: 'true',
        dataset: { id: g.id },
        onclick: () => {
          state.settings.lastGroup = g.id;
          commit();
        },
        ondblclick: () => openGroupEditor(g),
        oncontextmenu: (e) => {
          e.preventDefault();
          showMenu(e.clientX, e.clientY, [
            ['Rename', () => openGroupEditor(g)],
            ['Delete', () => deleteGroup(g), 'danger'],
          ]);
        },
        ondragstart: (e) => {
          drag = { type: 'group', id: g.id };
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', g.title);
        },
        ondragend: clearDrop,
        ondragover: (e) => onGroupDragOver(e, g),
        ondragleave: (e) => e.currentTarget.classList.remove('drop-into', 'drop-before', 'drop-after'),
        ondrop: (e) => onGroupDrop(e, g),
      }, g.title)),
  );
}

function thumbEl(d) {
  const src = thumbs[d.id] || d.image;
  if (src) return h('div', { class: 'thumb', style: { backgroundImage: `url("${src.replace(/"/g, '%22')}")` } });
  return h('div', { class: 'thumb fallback', style: { '--hue': hue(hostOf(d.url)) } },
    h('img', { src: faviconUrl(d.url), alt: '' }),
    h('span', {}, hostOf(d.url)));
}

function tileEl(d) {
  const newTab = state.settings.openInNewTab;
  return h('a', {
    class: 'tile',
    href: d.url,
    target: newTab ? '_blank' : null,
    draggable: 'true',
    dataset: { id: d.id },
    title: d.url,
    onclick: async (e) => {
      d.visits = (d.visits || 0) + 1;
      if (newTab || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) {
        store.saveState(state);
        return;
      }
      e.preventDefault();
      await store.saveState(state);
      location.href = d.url;
    },
    onauxclick: (e) => {
      if (e.button !== 1) return;
      d.visits = (d.visits || 0) + 1;
      store.saveState(state);
    },
    oncontextmenu: (e) => {
      e.preventDefault();
      showMenu(e.clientX, e.clientY, [
        ['Open in new tab', () => chrome.tabs.create({ url: d.url, active: false })],
        ['Edit', () => openDialEditor(d)],
        ['Refresh preview', () => refreshPreview(d)],
        ['Delete', () => deleteDial(d), 'danger'],
      ]);
    },
    ondragstart: (e) => {
      drag = { type: 'dial', id: d.id };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/uri-list', d.url);
      requestAnimationFrame(() => e.target.classList.add('dragging'));
    },
    ondragend: clearDrop,
  }, thumbEl(d), h('div', { class: 'tile-title' }, d.title));
}

let renderedGroup = null;

function renderGrid() {
  const groupId = currentGroupId();
  const dials = groupDials(groupId);
  const tiles = dials.map(tileEl);
  // Animate tiles in only when switching groups, not on every save.
  $('#grid').classList.toggle('enter', renderedGroup !== groupId);
  renderedGroup = groupId;
  tiles.forEach((t, i) => t.style.setProperty('--i', Math.min(i, 20)));
  if (state.settings.showAddTile) {
    tiles.push(h('div', { class: 'tile add', title: 'Add tile', onclick: () => openDialEditor(null) },
      h('div', { class: 'thumb' }, plusIcon()),
      h('div', { class: 'tile-title' }, ' ')));
  }
  if (!dials.length && !state.settings.showAddTile) {
    tiles.push(h('div', { class: 'empty' }, 'No tiles yet. Right-click any page and choose "Add page to Zemolu".'));
  }
  $('#grid').replaceChildren(...tiles);
}

function plusIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.innerHTML = '<path d="M12 5v14M5 12h14"/>';
  return svg;
}

function renderBanner() {
  const el = $('#banner');
  el.replaceChildren();
  if (meta.driveConnected && meta.needsAuth) {
    el.append(h('span', {}, 'Google Drive backup is paused: sign-in expired.'),
      h('button', { class: 'btn', onclick: connectDrive }, 'Reconnect'));
  } else if (meta.warning) {
    el.append(h('span', {}, meta.warning),
      h('button', { class: 'btn', onclick: () => store.patchMeta({ warning: null }) }, 'Dismiss'));
  }
  el.hidden = !el.childElementCount;
}

// ---------- drag and drop ----------

function clearDrop() {
  document.querySelectorAll('.dragging, .drop-before, .drop-after, .drop-into')
    .forEach((el) => el.classList.remove('dragging', 'drop-before', 'drop-after', 'drop-into'));
  drag = null;
}

function dropSide(e, el) {
  const r = el.getBoundingClientRect();
  return e.clientX < r.left + r.width / 2 ? 'before' : 'after';
}

$('#grid').addEventListener('dragover', (e) => {
  if (drag?.type !== 'dial' || state.settings.sortBy !== 'manual') return;
  e.preventDefault();
  document.querySelectorAll('.tile.drop-before, .tile.drop-after').forEach((t) => t.classList.remove('drop-before', 'drop-after'));
  const target = e.target.closest('.tile:not(.add)');
  if (target && target.dataset.id !== drag.id) target.classList.add('drop-' + dropSide(e, target));
});

$('#grid').addEventListener('drop', (e) => {
  if (drag?.type !== 'dial') return;
  e.preventDefault();
  const target = e.target.closest('.tile:not(.add)');
  const from = state.dials.findIndex((d) => d.id === drag.id);
  const [item] = state.dials.splice(from, 1);
  if (target && target.dataset.id !== item.id) {
    let to = state.dials.findIndex((d) => d.id === target.dataset.id);
    if (dropSide(e, target) === 'after') to++;
    state.dials.splice(to, 0, item);
  } else if (target) {
    state.dials.splice(from, 0, item);
  } else {
    state.dials.push(item);
  }
  clearDrop();
  commit();
});

function onGroupDragOver(e, g) {
  if (!drag) return;
  const el = e.currentTarget;
  if (drag.type === 'dial') {
    const dial = state.dials.find((d) => d.id === drag.id);
    if (dial.groupId === g.id) return;
    e.preventDefault();
    el.classList.add('drop-into');
  } else if (drag.id !== g.id) {
    e.preventDefault();
    el.classList.remove('drop-before', 'drop-after');
    el.classList.add('drop-' + dropSide(e, el));
  }
}

function onGroupDrop(e, g) {
  e.preventDefault();
  if (drag.type === 'dial') {
    const from = state.dials.findIndex((d) => d.id === drag.id);
    const [item] = state.dials.splice(from, 1);
    item.groupId = g.id;
    state.dials.push(item);
    toast(`Moved to ${g.title}`);
  } else {
    const side = dropSide(e, e.currentTarget);
    const from = state.groups.findIndex((x) => x.id === drag.id);
    const [item] = state.groups.splice(from, 1);
    let to = state.groups.findIndex((x) => x.id === g.id);
    if (side === 'after') to++;
    state.groups.splice(to, 0, item);
  }
  clearDrop();
  commit();
}

// ---------- context menu ----------

function showMenu(x, y, items) {
  const menu = $('#menu');
  menu.replaceChildren(...items.map(([label, fn, cls]) =>
    h('button', { class: cls, onclick: () => { hideMenu(); fn(); } }, label)));
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  menu.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
}

const hideMenu = () => ($('#menu').hidden = true);
addEventListener('click', (e) => !e.target.closest('#menu') && hideMenu());
addEventListener('blur', hideMenu);
addEventListener('scroll', hideMenu, true);
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  hideMenu();
  closeSettings();
});

// ---------- dial editor ----------

let editing = null; // { dial, image: undefined | { upload } | { auto: true } }

function renderPreviewBox() {
  const box = $('#previewBox');
  const form = $('#dialForm');
  const url = form.url.value.trim();
  const { dial, image } = editing;
  let src = null;
  if (image?.upload) src = image.upload;
  else if (form.imageUrl.value.trim()) src = form.imageUrl.value.trim();
  else if (!image?.auto && dial) src = thumbs[dial.id] || dial.image;

  box.replaceChildren();
  box.classList.toggle('fallback', !src);
  box.style.backgroundImage = src ? `url("${src.replace(/"/g, '%22')}")` : '';
  if (!src && url) box.append(h('img', { src: faviconUrl(normalizeUrl(url)), alt: '' }));
}

function openDialEditor(dial) {
  const form = $('#dialForm');
  editing = { dial, image: undefined };
  $('#dialEditorTitle').textContent = dial ? 'Edit tile' : 'Add tile';
  form.url.value = dial?.url || '';
  form.title.value = dial?.title || '';
  form.imageUrl.value = dial?.thumb === 'custom' && !thumbs[dial.id] ? dial.image || '' : '';
  form.group.replaceChildren(...state.groups.map((g) => h('option', { value: g.id }, g.title)));
  form.group.value = dial?.groupId || currentGroupId();
  $('#dialDelete').hidden = !dial;
  renderPreviewBox();
  $('#dialEditor').showModal();
  (dial ? form.title : form.url).focus();
}

$('#dialForm').url.addEventListener('input', renderPreviewBox);
$('#dialForm').imageUrl.addEventListener('input', () => {
  editing.image = undefined;
  renderPreviewBox();
});
$('#uploadImage').onclick = () => $('#imageFile').click();
$('#imageFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  editing.image = { upload: await shrinkImage(await readFile(file), 640) };
  $('#dialForm').imageUrl.value = '';
  renderPreviewBox();
};
$('#autoImage').onclick = () => {
  editing.image = { auto: true };
  $('#dialForm').imageUrl.value = '';
  renderPreviewBox();
};
$('#dialDelete').onclick = () => {
  $('#dialEditor').close();
  deleteDial(editing.dial);
};

$('#dialForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const url = normalizeUrl(form.url.value);
  const isNew = !editing.dial;
  const dial = editing.dial || { id: uid(), visits: 0, createdAt: Date.now() };
  dial.url = url;
  dial.groupId = form.group.value;
  dial.title = form.title.value.trim() || dial.title || hostOf(url);

  const imageUrl = form.imageUrl.value.trim();
  if (editing.image?.upload) {
    thumbs[dial.id] = editing.image.upload;
    await store.setThumb(dial.id, editing.image.upload);
    Object.assign(dial, { thumb: 'custom', image: undefined });
  } else if (imageUrl) {
    delete thumbs[dial.id];
    await store.removeThumb(dial.id);
    Object.assign(dial, { thumb: 'custom', image: imageUrl });
  } else if (editing.image?.auto) {
    delete thumbs[dial.id];
    await store.removeThumb(dial.id);
    Object.assign(dial, { thumb: undefined, image: undefined });
  }

  if (isNew) state.dials.push(dial);
  $('#dialEditor').close();
  await commit();

  if (!form.title.value.trim() && isNew) {
    const title = await fetchTitle(url);
    if (title) {
      dial.title = title;
      commit();
    }
  }
});

async function deleteDial(d) {
  if (!(await confirmBox(`Delete "${d.title}"?`, 'Delete'))) return;
  state.dials = state.dials.filter((x) => x.id !== d.id);
  delete thumbs[d.id];
  await store.removeThumb(d.id);
  commit();
}

async function refreshPreview(d) {
  toast('Opening the site to take a preview...');
  const ok = await chrome.runtime.sendMessage({ type: 'refreshPreview', dialId: d.id });
  if (!ok) toast('Could not take a preview');
}

// ---------- groups ----------

let editingGroup = null;

function openGroupEditor(g) {
  editingGroup = g;
  const form = $('#groupForm');
  $('#groupEditorTitle').textContent = g ? 'Rename group' : 'Add group';
  form.title.value = g?.title || '';
  $('#groupDelete').hidden = !g || state.groups.length < 2;
  $('#groupEditor').showModal();
  form.title.select();
}

$('#addGroup').onclick = () => openGroupEditor(null);

$('#groupForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = e.target.title.value.trim();
  if (editingGroup) editingGroup.title = title;
  else {
    const g = { id: uid(), title };
    state.groups.push(g);
    state.settings.lastGroup = g.id;
  }
  $('#groupEditor').close();
  commit();
});

$('#groupDelete').onclick = () => {
  $('#groupEditor').close();
  deleteGroup(editingGroup);
};

async function deleteGroup(g) {
  if (state.groups.length < 2) return toast('The last group cannot be deleted');
  const dials = state.dials.filter((d) => d.groupId === g.id);
  const text = dials.length ? `Delete group "${g.title}" and its ${dials.length} tiles?` : `Delete group "${g.title}"?`;
  if (!(await confirmBox(text, 'Delete'))) return;
  for (const d of dials) await store.removeThumb(d.id);
  state.dials = state.dials.filter((d) => d.groupId !== g.id);
  state.groups = state.groups.filter((x) => x.id !== g.id);
  commit();
}

document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));

// ---------- settings ----------

function syncSettingsForm() {
  for (const el of document.querySelectorAll('input[data-setting]')) {
    const v = state.settings[el.dataset.setting];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = v ?? '';
    if (el.type === 'range') el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
  }
  for (const seg of document.querySelectorAll('.seg[data-setting]')) {
    const v = String(state.settings[seg.dataset.setting]);
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.value === v));
  }
  for (const out of document.querySelectorAll('output[data-for]')) {
    const k = out.dataset.for;
    const v = state.settings[k];
    out.textContent = k === 'bgDim' ? Math.round(v * 100) + '%' : ['maxWidth', 'gap', 'radius'].includes(k) ? v + 'px' : v;
  }
  const image = bgData || state.settings.bgImageUrl;
  $('#bgPreview').style.backgroundImage = image ? `url("${image.replace(/"/g, '%22')}")` : '';
  $('#bgPreview').classList.toggle('has-image', !!image);
}

function setSetting(key, value) {
  state.settings[key] = value;
  syncSettingsForm();
  commit();
}

for (const el of document.querySelectorAll('input[data-setting]')) {
  el.addEventListener('input', () =>
    setSetting(el.dataset.setting, el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value));
}

for (const seg of document.querySelectorAll('.seg[data-setting]')) {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setSetting(seg.dataset.setting, b.dataset.value);
  });
}

document.querySelectorAll('.tab').forEach((tab) =>
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
  }));

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);

function openSettings() {
  syncSettingsForm();
  renderDrive();
  renderSync();
  $('#settings').classList.add('open');
  $('#scrim').classList.add('open');
  $('#settings').setAttribute('aria-hidden', 'false');
  if (meta.driveConnected && !meta.needsAuth) loadCloudList();
}

function closeSettings() {
  $('#settings').classList.remove('open');
  $('#scrim').classList.remove('open');
  $('#settings').setAttribute('aria-hidden', 'true');
}

$('#openSettings').onclick = () => ($('#settings').classList.contains('open') ? closeSettings() : openSettings());
$('#closeSettings').onclick = closeSettings;
$('#scrim').onclick = closeSettings;

$('#bgUpload').onclick = () => $('#bgFile').click();
$('#bgFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  bgData = await shrinkImage(await readFile(file), 2560);
  await store.setBg(bgData);
  applySettings();
  syncSettingsForm();
};
$('#bgRemove').onclick = async () => {
  bgData = null;
  state.settings.bgImageUrl = '';
  await store.setBg(null);
  syncSettingsForm();
  commit();
};

// ---------- backup ----------

let cloudList = null;

function cloudIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.innerHTML = '<path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>';
  return svg;
}

function renderDrive() {
  const box = $('#driveBox');
  const head = (status, dot) => h('div', { class: 'drive-head' },
    h('div', { class: 'drive-icon' }, cloudIcon()),
    h('div', {}, h('b', {}, 'Google Drive'), h('small', {}, h('span', { class: 'dot ' + dot }), status)));
  box.replaceChildren();

  if (!drive.isConfigured()) {
    box.append(head('Not configured', ''),
      h('p', { class: 'hint' }, 'Set GOOGLE_CLIENT_ID in js/config.js to enable cloud backup.'));
    return;
  }
  if (!meta.driveConnected) {
    box.append(head('Not connected', ''),
      h('p', { class: 'hint' }, 'Automatic weekly backup to a "Zemolu Backups" folder. The 2 newest backups are kept.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: connectDrive }, 'Connect Google Drive')));
    return;
  }

  const bad = meta.needsAuth || meta.error;
  box.append(
    head(meta.last ? 'Last backup ' + fmtDate(meta.last) : 'No backups yet', bad ? 'bad' : 'ok'),
    meta.error ? h('p', { class: 'drive-error' }, meta.error) : null,
    meta.warning ? h('p', { class: 'drive-warn' }, meta.warning) : null,
  );
  if (cloudList) {
    box.append(h('ul', { class: 'backup-list' }, cloudList.length
      ? cloudList.map((f) => h('li', {},
        h('span', {}, fmtDate(f.createdTime), h('small', {}, `${f.dials} tiles, ${fmtSize(f.size)}`)),
        h('button', { class: 'btn', onclick: () => restoreCloud(f) }, 'Restore')))
      : h('li', {}, h('small', {}, 'No backups in the cloud yet'))));
  }
  box.append(h('div', { class: 'btn-row' },
    meta.needsAuth
      ? h('button', { class: 'btn primary', onclick: connectDrive }, 'Reconnect')
      : h('button', { class: 'btn primary', onclick: (e) => backupNow(e.target) }, 'Back up now'),
    h('button', { class: 'btn', onclick: disconnectDrive }, 'Disconnect')));
}

async function renderSync() {
  const { syncMeta: m = {} } = await chrome.storage.local.get('syncMeta');
  const status = m.error ? 'Not syncing' : m.last ? 'Synced ' + fmtDate(m.last) : 'Waiting for first sync';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.innerHTML = '<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2"/><path d="M18 2v4h-4M6 22v-4h4"/>';
  $('#syncBox').replaceChildren(
    h('div', { class: 'drive-head' },
      h('div', { class: 'drive-icon' }, icon),
      h('div', {}, h('b', {}, 'Browser sync'),
        h('small', {}, h('span', { class: 'dot ' + (m.error ? 'bad' : m.last ? 'ok' : '') }), status))),
    m.error ? h('p', { class: 'drive-error' }, m.error) : null,
    h('p', { class: 'hint' },
      'Tiles, groups and settings follow your browser account and come back after a reinstall. Previews are not synced.',
      m.bytes ? ` Using ${Math.round(m.bytes / 1024)} KB of 100 KB.` : ''),
  );
}

async function loadCloudList() {
  try {
    cloudList = await drive.list();
  } catch (e) {
    cloudList = null;
    await store.patchMeta({ error: e.message, needsAuth: e instanceof drive.AuthError });
  }
  renderDrive();
}

async function connectDrive() {
  try {
    await drive.connect();
  } catch (e) {
    return toast('Google sign-in failed: ' + e.message);
  }
  meta = await store.patchMeta({ driveConnected: true, needsAuth: false, error: null });
  render();
  renderDrive();
  await runBackup().catch(() => {});
  loadCloudList();
}

async function disconnectDrive() {
  await drive.disconnect();
  meta = await store.patchMeta({ driveConnected: false, needsAuth: false, error: null, warning: null });
  cloudList = null;
  render();
  renderDrive();
}

async function backupNow(button) {
  button.disabled = true;
  try {
    await runBackup({ force: true });
    toast('Backup saved to Google Drive');
  } catch (e) {
    toast('Backup failed: ' + e.message);
  }
  meta = await store.loadMeta();
  loadCloudList();
}

async function applyImport(json) {
  const data = parseImport(json);
  const groups = data.state.groups.length;
  const dials = data.state.dials.length;
  if (!(await confirmBox(`Replace the current board with ${dials} tiles in ${groups} groups?`, 'Replace'))) return;
  await store.replaceAll(data);
  state = data.state;
  thumbs = data.thumbs;
  bgData = data.bg;
  render();
  syncSettingsForm();
  toast('Imported');
}

async function restoreCloud(f) {
  try {
    await applyImport(await drive.download(f.id));
  } catch (e) {
    toast('Restore failed: ' + e.message);
  }
}

$('#exportBtn').onclick = async () => {
  const blob = new Blob([JSON.stringify(buildBackup(await store.collectAll()))], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `zemolu-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

$('#importBtn').onclick = () => $('#importFile').click();
$('#importFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    await applyImport(JSON.parse(await file.text()));
  } catch (err) {
    toast('Import failed: ' + err.message);
  }
};

// ---------- sync between open tabs ----------

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let dirty = false;
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (key === 'state') {
      state = normalizeState(newValue);
      dirty = true;
    } else if (key.startsWith('t:')) {
      const id = key.slice(2);
      if (newValue) thumbs[id] = newValue;
      else delete thumbs[id];
      dirty = true;
    } else if (key === 'bg') {
      bgData = newValue || null;
      dirty = true;
    } else if (key === 'syncMeta') {
      if ($('#settings').classList.contains('open')) renderSync();
    } else if (key === 'backupMeta') {
      meta = newValue || {};
      dirty = true;
      if ($('#settings').classList.contains('open')) renderDrive();
    }
  }
  if (dirty && !drag) render();
});

// ---------- start ----------

await restoreIfEmpty().catch(() => {});
state = await store.loadState();
thumbs = await store.loadThumbs(state.dials.map((d) => d.id));
bgData = await store.loadBg();
meta = await store.loadMeta();
render();

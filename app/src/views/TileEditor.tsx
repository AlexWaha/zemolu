import { useEffect, useRef, useState } from 'preact/hooks';
import { deleteDial, faviconUrl, normalizeUrl, refreshPreview } from '../actions.ts';
import { applyLook, type Dial, hostOf, isAuto, type Look, uid } from '../format.ts';
import { type Key, t } from '../i18n/index.ts';
import { readFile, shrinkImage } from '../image.ts';
import { fetchIcon, fetchOgImage, fetchSiteMeta, imageDataUrl, PREVIEW_WIDTH } from '../site.ts';
import { board, currentGroupId, setThumb, thumbs, update } from '../state.ts';
import { Button } from '../ui/Button.tsx';
import { DropHint, DropZone } from '../ui/DropZone.tsx';
import { EmojiPicker } from '../ui/EmojiPicker.tsx';
import { Field, Hint, Select, TextInput } from '../ui/Field.tsx';
import { FileButton } from '../ui/FileButton.tsx';
import { Actions, Modal, ModalHead } from '../ui/Modal.tsx';
import { Seg } from '../ui/Seg.tsx';
import { toast } from '../ui/toast.ts';
import { cssUrl } from '../ui/util.ts';
import './TileEditor.css';

const LOOKS: { value: Look; label: Key }[] = [
  { value: 'custom', label: 'tileEditor.lookImage' },
  { value: 'auto', label: 'tileEditor.lookScreenshot' },
  { value: 'icon', label: 'tileEditor.lookSiteIcon' },
  { value: 'emoji', label: 'tileEditor.lookEmoji' },
];

const lookOf = (d: Dial | null): Look => (d?.thumb === 'icon' || d?.thumb === 'emoji' || d?.thumb === 'custom' ? d.thumb : 'auto');

/**
 * Add or edit a tile. For a new tile, once the URL settles the title is filled in and the look is picked:
 * the site's share image if it has one, otherwise its icon with an offer to take a screenshot.
 * A look the user picked is never overridden.
 */
export function TileEditor({ dial, onClose }: { dial: Dial | null; onClose: () => void }) {
  const [url, setUrl] = useState(dial?.url || '');
  const [title, setTitle] = useState(dial?.title || '');
  const [groupId, setGroupId] = useState(dial?.groupId || currentGroupId.value);
  const [look, setLook] = useState<Look>(lookOf(dial));
  const [emoji, setEmoji] = useState(dial?.emoji || '');
  const [imageUrl, setImageUrl] = useState(dial?.thumb === 'custom' && !thumbs.value[dial.id] ? dial.image || '' : '');
  const [upload, setUpload] = useState<string>();
  const [icon, setIcon] = useState<string>();
  const [noShare, setNoShare] = useState(false);
  const [busy, setBusy] = useState<'' | 'icon' | 'share'>('');
  /** the user picked a look, so the automatic pick stays out of the way */
  const touched = useRef(false);
  /** the URL whose icon was already tried in this editor and not found: Save does not try (and toast) again */
  const noIconFor = useRef('');
  /** the title we filled in ourselves, replaced again when the URL changes */
  const autoTitle = useRef('');

  const pickLook = (v: Look) => {
    setLook(v);
    touched.current = true;
  };

  async function loadIcon(raw = url) {
    if (!raw.trim()) return toast(t('tileEditor.enterUrl'));
    setBusy('icon');
    const data = await fetchIcon(normalizeUrl(raw));
    setBusy('');
    noIconFor.current = data ? '' : normalizeUrl(raw);
    if (!data) return toast(t('toast.noIcon'));
    setIcon(data);
  }

  async function useShareImage() {
    if (!url.trim()) return toast(t('tileEditor.enterUrl'));
    setBusy('share');
    const data = await fetchOgImage(normalizeUrl(url));
    setBusy('');
    if (!data) return toast(t('tileEditor.noShareImage'));
    setUpload(data);
    setImageUrl('');
  }

  // new tile: look the site up half a second after the URL stops changing
  useEffect(() => {
    const raw = url.trim();
    if (dial || !raw) return;
    let live = true;
    const timer = setTimeout(async () => {
      const meta = await fetchSiteMeta(normalizeUrl(raw));
      if (!live) return;
      const found = meta?.title;
      if (found) {
        setTitle((prev) => {
          if (prev.trim() && prev.trim() !== autoTitle.current) return prev;
          autoTitle.current = found;
          return found;
        });
      }
      if (touched.current) return;
      const share = meta?.image ? await imageDataUrl(meta.image, PREVIEW_WIDTH, 'image/jpeg') : null;
      if (!live || touched.current) return;
      setUpload(share || undefined);
      setNoShare(!share);
      setLook(share ? 'custom' : 'icon');
      setImageUrl('');
      if (!share) loadIcon(raw);
    }, 500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [url]);

  async function save(e: Event) {
    e.preventDefault();
    const u = normalizeUrl(url);
    const isNew = !dial;
    // the tile as it is saved now: "Take screenshot now" may have changed it since the editor opened
    const current = dial && (board.value.dials.find((x) => x.id === dial.id) || dial);
    const d: Dial = current ? { ...current } : { id: uid(), groupId: '', title: '', url: u, visits: 0, createdAt: Date.now() };
    const toScreenshot = !!current && look === 'auto' && !isAuto(current);
    const em = emoji.trim();
    const img = imageUrl.trim();

    if (look === 'emoji' && !em) return toast(t('tileEditor.pickEmoji'));
    if (look === 'custom' && !upload && !img && d.thumb !== 'custom') return toast(t('tileEditor.chooseImage'));

    d.url = u;
    d.groupId = groupId;
    d.title = title.trim() || d.title || hostOf(u);

    // a stored image changes only when a new one was obtained (or the user removed it on purpose)
    const stored = thumbs.value[d.id];
    const needIcon = look === 'icon' && !icon && !(d.thumb === 'icon' && stored) && noIconFor.current !== u;
    const fetched = needIcon ? await fetchIcon(u) : null;
    if (needIcon && !fetched) toast(t('toast.noIcon'));
    const image = applyLook(d, look, { stored, icon: icon || fetched, upload, img, emoji: em });
    if (image !== undefined) await setThumb(d.id, image);

    onClose();
    await update((s) => {
      const i = s.dials.findIndex((x) => x.id === d.id);
      if (i < 0) s.dials.push(d);
      else s.dials[i] = d;
    });

    // Title first, preview second: both rewrite the saved state, so they must not overlap.
    if (isNew && !title.trim()) {
      const siteTitle = (await fetchSiteMeta(u))?.title;
      if (siteTitle && board.value.dials.some((x) => x.id === d.id)) await update((s) => {
        const saved = s.dials.find((x) => x.id === d.id); // may be gone: the copy can be newer than the board on screen
        if (saved) saved.title = siteTitle;
      });
    }
    // Screenshot picked on another look: keep that look until the capture succeeds
    if (toScreenshot) refreshPreview(d);
    // a new tile set to Screenshot gets one right away; otherwise show the share image until the site is visited
    else if (isAuto(d) && !thumbs.value[d.id] && !d.image) {
      chrome.runtime.sendMessage({ type: isNew ? 'refreshPreview' : 'ogPreview', dialId: d.id }).catch(() => {});
    }
  }

  return (
    <Modal id="dialEditor" onClose={onClose}>
      <form id="dialForm" method="dialog" onSubmit={save}>
        <ModalHead title={dial ? t('tileEditor.editTitle') : t('tileEditor.addTitle')} />
        <Field label={t('tileEditor.url')}>
          <TextInput name="url" required placeholder="example.com" value={url} autoFocus={!dial}
            onValue={(v) => {
              setUrl(v);
              setIcon(undefined);
            }} />
        </Field>
        <Field label={t('tileEditor.title')}>
          <TextInput name="title" placeholder={t('tileEditor.titlePlaceholder')} value={title} onValue={setTitle} autoFocus={!!dial} />
        </Field>
        <Field label={t('tileEditor.group')}>
          <Select name="group" value={groupId} onValue={setGroupId}
            options={board.value.groups.map((g) => ({ value: g.id, label: (g.emoji ? g.emoji + ' ' : '') + g.title }))} />
        </Field>

        <div class="field">{t('tileEditor.look')}
          <Seg id="lookSeg" value={look} options={LOOKS.map((o) => ({ value: o.value, label: t(o.label) }))} onValue={(v) => {
            pickLook(v);
            if (v === 'icon' && !icon && dial?.thumb !== 'icon' && url.trim()) loadIcon();
          }} />
          <div class="look-row">
            <Preview dial={dial} look={look} url={url} emoji={emoji} icon={icon} image={upload || imageUrl.trim()}
              onImage={async ({ file, url: link }) => {
                pickLook('custom');
                if (file) {
                  setUpload(await shrinkImage(file, PREVIEW_WIDTH));
                  setImageUrl('');
                } else if (link) {
                  setUpload(undefined);
                  setImageUrl(link);
                }
              }} />

            {look === 'auto' && (
              <div class="look-pane">
                <Hint id="shotHint">{dial && isAuto(dial)
                  ? t('tileEditor.shotHintEdit')
                  : t('tileEditor.shotHintNew')}</Hint>
                {dial && <Button id="takeShot" onClick={() => refreshPreview(dial)}>{t('tileEditor.takeShot')}</Button>}
              </div>
            )}
            {look === 'icon' && (
              <div class="look-pane">
                <Hint>{t('tileEditor.iconHint')}</Hint>
                <Button id="fetchIcon" disabled={busy === 'icon'} onClick={() => loadIcon()}>{t('tileEditor.refreshIcon')}</Button>
                {noShare && <Hint id="shotOffer">{t('tileEditor.noShareHint')}</Hint>}
                {noShare && <Button id="useShot" onClick={() => pickLook('auto')}>{t('tileEditor.takeShotInstead')}</Button>}
              </div>
            )}
            {look === 'emoji' && (
              <div class="look-pane">
                <EmojiPicker id="tileEmojiPicker" value={emoji.trim()} onPick={setEmoji} />
                <TextInput name="emoji" placeholder={t('tileEditor.emojiPlaceholder')} maxLength={16} value={emoji} onValue={setEmoji} />
              </div>
            )}
            {look === 'custom' && (
              <div class="look-pane">
                <TextInput name="imageUrl" placeholder={t('tileEditor.imageUrlPlaceholder')} value={imageUrl} onValue={(v) => {
                  setImageUrl(v);
                  setUpload(undefined);
                }} />
                <div class="look-btns">
                  <FileButton id="uploadImage" accept="image/*" onFile={async (f) => {
                    setUpload(await shrinkImage(await readFile(f), PREVIEW_WIDTH));
                    setImageUrl('');
                  }}>{t('common.upload')}</FileButton>
                  <Button id="shareImage" disabled={busy === 'share'} onClick={useShareImage}>{t('tileEditor.useShareImage')}</Button>
                </div>
                <Hint>{t('tileEditor.shareImageHint')}</Hint>
              </div>
            )}
          </div>
        </div>

        <Actions start={dial && <Button id="dialDelete" variant="danger" onClick={() => { onClose(); deleteDial(dial); }}>{t('common.delete')}</Button>}>
          <Button data-close>{t('common.cancel')}</Button>
          <Button type="submit" variant="primary">{t('common.save')}</Button>
        </Actions>
      </form>
    </Modal>
  );
}

/** What the tile will look like. Images can be dropped on it. */
function Preview({ dial, look, url, emoji, icon, image, onImage }: {
  dial: Dial | null;
  look: Look;
  url: string;
  emoji: string;
  icon?: string;
  image?: string;
  onImage: (img: { file?: string; url?: string }) => void;
}) {
  const own = dial ? thumbs.value[dial.id] : undefined;
  const site = url.trim() ? faviconUrl(normalizeUrl(url)) : '';
  let src: string | undefined;
  let kind = '';
  let content = null;

  if (look === 'emoji') {
    kind = 'emoji';
    content = <span>{emoji.trim() || '🙂'}</span>;
  } else if (look === 'icon') {
    kind = 'icon';
    const img = icon || (dial?.thumb === 'icon' ? own : undefined) || site;
    if (img) content = <img src={img} alt="" />;
  } else if (look === 'custom') {
    src = image || (dial?.thumb === 'custom' ? own || dial.image : undefined);
    if (!src) content = <DropHint />;
  } else if (dial && isAuto(dial)) {
    src = own || dial.image;
  }
  if (look === 'auto' && !src) {
    kind = 'fallback';
    if (site) content = <img src={site} alt="" />;
  }

  return (
    <DropZone id="previewBox" class={'preview-box ' + kind} style={{ backgroundImage: src ? cssUrl(src) : undefined }} onImage={onImage}>
      {content}
    </DropZone>
  );
}

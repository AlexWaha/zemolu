import type { ComponentChildren, CSSProperties } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../i18n/index.ts';
import { readFile } from '../image.ts';
import './DropZone.css';
import { Icon } from './Icon.tsx';
import { cx } from './util.ts';

export type DroppedImage = { file?: string; url?: string };

const hasImage = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].some((type) => type === 'Files' || type === 'text/uri-list');

/**
 * Area that accepts images dropped on it: files (as a data URL) or links dragged from another page.
 * Highlights while an image is dragged over it.
 */
export function DropZone({ onImage, class: cls, id, style, children }: {
  onImage: (img: DroppedImage) => void;
  class?: string;
  id?: string;
  style?: CSSProperties;
  children?: ComponentChildren;
}) {
  const [over, setOver] = useState(false);
  return (
    <div
      id={id}
      class={cx(cls, over && 'drop-hover')}
      style={style}
      onDragOver={(e) => {
        if (!hasImage(e)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={async (e) => {
        setOver(false);
        const dt = e.dataTransfer;
        if (!dt) return;
        e.preventDefault();
        const file = [...dt.files].find((f) => f.type.startsWith('image/'));
        if (file) return onImage({ file: await readFile(file) });
        const url = dt.getData('text/uri-list').split('\n').find((l) => /^https?:/.test(l.trim()));
        if (url) onImage({ url: url.trim() });
      }}
    >
      {children}
    </div>
  );
}

/** "Drop an image here" placeholder for an empty DropZone. */
export const DropHint = () => <span class="drop-hint"><Icon name="image" />{t('drop.hint')}</span>;

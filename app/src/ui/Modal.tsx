import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { t } from '../i18n/index.ts';
import { GhostButton } from './Button.tsx';
import './Modal.css';
import { cx } from './util.ts';

/**
 * Modal dialog. Mount it to open it, unmount to close: `onClose` fires on Escape, a backdrop click,
 * a [data-close] button or a `method="dialog"` form submit (with the dialog's returnValue),
 * and the owner then stops rendering it.
 */
export function Modal({ id, small, onClose, children }: { id?: string; small?: boolean; onClose: (returnValue: string) => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  const downOnBackdrop = useRef(false);
  useLayoutEffect(() => {
    ref.current!.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      id={id}
      class={cx('modal', small && 'small')}
      onClose={() => onClose(ref.current!.returnValue)}
      // the dialog has padding, so a click that targets the dialog element may still be inside its box;
      // it is a backdrop click only when the pointer is outside the box (mousedown and click both)
      onMouseDown={(e) => (downOnBackdrop.current = outside(ref.current!, e))}
      onClick={(e) => {
        // a keyboard-activated click has detail 0 and zero coordinates, which outside() would read as outside
        const wasDown = downOnBackdrop.current;
        downOnBackdrop.current = false;
        if (wasDown && e.detail > 0 && outside(ref.current!, e)) ref.current!.close();
        if ((e.target as Element).closest('[data-close]')) ref.current!.close();
      }}
    >
      {children}
    </dialog>
  );
}

function outside(dialog: HTMLDialogElement, e: MouseEvent): boolean {
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/** Title row of a dialog with a close button. */
export const ModalHead = ({ title }: { title: string }) => (
  <div class="modal-head">
    <h2>{title}</h2>
    <GhostButton icon="close" title={t('common.close')} data-close />
  </div>
);

/** Bottom row of a dialog: `start` on the left (Delete), the rest on the right. */
export const Actions = ({ start, children }: { start?: ComponentChildren; children: ComponentChildren }) => (
  <div class="actions">{start}<span class="spacer" />{children}</div>
);

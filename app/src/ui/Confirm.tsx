import { signal } from '@preact/signals';
import { t } from '../i18n/index.ts';
import { Button } from './Button.tsx';
import { Actions, Modal } from './Modal.tsx';

type Ask = { key: number; text: string; ok?: string; resolve: (yes: boolean) => void };
const ask = signal<Ask | null>(null);
let asked = 0;

/** Ask a yes/no question in a small dialog. Resolves true when the user presses the OK button. */
export const confirm = (text: string, ok?: string) =>
  new Promise<boolean>((resolve) => (ask.value = { key: ++asked, text, ok, resolve }));

/** Render once near the root. */
export function ConfirmHost() {
  const a = ask.value;
  if (!a) return null;
  const close = (value: string) => {
    if (ask.value === a) ask.value = null;
    a.resolve(value === 'yes');
  };
  // a new key per question: back-to-back questions each get a freshly opened dialog
  return (
    <Modal key={a.key} id="confirmDlg" small onClose={close}>
      <form method="dialog">
        <p id="confirmText">{a.text}</p>
        <Actions>
          <Button data-close>{t('common.cancel')}</Button>
          <Button type="submit" value="yes" variant="primary" id="confirmYes">{a.ok ?? t('common.ok')}</Button>
        </Actions>
      </form>
    </Modal>
  );
}

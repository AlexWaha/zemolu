import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { Button } from './Button.tsx';

/** Button that opens the file chooser. `inputId` names the hidden input (tests fill it directly). */
export function FileButton({ accept, onFile, id, inputId, children }: {
  accept: string;
  onFile: (file: File) => void;
  id?: string;
  inputId?: string;
  children: ComponentChildren;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button id={id} onClick={() => input.current!.click()}>{children}</Button>
      <input ref={input} id={inputId} type="file" accept={accept} hidden onChange={(e) => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = '';
        if (file) onFile(file);
      }} />
    </>
  );
}

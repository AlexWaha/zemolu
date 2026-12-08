import type { ComponentChildren, InputHTMLAttributes } from 'preact';
import './Field.css';

/** Labeled form field: the label text above its control. */
export const Field = ({ label, children }: { label: string; children: ComponentChildren }) => (
  <label class="field">{label} {children}</label>
);

/** Single line text input. `onValue` gets the new text on every keystroke. */
export const TextInput = ({ onValue, ...rest }: InputHTMLAttributes<HTMLInputElement> & { onValue?: (v: string) => void }) => (
  <input type="text" autocomplete="off" onInput={onValue && ((e) => onValue(e.currentTarget.value))} {...rest} />
);

/** `lang` marks an option written in another language than the page, so screen readers pronounce it right. */
export type Option = { value: string; label: string; lang?: string };

/** Dropdown. The open list is styled like the context menu (customizable select). */
export const Select = ({ value, options, onValue, name }: { value: string; options: Option[]; onValue: (v: string) => void; name?: string }) => (
  <select name={name} value={value} onChange={(e) => onValue(e.currentTarget.value)}>
    {options.map((o) => <option key={o.value} value={o.value} lang={o.lang}>{o.label}</option>)}
  </select>
);

/** Small grey explanation under or next to a control. */
export const Hint = ({ children, id, hidden }: { children: ComponentChildren; id?: string; hidden?: boolean }) => (
  <p class="hint" id={id} hidden={hidden}>{children}</p>
);

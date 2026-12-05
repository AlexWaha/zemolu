import type { ButtonHTMLAttributes } from 'preact';
import './Button.css';
import { Icon, type IconName } from './Icon.tsx';
import { cx } from './util.ts';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'danger'; small?: boolean };

/** Text button. `primary` for the main action of a form, `danger` for deleting. */
export const Button = ({ variant, small, class: cls, type = 'button', ...rest }: ButtonProps) => (
  <button type={type} class={cx('btn', variant, small && 'small', cls as string)} {...rest} />
);

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; title: string };

/** Round glass button that sits on the background (groups bar, add tile). */
export const IconButton = ({ icon, class: cls, ...rest }: IconButtonProps) => (
  <button type="button" class={cx('icon-btn', cls as string)} {...rest}><Icon name={icon} /></button>
);

/** Borderless round button inside panels and dialogs (close). */
export const GhostButton = ({ icon, class: cls, ...rest }: IconButtonProps) => (
  <button type="button" class={cx('ghost-btn', cls as string)} {...rest}><Icon name={icon} /></button>
);

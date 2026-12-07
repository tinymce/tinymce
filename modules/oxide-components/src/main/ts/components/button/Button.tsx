import { forwardRef, type ButtonHTMLAttributes, type MouseEvent } from 'react';

import * as Bem from '../../utils/Bem';

const calculateClassFromVariant = (variant: 'primary' | 'secondary' | 'outlined' | 'naked', modifiers: { enabled: boolean }): string => {
  switch (variant) {
    case 'primary':
      return Bem.block('tox-button', modifiers);
    case 'secondary':
      return Bem.block('tox-button', { secondary: true, ...modifiers });
    case 'outlined':
      return Bem.block('tox-button', { 'secondary--outline': true, ...modifiers }); // TODO: Update to use correct BEM modifier when available #TINY-13169
    case 'naked':
      return Bem.block('tox-button', { naked: true, ...modifiers });
    default:
      return Bem.block('tox-button', modifiers);
  }
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: 'primary' | 'secondary' | 'outlined' | 'naked';
  readonly active?: boolean;
  /** When `disabled`, keep the button focusable: set `aria-disabled` instead of the native attribute, and ignore activation. */
  readonly focusableWhenDisabled?: boolean;
}

const blockActivation = (e: MouseEvent<HTMLButtonElement>) => {
  e.preventDefault();
  e.stopPropagation();
};

/** Primary UI component for user interaction */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  children,
  type = 'button',
  variant = 'primary',
  active = false,
  className,
  focusableWhenDisabled = false,
  disabled,
  onClick,
  'aria-disabled': ariaDisabled,
  ...props
}, ref) => {
  const softDisabled = focusableWhenDisabled && disabled === true;
  return (
    <button
      type={type}
      className={`${calculateClassFromVariant(variant, { enabled: active })} ${className ?? ''}`}
      ref={ref}
      {...props}
      disabled={focusableWhenDisabled ? undefined : disabled}
      aria-disabled={softDisabled || ariaDisabled}
      onClick={softDisabled ? blockActivation : onClick}
    >
      {children}
    </button>
  );
});

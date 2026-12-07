import { Fun, Id, Optional } from '@ephox/katamari';
import { Focus, SelectorExists, SugarElement, SugarShadowDom } from '@ephox/sugar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FC, type MouseEventHandler } from 'react';

import { Spinner } from '../../bespoke/tinymceai/spinner/Spinner';
import { useUniverse } from '../../contexts/universecontext/Universe';
import * as KeyMatch from '../../keynav/keyboard/KeyMatch';
import * as Keys from '../../keynav/keyboard/Keys';
import * as KeyboardNavigationHooks from '../../keynav/KeyboardNavigationHooks';
import * as Bem from '../../utils/Bem';
import { Button } from '../button/Button';

export interface ConfirmationProps {
  readonly text: string;
  readonly buttonName?: string;
  readonly cancelBtnName?: string;
  readonly onConfirm: () => Promise<void>;
  readonly onCancel: () => Promise<void>;
  /** Render a modal alert dialog: named by its text, Tab and Shift+Tab cycle its buttons, Esc cancels, and after Cancel or Esc the opener gets focus once the dialog unmounts. */
  readonly modal?: boolean;
}

const buttonSelector = 'button';
const dialogButtonSelector = 'button:not(:disabled)';

const isInsideButton = (target: EventTarget): boolean =>
  target instanceof Node && SelectorExists.closest(SugarElement.fromDom(target), buttonSelector);

const isConnected = (elem: SugarElement<Node>): boolean => elem.dom.isConnected;

// A pointer down outside a button would move focus out of the dialog
const keepFocusInDialog: MouseEventHandler<HTMLDivElement> = (e) => {
  if (!isInsideButton(e.target)) {
    e.preventDefault();
  }
};

const isEscape = KeyMatch.inSet(Keys.ESCAPE);
const isActivationKey = KeyMatch.inSet([ ...Keys.ENTER, ...Keys.SPACE ]);

// A held key that opened the dialog repeats on the focused button
const isRepeatedActivation = (e: KeyboardEvent): boolean => e.repeat && isActivationKey(e);

// Esc cancels on keyup; the keydown of the same press stays in the dialog. The keyup is bound here and not
// through the keynav Escape hook, which acts on keydown and skips an event that a handler already prevented.
const handleModalKeydown = (e: KeyboardEvent): void => {
  if (isEscape(e)) {
    e.preventDefault();
    e.stopPropagation();
  } else if (isRepeatedActivation(e)) {
    e.preventDefault();
  }
};

export const Confirmation: FC<ConfirmationProps> = ({
  text,
  buttonName,
  cancelBtnName,
  onConfirm,
  onCancel,
  modal = false
}) => {
  const { translate } = useUniverse();
  const resolvedButtonName = buttonName ?? translate('Yes');
  const resolvedCancelBtnName = cancelBtnName ?? translate('No');
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Never attached: the key hooks bind nothing unless the dialog is modal
  const unboundRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef(Optional.none<SugarElement<HTMLElement>>());
  const focusOpenerOnUnmountRef = useRef(false);
  const textId = useMemo(() => Id.generate('tox-confirmation-text'), []);
  const [ confirming, setConfirming ] = useState(false);

  // Runs before the effect below moves focus to the confirm button
  useLayoutEffect(() => {
    if (modal && dialogRef.current) {
      openerRef.current = Focus.active(SugarShadowDom.getRootNode(SugarElement.fromDom(dialogRef.current)));
    }
  }, [ modal ]);

  useEffect(() => {
    confirmButtonRef.current?.focus();
  }, [ confirmButtonRef ]);

  const cancel = useCallback(() => {
    if (modal) {
      focusOpenerOnUnmountRef.current = true;
    }
    // eslint-disable-next-line no-console
    void onCancel().catch(console.error);
  }, [ modal, onCancel ]);

  const handleModalKeyup = useCallback((e: KeyboardEvent): void => {
    if (isEscape(e)) {
      e.preventDefault();
      e.stopPropagation();
      if (!confirming) {
        cancel();
      }
    }
  }, [ confirming, cancel ]);

  // A native listener, not onKeyDown: React delegates onKeyDown to the root, so stopPropagation there
  // would not keep the Esc keydown from other listeners on the root or below it
  useEffect(() => {
    const dialog = dialogRef.current;
    if (modal && dialog) {
      dialog.addEventListener('keydown', handleModalKeydown);
      dialog.addEventListener('keyup', handleModalKeyup);
      return () => {
        dialog.removeEventListener('keydown', handleModalKeydown);
        dialog.removeEventListener('keyup', handleModalKeyup);
      };
    } else {
      return Fun.noop;
    }
  }, [ modal, handleModalKeyup ]);

  // A layout effect, as Preact drops a passive effect that has not run when the dialog closes early.
  // Preact runs this cleanup before it removes the dialog, so the focus waits for a microtask.
  useLayoutEffect(() => () => {
    if (focusOpenerOnUnmountRef.current) {
      const opener = openerRef.current;
      window.queueMicrotask(() => opener.filter(isConnected).each(Focus.focus));
    }
  }, []);

  const keyContainerRef = modal ? dialogRef : unboundRef;
  KeyboardNavigationHooks.useTabKeyNavigation({ containerRef: keyContainerRef, selector: dialogButtonSelector });

  const onClick: MouseEventHandler<HTMLButtonElement> = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    focusOpenerOnUnmountRef.current = false;
    if (modal) {
      // A click can leave focus on Cancel, which is disabled next and would drop focus
      confirmButtonRef.current?.focus();
    }
    setConfirming(true);
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    onConfirm().finally(() => {
      setConfirming(false);
    });
  }, [ modal, onConfirm ]);

  const dialogAttributes = modal ? { 'role': 'alertdialog', 'aria-modal': true, 'aria-labelledby': textId } : {};

  return <div className={Bem.block('tox-dialog-wrap')} onMouseDown={modal ? keepFocusInDialog : undefined}>
    <div style={{ display: 'flex' }} className={Bem.element('tox-dialog-wrap', 'backdrop')}>
      <dialog ref={dialogRef} style={{ margin: 'auto' }} className={Bem.block('tox-dialog')} {...dialogAttributes}>
        <div className={Bem.element('tox-dialog', 'body')}>
          <div id={modal ? textId : undefined} className={Bem.element('tox-dialog', 'body-content')}>
            {text}
          </div>
        </div>
        <div className={Bem.element('tox-dialog', 'footer')}>
          <div className={Bem.element('tox-dialog', 'footer-start')}></div>
          <div className={Bem.element('tox-dialog', 'footer-end')}>
            <Button
              variant='primary'
              ref={confirmButtonRef}
              disabled={confirming}
              focusableWhenDisabled={modal}
              onClick={onClick}
              aria-label={resolvedButtonName}
            >{confirming ? <Spinner type="circle" color='lightgray' /> : resolvedButtonName}</Button>
            <Button
              variant='secondary'
              disabled={confirming}
              onClick={cancel}
              aria-label={resolvedCancelBtnName}
            >{resolvedCancelBtnName}</Button>
          </div>
        </div>
      </dialog>
    </div>
  </div>;
};

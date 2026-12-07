import { Fun } from '@ephox/katamari';
import { SelectorFind, SugarElement } from '@ephox/sugar';
import { Button } from 'oxide-components/components/button/Button';
import * as Card from 'oxide-components/components/card/Card';
import { Confirmation, type ConfirmationProps } from 'oxide-components/components/confirmation/Confirmation';
import { ConfirmationHost, type ConfirmationHostHandle } from 'oxide-components/components/confirmation/internals/ConfirmationHost';
import { UniverseProvider } from 'oxide-components/contexts/universecontext/UniverseProvider';
import * as Bem from 'oxide-components/utils/Bem';
import { act, createRef, useState, type FC } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import * as SnapshotTestUtils from './utils/SnapshotTestUtils';

type ModalConfirmationProps = Partial<Pick<ConfirmationProps, 'onConfirm' | 'onCancel'>>;

interface OpenDialogFixtureProps {
  readonly closeOnCancel?: boolean;
}

interface CardListFixtureProps {
  readonly onConfirm: () => void;
}

interface RecordedKeyEvent {
  readonly target: EventTarget | null;
  readonly repeat: boolean;
}

const confirmationText = 'Are you sure?';
const yesLabel = 'Yes';
const noLabel = 'No';
const openDialogLabel = 'Open dialog';
const restoreThisVersionLabel = 'Restore this version';
const cardListLabel = 'Revisions';
const dialogSelector = Bem.blockSelector('tox-dialog');
const backdropSelector = Bem.elementSelector('tox-dialog-wrap', 'backdrop');
const spaceDown = '[Space>]';
const spaceUp = '[/Space]';
const escapeKey = '{Escape}';
const tabKey = '{Tab}';

const pending = (): Promise<void> => new Promise<void>(Fun.noop);

// A button that opens a modal Confirmation, which Yes closes, and No and Escape close unless closeOnCancel is false
const OpenDialogFixture: FC<OpenDialogFixtureProps> = ({ closeOnCancel = true }) => {
  const [ open, setOpen ] = useState(false);
  return <>
    <button onClick={() => setOpen(true)}>{openDialogLabel}</button>
    {open && <Confirmation
      modal
      text={confirmationText}
      onConfirm={() => {
        setOpen(false);
        return Promise.resolve();
      }}
      onCancel={() => {
        setOpen(!closeOnCancel);
        return Promise.resolve();
      }}
    />}
  </>;
};

// As in Revision History: the list keyer clicks Restore this version on the Enter or Space keydown
const CardListFixture: FC<CardListFixtureProps> = ({ onConfirm }) => {
  const [ open, setOpen ] = useState(false);
  return <>
    <Card.CardList ariaLabel={cardListLabel}>
      <Card.Root index={0}>
        <Button variant='outlined' tabIndex={-1} onClick={() => setOpen(true)}>{restoreThisVersionLabel}</Button>
      </Card.Root>
    </Card.CardList>
    {open && <Confirmation
      modal
      text={confirmationText}
      onConfirm={() => {
        setOpen(false);
        onConfirm();
        return Promise.resolve();
      }}
      onCancel={() => {
        setOpen(false);
        return Promise.resolve();
      }}
    />}
  </>;
};

describe('browser.ConfirmationTest', () => {
  const wrapper = SnapshotTestUtils.snapshotWrapper;

  it('TINY-13783: should call onConfirm when the confirm button is clicked', async () => {
    const ref = createRef<ConfirmationHostHandle>();
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    const { getByLabelText } = render(
      <ConfirmationHost ref={ref} />,
      { wrapper }
    );

    ref.current?.confirm({ text: confirmationText, onConfirm });

    await expect.poll(() => document.querySelector(Bem.blockSelector('tox-dialog-wrap'))).not.toBeNull();
    await userEvent.click(getByLabelText(yesLabel));

    await expect.poll(Fun.constant(onConfirm)).toHaveBeenCalledOnce();
    await expect.poll(() => document.querySelector(Bem.blockSelector('tox-dialog-wrap'))).toBeNull();
  });

  it('TINY-13783: should call onCancel when the cancel button is clicked', async () => {
    const ref = createRef<ConfirmationHostHandle>();
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    const { getByLabelText } = render(
      <ConfirmationHost ref={ref} />,
      { wrapper }
    );

    ref.current?.confirm({ text: confirmationText, onConfirm });

    await expect.poll(() => document.querySelector(Bem.blockSelector('tox-dialog-wrap'))).not.toBeNull();
    await userEvent.click(getByLabelText(noLabel));

    expect(onConfirm).not.toHaveBeenCalled();
    await expect.poll(() => document.querySelector(Bem.blockSelector('tox-dialog-wrap'))).toBeNull();
  });

  it('TINYMCE-14775: a pending confirmation settling should not close a newer confirmation', async () => {
    const ref = createRef<ConfirmationHostHandle>();
    let resolveFirst: () => void = Fun.noop;
    const firstConfirm = vi.fn(() => new Promise<void>((resolve) => {
      resolveFirst = resolve;
    }));

    const { getByLabelText } = render(
      <ConfirmationHost ref={ref} />,
      { wrapper }
    );

    ref.current?.confirm({ text: 'First?', onConfirm: firstConfirm });
    await expect.poll(() => document.querySelector(Bem.blockSelector('tox-dialog-wrap'))).not.toBeNull();
    await userEvent.click(getByLabelText(yesLabel));
    await expect.poll(Fun.constant(firstConfirm)).toHaveBeenCalledOnce();

    ref.current?.confirm({ text: 'Second?', onConfirm: vi.fn().mockResolvedValue(undefined) });
    await expect.poll(() => document.querySelector(Bem.elementSelector('tox-dialog', 'body-content'))?.textContent).toBe('Second?');
    expect(getByLabelText(yesLabel).element().hasAttribute('disabled'), 'The newer confirmation should not inherit the pending state').toBe(false);

    await act(async () => {
      resolveFirst();
    });
    expect(document.querySelector(Bem.elementSelector('tox-dialog', 'body-content'))?.textContent).toBe('Second?');
  });

  it('TINY-13783: should focus the confirm button when the dialog opens', async () => {
    const ref = createRef<ConfirmationHostHandle>();

    render(
      <ConfirmationHost ref={ref} />,
      { wrapper }
    );

    ref.current?.confirm({ text: confirmationText, onConfirm: vi.fn().mockResolvedValue(undefined) });

    await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe(yesLabel);
  });

  describe('Snapshot Tests', () => {
    it('TINYMCE-14505: Should match snapshot for the idle dialog', () => {
      const { asFragment } = render(
        <Confirmation
          text={confirmationText}
          buttonName={yesLabel}
          cancelBtnName={noLabel}
          onConfirm={() => Promise.resolve()}
          onCancel={() => Promise.resolve()}
        />,
        { wrapper }
      );
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Idle dialog');
    });

    it('TINYMCE-14505: Should match snapshot for the confirming dialog', async () => {
      const { asFragment, getByLabelText, container } = render(
        <Confirmation
          text={confirmationText}
          buttonName={yesLabel}
          cancelBtnName={noLabel}
          onConfirm={() => new Promise<void>(Fun.noop)}
          onCancel={() => Promise.resolve()}
        />,
        { wrapper }
      );

      await userEvent.click(getByLabelText(yesLabel));
      await expect.poll(() => container.querySelector(Bem.elementSelector('tox-ai', 'spinner'))).not.toBeNull();

      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Confirming dialog');
    });

    it('TINYMCE-15206: Should match snapshot for the idle modal dialog', () => {
      const { asFragment } = render(
        <Confirmation
          modal
          text={confirmationText}
          onConfirm={() => Promise.resolve()}
          onCancel={() => Promise.resolve()}
        />,
        { wrapper }
      );
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Idle modal dialog');
    });

    it('TINYMCE-15206: Should match snapshot for the pending modal dialog', async () => {
      const { asFragment, getByRole } = render(
        <Confirmation
          modal
          text={confirmationText}
          onConfirm={pending}
          onCancel={() => Promise.resolve()}
        />,
        { wrapper }
      );

      const yes = getByRole('button', { name: yesLabel });
      await userEvent.click(yes);
      await expect.element(yes).toHaveAttribute('aria-disabled', 'true');

      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Pending modal dialog');
    });
  });

  describe('modal', () => {
    const renderModal = ({ onConfirm = () => Promise.resolve(), onCancel = () => Promise.resolve() }: ModalConfirmationProps = {}) => render(
      <Confirmation modal text={confirmationText} onConfirm={onConfirm} onCancel={onCancel} />,
      { wrapper }
    );

    it('TINYMCE-15206: Tab from No focuses Yes', async () => {
      const { getByRole } = renderModal();
      const no = getByRole('button', { name: noLabel });
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      no.element().focus();
      await expect.element(no).toHaveFocus();
      await userEvent.keyboard(tabKey);
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
    });

    it('TINYMCE-15206: Shift+Tab from Yes focuses No', async () => {
      const { getByRole } = renderModal();
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      await expect.element(getByRole('button', { name: noLabel })).toHaveFocus();
    });

    it('TINYMCE-15206: the Tab keydown does not reach the parent', async () => {
      const onKeyDown = vi.fn();
      const { container: parent, getByRole } = renderModal();
      parent.addEventListener('keydown', onKeyDown);
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard(tabKey);
      expect(onKeyDown).not.toHaveBeenCalled();
    });

    it('TINYMCE-15206: Enter on Yes calls onConfirm', async () => {
      const onConfirm = vi.fn().mockResolvedValue(undefined);
      const { getByRole } = renderModal({ onConfirm });
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      await expect.poll(Fun.constant(onConfirm)).toHaveBeenCalledOnce();
    });

    it('TINYMCE-15206: Space on Yes calls onConfirm', async () => {
      const onConfirm = vi.fn().mockResolvedValue(undefined);
      const { getByRole } = renderModal({ onConfirm });
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard('[Space]');
      await expect.poll(Fun.constant(onConfirm)).toHaveBeenCalledOnce();
    });

    it('TINYMCE-15206: Escape calls onCancel', async () => {
      const onCancel = vi.fn().mockResolvedValue(undefined);
      const { getByRole } = renderModal({ onCancel });
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard(escapeKey);
      await expect.poll(Fun.constant(onCancel)).toHaveBeenCalledOnce();
    });

    it('TINYMCE-15206: the Escape keydown does not reach the parent', async () => {
      const onKeyDown = vi.fn();
      const { container: parent, getByRole } = renderModal();
      parent.addEventListener('keydown', onKeyDown);
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard(escapeKey);
      expect(onKeyDown).not.toHaveBeenCalled();
    });

    it('TINYMCE-15206: the Escape keyup does not reach the parent', async () => {
      const onKeyUp = vi.fn();
      const { container: parent, getByRole } = renderModal();
      parent.addEventListener('keyup', onKeyUp);
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard(escapeKey);
      expect(onKeyUp).not.toHaveBeenCalled();
    });

    it('TINYMCE-15206: Escape while Yes is pending does not call onCancel', async () => {
      const onCancel = vi.fn().mockResolvedValue(undefined);
      const { getByRole } = renderModal({ onConfirm: pending, onCancel });
      const yes = getByRole('button', { name: yesLabel });
      await userEvent.click(yes);
      await expect.element(yes).toHaveAttribute('aria-disabled', 'true');
      await userEvent.keyboard(escapeKey);
      expect(onCancel).not.toHaveBeenCalled();
    });

    it('TINYMCE-15206: Tab while Yes is pending keeps focus on Yes', async () => {
      const { getByRole } = renderModal({ onConfirm: pending });
      const yes = getByRole('button', { name: yesLabel });
      await userEvent.click(yes);
      await expect.element(yes).toHaveAttribute('aria-disabled', 'true');
      await userEvent.keyboard(tabKey);
      await expect.element(yes).toHaveFocus();
    });

    it('TINYMCE-15206: the dialog has the alertdialog role and aria-modal true', async () => {
      const { getByRole } = renderModal();
      await expect.element(getByRole('alertdialog')).toHaveAttribute('aria-modal', 'true');
    });

    it('TINYMCE-15206: the alertdialog name is the text', async () => {
      const { getByRole } = renderModal();
      await expect.element(getByRole('alertdialog', { name: confirmationText })).toBeVisible();
    });

    it('TINYMCE-15206: the dialog has no aria-describedby', async () => {
      const { getByRole } = renderModal();
      await expect.element(getByRole('alertdialog')).not.toHaveAttribute('aria-describedby');
    });

    it('TINYMCE-15206: a click on the text keeps focus on Yes', async () => {
      const { getByRole, getByText } = renderModal();
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.click(getByText(confirmationText));
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
    });

    it('TINYMCE-15206: a click on the backdrop keeps focus on Yes', async () => {
      const { container, getByRole } = renderModal();
      const backdrop = SelectorFind.descendant<HTMLElement>(SugarElement.fromDom(container), backdropSelector).getOrDie();
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.click(backdrop.dom, { position: { x: 5, y: 5 }});
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
    });

    it('TINYMCE-15206: Escape returns focus to the Open dialog button', async () => {
      const { getByRole } = render(<OpenDialogFixture />, { wrapper });
      await userEvent.click(getByRole('button', { name: openDialogLabel }));
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard(escapeKey);
      await expect.element(getByRole('button', { name: openDialogLabel })).toHaveFocus();
    });

    it('TINYMCE-15206: no alertdialog is rendered when No focuses the Open dialog button', async () => {
      const { getByRole } = render(<OpenDialogFixture />, { wrapper });
      const openDialog = getByRole('button', { name: openDialogLabel });
      await userEvent.click(openDialog);
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      const alertdialogAtFocus: boolean[] = [];
      openDialog.element().addEventListener('focus', () => alertdialogAtFocus.push(getByRole('alertdialog').query() !== null));
      await userEvent.click(getByRole('button', { name: noLabel }));
      await expect.element(openDialog).toHaveFocus();
      expect(alertdialogAtFocus).toEqual([ false ]);
    });

    it('TINYMCE-15206: Yes after Escape with closeOnCancel false does not focus the Open dialog button', async () => {
      const { getByRole } = render(<OpenDialogFixture closeOnCancel={false} />, { wrapper });
      const openDialog = getByRole('button', { name: openDialogLabel });
      const yes = getByRole('button', { name: yesLabel });
      await userEvent.click(openDialog);
      await expect.element(yes).toHaveFocus();
      await userEvent.keyboard(escapeKey);
      await userEvent.click(yes);
      await expect.element(getByRole('alertdialog')).not.toBeInTheDocument();
      expect(document.activeElement).not.toBe(openDialog.element());
    });

    it('TINYMCE-15206: without modal, the dialog has no role and no aria-modal', () => {
      const { container } = render(
        <Confirmation text={confirmationText} onConfirm={() => Promise.resolve()} onCancel={() => Promise.resolve()} />,
        { wrapper }
      );
      const dialog = SelectorFind.descendant<HTMLElement>(SugarElement.fromDom(container), dialogSelector).getOrDie();
      expect(dialog.dom.hasAttribute('role')).toBe(false);
      expect(dialog.dom.hasAttribute('aria-modal')).toBe(false);
    });

    it('TINYMCE-15206: without modal, the Escape keydown reaches the parent', async () => {
      const onKeyDown = vi.fn();
      const { container: parent, getByRole } = render(
        <Confirmation text={confirmationText} onConfirm={() => Promise.resolve()} onCancel={() => Promise.resolve()} />,
        { wrapper }
      );
      parent.addEventListener('keydown', onKeyDown);
      await expect.element(getByRole('button', { name: yesLabel })).toHaveFocus();
      await userEvent.keyboard(escapeKey);
      expect(onKeyDown).toHaveBeenCalledOnce();
    });
  });

  describe('modal in a card list', () => {
    const renderCardList = () => {
      const onConfirm = vi.fn();
      const screen = render(<CardListFixture onConfirm={onConfirm} />, { wrapper });
      const restore = screen.getByRole('button', { name: restoreThisVersionLabel });
      const yes = screen.getByRole('button', { name: yesLabel });
      return { onConfirm, restore, yes };
    };

    const recordKeyEvents = (type: 'keydown' | 'keyup') => {
      const events: RecordedKeyEvent[] = [];
      const record = (e: KeyboardEvent) => events.push({ target: e.target, repeat: e.repeat });
      document.addEventListener(type, record, true);
      return { events, stop: () => document.removeEventListener(type, record, true) };
    };

    // Releases the key even when the steps while it is held fail
    const pWithKeyHeld = async (pPress: () => Promise<void>, pRelease: () => Promise<void>, pWhileHeld: () => Promise<Element>): Promise<Element> => {
      await pPress();
      try {
        return await pWhileHeld();
      } finally {
        await pRelease();
      }
    };

    // A second keyboard state sends the press while Playwright still holds the key, so the browser marks it as a repeat
    const pRepeatKeydownOnYes = async (yes: Locator, press: string, release: string, keyName: string): Promise<void> => {
      const hold = userEvent.setup();
      const repeat = userEvent.setup();
      const keydowns = recordKeyEvents('keydown');
      const yesButton = await pWithKeyHeld(() => hold.keyboard(press), () => hold.keyboard(release), async () => {
        await expect.element(yes).toHaveFocus();
        const button = yes.element();
        await repeat.keyboard(press);
        return button;
      });
      keydowns.stop();
      expect(keydowns.events, `The repeat ${keyName} keydown should land on Yes`).toContainEqual({ target: yesButton, repeat: true });
    };

    it('TINYMCE-15206: Space held on Restore this version until Yes has focus, then the Space keyup on Yes, does not call onConfirm', async () => {
      const { onConfirm, restore, yes } = renderCardList();
      restore.element().focus();
      await expect.element(restore).toHaveFocus();
      const keyups = recordKeyEvents('keyup');
      const yesButton = await pWithKeyHeld(() => userEvent.keyboard(spaceDown), () => userEvent.keyboard(spaceUp), async () => {
        await expect.element(yes).toHaveFocus();
        return yes.element();
      });
      keyups.stop();
      expect(keyups.events.map((e) => e.target), 'The Space keyup should land on Yes').toEqual([ yesButton ]);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('TINYMCE-15206: Enter held on Restore this version until Yes has focus, then a repeat Enter keydown on Yes, does not call onConfirm', async () => {
      const { onConfirm, restore, yes } = renderCardList();
      restore.element().focus();
      await expect.element(restore).toHaveFocus();
      await pRepeatKeydownOnYes(yes, '{Enter>}', '{/Enter}', 'Enter');
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('TINYMCE-15206: Space held on Restore this version until Yes has focus, then a repeat Space keydown on Yes, does not call onConfirm', async () => {
      const { onConfirm, restore, yes } = renderCardList();
      restore.element().focus();
      await expect.element(restore).toHaveFocus();
      await pRepeatKeydownOnYes(yes, spaceDown, spaceUp, 'Space');
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  describe('Universe translate', () => {

    it('TINYMCE-14751: should render the translated Yes/No labels when buttonName and cancelBtnName are not provided', async () => {
      const translate = vi.fn<(text: string) => string>((text) => `translated-${text}`);
      const mockUniverse = { getIcon: Fun.constant(''), translate };
      const ref = createRef<ConfirmationHostHandle>();

      const { getByLabelText } = render(
        <UniverseProvider resources={mockUniverse}>
          <ConfirmationHost ref={ref} />
        </UniverseProvider>,
        { wrapper }
      );

      ref.current?.confirm({ text: confirmationText, onConfirm: vi.fn().mockResolvedValue(undefined) });

      await expect.poll(() => document.querySelector(Bem.blockSelector('tox-dialog-wrap'))).not.toBeNull();

      expect(getByLabelText(`translated-${yesLabel}`).element()).toBeVisible();
      expect(getByLabelText(`translated-${noLabel}`).element()).toBeVisible();
      expect(translate).toHaveBeenCalledWith(yesLabel);
      expect(translate).toHaveBeenCalledWith(noLabel);
    });

    it('TINYMCE-14751: should render the provided buttonName/cancelBtnName instead of calling translate', () => {
      const translate = vi.fn<(text: string) => string>((text) => `translated-${text}`);
      const mockUniverse = { getIcon: Fun.constant(''), translate };

      const { getByLabelText } = render(
        <UniverseProvider resources={mockUniverse}>
          <Confirmation
            text={confirmationText}
            buttonName="Confirm"
            cancelBtnName="Deny"
            onConfirm={() => Promise.resolve()}
            onCancel={() => Promise.resolve()}
          />
        </UniverseProvider>,
        { wrapper }
      );

      expect(getByLabelText('Confirm').element()).toBeVisible();
      expect(getByLabelText('Deny').element()).toBeVisible();
      expect(translate).not.toHaveBeenCalled();
    });
  });
});

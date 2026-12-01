import { Optional } from '@ephox/katamari';
import { tooltipsEventTarget } from 'oxide-components/components/tooltip/internals/Context';
import * as Tooltip from 'oxide-components/components/tooltip/Tooltip';
import { useEscapeKeyNavigation, useExecutionType, useSpecialKeyNavigation, useTabKeyNavigation } from 'oxide-components/keynav/KeyboardNavigationHooks';
import * as Bem from 'oxide-components/utils/Bem';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

const store: string[] = [];

const clearStore = () => {
  store.splice(0, store.length);
};

const wrapper = ({ children }: { children: React.ReactNode }) => <div className={Bem.block('tox')}>{children}</div>;

const openTooltipSelector = `${Bem.blockSelector('tox-tooltip')}:popover-open`;

const pWaitTooltipOpen = () => expect.poll(() => document.querySelector(openTooltipSelector)).not.toBeNull();

const pWaitTooltipClosed = () => expect.poll(() => document.querySelector(openTooltipSelector)).toBeNull();

// Simulates a host tooltip (e.g. an alloy toolbar one) that closes synchronously, so a later
// closeAllTooltips() call for the same Escape finds no tooltip left to close.
const openExternalTooltip = () => {
  let open = true;
  const close = (e: Event) => {
    if (open) {
      open = false;
      e.preventDefault();
    }
  };
  tooltipsEventTarget.addEventListener('CloseExternalTooltips', close);
  return {
    isOpen: () => open,
    remove: () => tooltipsEventTarget.removeEventListener('CloseExternalTooltips', close)
  };
};

const TooltipButton = () => (
  <Tooltip.Root>
    <Tooltip.Trigger>
      <button className="action" tabIndex={-1}>Action</button>
    </Tooltip.Trigger>
    <Tooltip.Content text="Action tooltip" />
  </Tooltip.Root>
);

describe('browser.keynav.TooltipEscapeTest', () => {
  it('TINYMCE-14659: Esc with an open tooltip should only close it when one element has both execution and tabbing keying', async () => {
    const Container = () => {
      const ref = useRef<HTMLDivElement>(null);
      // Registration order matters: the execution listener runs first and closes the tooltip,
      // the tabbing listener runs second on the same element and must not navigate.
      useExecutionType({
        containerRef: ref,
        doExecute: () => Optional.none(),
        useEnter: true,
        useSpace: false,
        useDown: false,
        useControlEnter: false
      });
      useTabKeyNavigation({
        containerRef: ref,
        selector: '.action',
        escape: () => {
          store.push('escape');
          ref.current?.focus();
          return Optional.some(true);
        }
      });
      return (
        <div ref={ref} data-testid="container" tabIndex={-1}>
          <button className="action" tabIndex={-1}>Action</button>
        </div>
      );
    };

    clearStore();
    const { getByTestId, getByRole } = render(<Container />, { wrapper });
    const container = getByTestId('container');
    const button = getByRole('button');

    (button.element() as HTMLElement).focus();
    await expect.element(button).toHaveFocus();
    const tooltip = openExternalTooltip();

    try {
      await userEvent.keyboard('{Escape}');
      expect(tooltip.isOpen(), 'First Esc should close the tooltip').toBe(false);
      expect(store, 'First Esc should not navigate').toEqual([]);
      await expect.element(button).toHaveFocus();
    } finally {
      tooltip.remove();
    }

    await userEvent.keyboard('{Escape}');
    expect(store, 'Second Esc should navigate').toEqual([ 'escape' ]);
    await expect.element(container).toHaveFocus();
  });

  it('TINYMCE-14659: Esc without a tooltip should navigate once and not close a tooltip opened by that navigation', async () => {
    let openedTooltip: Optional<ReturnType<typeof openExternalTooltip>> = Optional.none();

    const Container = () => {
      const ref = useRef<HTMLDivElement>(null);
      // Registration order matters: the tabbing listener runs first and navigates, which opens a tooltip,
      // the execution listener runs second on the same element and must not close it.
      useTabKeyNavigation({
        containerRef: ref,
        selector: '.action',
        escape: () => {
          store.push('escape');
          ref.current?.focus();
          openedTooltip = Optional.some(openExternalTooltip());
          return Optional.some(true);
        }
      });
      useExecutionType({
        containerRef: ref,
        doExecute: () => Optional.none(),
        useEnter: true,
        useSpace: false,
        useDown: false,
        useControlEnter: false
      });
      return (
        <div ref={ref} data-testid="container" tabIndex={-1}>
          <button className="action" tabIndex={-1}>Action</button>
        </div>
      );
    };

    clearStore();
    const { getByTestId, getByRole } = render(<Container />, { wrapper });
    const container = getByTestId('container');
    const button = getByRole('button');

    (button.element() as HTMLElement).focus();
    await expect.element(button).toHaveFocus();

    try {
      await userEvent.keyboard('{Escape}');
      expect(store, 'Esc should navigate exactly once').toEqual([ 'escape' ]);
      await expect.element(container).toHaveFocus();
      expect(openedTooltip.exists((tooltip) => tooltip.isOpen()), 'The tooltip opened by the navigation should stay open').toBe(true);
    } finally {
      openedTooltip.each((tooltip) => tooltip.remove());
    }
  });

  it('TINYMCE-14659: Esc with an open tooltip should only close it and not call the special keying onEscape', async () => {
    const Container = () => {
      const ref = useRef<HTMLDivElement>(null);
      useSpecialKeyNavigation({
        containerRef: ref,
        onEscape: () => {
          store.push('escape');
        }
      });
      return (
        <div ref={ref} data-testid="container" tabIndex={-1}>
          <TooltipButton />
        </div>
      );
    };

    clearStore();
    const { getByRole } = render(<Container />, { wrapper });
    const button = getByRole('button');

    (button.element() as HTMLElement).focus();
    await expect.element(button).toHaveFocus();
    await pWaitTooltipOpen();

    await userEvent.keyboard('{Escape}');
    await pWaitTooltipClosed();
    expect(store, 'Esc closing a tooltip should not call onEscape').toEqual([]);

    await userEvent.keyboard('{Escape}');
    expect(store, 'Esc without a tooltip should call onEscape').toEqual([ 'escape' ]);
  });

  it('TINYMCE-14659: Esc with an open tooltip should only close it and not call the escaping keying onEscape', async () => {
    const Container = () => {
      const ref = useRef<HTMLDivElement>(null);
      useEscapeKeyNavigation({
        containerRef: ref,
        onEscape: () => {
          store.push('escape');
          return Optional.some(true);
        }
      });
      return (
        <div ref={ref} data-testid="container" tabIndex={-1}>
          <TooltipButton />
        </div>
      );
    };

    clearStore();
    const { getByRole } = render(<Container />, { wrapper });
    const button = getByRole('button');

    (button.element() as HTMLElement).focus();
    await expect.element(button).toHaveFocus();
    await pWaitTooltipOpen();

    await userEvent.keyboard('{Escape}');
    await pWaitTooltipClosed();
    expect(store, 'Esc closing a tooltip should not call onEscape').toEqual([]);

    await userEvent.keyboard('{Escape}');
    expect(store, 'Esc without a tooltip should call onEscape').toEqual([ 'escape' ]);
  });
});

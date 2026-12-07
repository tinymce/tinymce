import { Button, type ButtonProps } from 'oxide-components/components/button/Button';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import * as SnapshotTestUtils from './utils/SnapshotTestUtils';

describe('browser.components.ButtonTest', () => {
  const renderStates = (variant: ButtonProps['variant']) => render(
    <>
      <Button variant={variant}>Default</Button>
      <Button variant={variant} active>Active</Button>
      <Button variant={variant} disabled>Disabled</Button>
    </>,
    { wrapper: SnapshotTestUtils.snapshotWrapper }
  );

  describe('Snapshot Tests', () => {
    it('TINYMCE-14505: Should match snapshot for the primary variant', () => {
      const { asFragment } = renderStates('primary');
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Primary variant');
    });

    it('TINYMCE-14505: Should match snapshot for the secondary variant', () => {
      const { asFragment } = renderStates('secondary');
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Secondary variant');
    });

    it('TINYMCE-14505: Should match snapshot for the outlined variant', () => {
      const { asFragment } = renderStates('outlined');
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Outlined variant');
    });

    it('TINYMCE-14505: Should match snapshot for the naked variant', () => {
      const { asFragment } = renderStates('naked');
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Naked variant');
    });

    it('TINYMCE-14505: Should match snapshot for a button with a custom className', () => {
      const { asFragment } = render(<Button className="custom-class">Custom</Button>, { wrapper: SnapshotTestUtils.snapshotWrapper });
      expect(SnapshotTestUtils.normalize(asFragment())).toMatchSnapshot('Custom className');
    });
  });

  describe('focusableWhenDisabled', () => {
    const renderDisabled = (onClick = vi.fn()) => render(
      <Button disabled focusableWhenDisabled onClick={onClick}>Disabled</Button>,
      { wrapper: SnapshotTestUtils.snapshotWrapper }
    );

    it('TINYMCE-15105: Should set aria-disabled instead of the native disabled attribute', async () => {
      const { getByRole } = renderDisabled();
      const button = getByRole('button', { name: 'Disabled' });
      await expect.element(button).toHaveAttribute('aria-disabled', 'true');
      await expect.element(button).not.toHaveAttribute('disabled');
    });

    it('TINYMCE-15206: Should have no aria-disabled when enabled', async () => {
      const { getByRole } = render(
        <Button focusableWhenDisabled>Enabled</Button>,
        { wrapper: SnapshotTestUtils.snapshotWrapper }
      );
      await expect.element(getByRole('button', { name: 'Enabled' })).not.toHaveAttribute('aria-disabled');
    });

    it('TINYMCE-15206: Should keep the aria-disabled prop when enabled', async () => {
      const { getByRole } = render(
        <Button focusableWhenDisabled aria-disabled>Enabled</Button>,
        { wrapper: SnapshotTestUtils.snapshotWrapper }
      );
      await expect.element(getByRole('button', { name: 'Enabled' })).toHaveAttribute('aria-disabled', 'true');
    });

    it('TINYMCE-15105: Should stay in the Tab order', async () => {
      const { getByRole } = renderDisabled();
      await userEvent.tab();
      await expect.element(getByRole('button', { name: 'Disabled' })).toHaveFocus();
    });

    it('TINYMCE-15105: Should ignore a click', async () => {
      const onClick = vi.fn();
      const { getByRole } = renderDisabled(onClick);
      // Playwright treats aria-disabled as not actionable, so skip that check
      await userEvent.click(getByRole('button', { name: 'Disabled' }), { force: true });
      expect(onClick).not.toHaveBeenCalled();
    });

    it('TINYMCE-15105: Should ignore Enter', async () => {
      const onClick = vi.fn();
      const { getByRole } = renderDisabled(onClick);
      await userEvent.tab();
      await expect.element(getByRole('button', { name: 'Disabled' })).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      expect(onClick).not.toHaveBeenCalled();
    });

    it('TINYMCE-15105: Should ignore Space', async () => {
      const onClick = vi.fn();
      const { getByRole } = renderDisabled(onClick);
      await userEvent.tab();
      await expect.element(getByRole('button', { name: 'Disabled' })).toHaveFocus();
      await userEvent.keyboard(' ');
      expect(onClick).not.toHaveBeenCalled();
    });

    it('TINYMCE-15105: Should keep focus when the button becomes enabled', async () => {
      const { getByRole, rerender } = renderDisabled();
      const button = getByRole('button', { name: 'Disabled' });
      await userEvent.tab();
      await expect.element(button).toHaveFocus();

      rerender(<Button disabled={false} focusableWhenDisabled>Disabled</Button>);
      await expect.element(button).not.toHaveAttribute('aria-disabled');
      await expect.element(button).toHaveFocus();
    });
  });
});

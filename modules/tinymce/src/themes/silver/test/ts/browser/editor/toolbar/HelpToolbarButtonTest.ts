import { UiFinder } from '@ephox/agar';
import { context, describe, it } from '@ephox/bedrock-client';
import { PlatformDetection } from '@ephox/sand';
import { TinyDom, TinyHooks, TinyUiActions } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import HelpPlugin from 'tinymce/plugins/help/Plugin';

import * as TooltipUtils from '../../../module/TooltipUtils';

describe('browser.tinymce.themes.silver.editor.toolbar.HelpToolbarButtonTest', () => {
  const helpButtonSelector = 'button[data-mce-name="help"]';

  context('Without the help plugin', () => {
    const hook = TinyHooks.bddSetupLight<Editor>({
      base_url: '/project/tinymce/js/tinymce',
      toolbar: 'bold help'
    }, []);

    it('TINYMCE-15285: Should not render a help toolbar button', () => {
      const editor = hook.editor();
      const container = TinyDom.container(editor);
      UiFinder.exists(container, '.tox-editor-header button[data-mce-name="bold"]');
      UiFinder.notExists(container, helpButtonSelector);
    });
  });

  context('With the help plugin', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      base_url: '/project/tinymce/js/tinymce',
      plugins: 'help',
      toolbar: 'help'
    }, [ HelpPlugin ]);

    it('TINYMCE-15285: Should render a help toolbar button that opens the help dialog', async () => {
      const editor = hook.editor();
      UiFinder.exists(TinyDom.container(editor), helpButtonSelector);
      TinyUiActions.clickOnToolbar(editor, helpButtonSelector);
      await TinyUiActions.pWaitForDialogByTitle(editor, 'Help');
      TinyUiActions.closeDialog(editor);
    });

    it('TINYMCE-15285: Should show the Alt+0 keyboard shortcut in the help toolbar button tooltip', async () => {
      const editor = hook.editor();
      const os = PlatformDetection.detect().os;
      const alt = os.isMacOS() || os.isiOS() ? '⌥' : 'Alt+';
      await TooltipUtils.pAssertTooltip(editor, () => TooltipUtils.pTriggerTooltipWithMouse(editor, helpButtonSelector), `Help (${alt}0)`);
      await TooltipUtils.pCloseTooltip(editor, helpButtonSelector);
    });
  });
});

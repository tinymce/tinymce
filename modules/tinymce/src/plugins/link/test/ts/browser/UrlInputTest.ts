import { FocusTools, Keys, UiControls, UiFinder, Waiter } from '@ephox/agar';
import { afterEach, context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { PlatformDetection } from '@ephox/sand';
import { Attribute, SugarBody, SugarDocument } from '@ephox/sugar';
import { TinyHooks, TinyUiActions, TinyContentActions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import Plugin from 'tinymce/plugins/link/Plugin';

import { TestLinkUi } from '../module/TestLinkUi';

const popupListboxSelector = '.tox-dialog__popups [role="listbox"]';

describe('browser.tinymce.plugins.link.UrlInputTest', () => {

  const platform = PlatformDetection.detect();

  const hook = TinyHooks.bddSetupLight<Editor>({
    plugins: 'link',
    toolbar: 'link',
    base_url: '/project/tinymce/js/tinymce'
  }, [ Plugin ]);

  const pOpenLinkDialogWithKeyboard = async (editor: Editor) => {
    TinyContentActions.keystroke(editor, 'K'.charCodeAt(0), platform.os.isMacOS() ? { meta: true } : { ctrl: true });
    await TinyUiActions.pWaitForDialog(editor);
  };

  it('TBA: insert url by typing', async () => {
    const editor = hook.editor();
    await TestLinkUi.pOpenLinkDialog(editor);
    FocusTools.setActiveValue(SugarDocument.getDocument(), 'http://www.test.com/');
    TestLinkUi.assertDialogContents({
      href: 'http://www.test.com/',
      text: 'http://www.test.com/'
    });
    TinyUiActions.closeDialog(editor);
  });

  it('TINY-2884: insert url by keyboard shortcut', async () => {
    const editor = hook.editor();
    await pOpenLinkDialogWithKeyboard(editor);
    FocusTools.setActiveValue(SugarDocument.getDocument(), 'http://www.test.com/');
    TestLinkUi.assertDialogContents({
      href: 'http://www.test.com/',
      text: 'http://www.test.com/'
    });
    TinyUiActions.closeDialog(editor);
  });

  it('TINYMCE-15100: Down opens the listbox in the dialog popups', async () => {
    const editor = hook.editor();
    editor.setContent('<h1>Header One</h1>');
    await TestLinkUi.pOpenLinkDialog(editor);
    TinyUiActions.keydown(editor, Keys.down());
    await UiFinder.pWaitForVisible('Waiting for the listbox', SugarBody.body(), popupListboxSelector);
    TinyUiActions.keystroke(editor, Keys.escape());
    TinyUiActions.closeDialog(editor);
  });

  context('TINYMCE-15099: invalid state of the URL field', () => {
    afterEach(() => {
      hook.editor().options.unset('file_picker_validator_handler');
    });

    const pGetUrlInput = (editor: Editor) =>
      TestLinkUi.pFindTargetByLabelInDialog<HTMLInputElement>(editor, 'URL');

    it('TINYMCE-15099: should not mark values the dialog accepts as invalid without a validator', async () => {
      const editor = hook.editor();
      await TestLinkUi.pOpenLinkDialog(editor);
      const input = await pGetUrlInput(editor);
      Arr.each([ 'a', '#a', '/page', 'www' ], (value) => {
        UiControls.setValue(input, value, 'input');
        assert.isTrue(input.dom.validity.valid, `"${value}" should be natively valid`);
      });
      TinyUiActions.closeDialog(editor);
    });

    it('TINYMCE-15099: should set aria-invalid="true" only when file_picker_validator_handler returns invalid', async () => {
      const editor = hook.editor();
      editor.options.set('file_picker_validator_handler', (info, callback) =>
        callback(info.url === 'bad' ? { status: 'invalid', message: 'Bad URL' } : { status: 'valid', message: '' })
      );
      await TestLinkUi.pOpenLinkDialog(editor);
      const input = await pGetUrlInput(editor);

      UiControls.setValue(input, 'bad', 'input');
      await Waiter.pTryUntil('Waiting for the invalid state', () => assert.equal(Attribute.get(input, 'aria-invalid'), 'true'));

      UiControls.setValue(input, '#a', 'input');
      await Waiter.pTryUntil('Waiting for the valid state', () => assert.equal(Attribute.get(input, 'aria-invalid'), 'false'));
      TinyUiActions.closeDialog(editor);
    });
  });
});

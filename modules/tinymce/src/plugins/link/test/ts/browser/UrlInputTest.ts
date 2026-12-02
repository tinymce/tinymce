import { FocusTools, Keys, UiControls, UiFinder, Waiter } from '@ephox/agar';
import { afterEach, before, context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { PlatformDetection } from '@ephox/sand';
import { Attribute, SugarBody, SugarDocument, TextContent } from '@ephox/sugar';
import { TinyHooks, TinyUiActions, TinyContentActions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import Plugin from 'tinymce/plugins/link/Plugin';

import { TestLinkUi } from '../module/TestLinkUi';

const popupListboxSelector = '.tox-dialog__popups [role="listbox"]';
// Bem is not a dependency of the tinymce package
const statusRegionSelector = '.tox-control-wrap > [role="status"]';
const modalStatusRegionSelector = `[role="dialog"][aria-modal="true"] ${statusRegionSelector}`;
const urlInputSelector = '.tox-dialog input[inputmode="url"]';
const urlLabelSelector = '.tox-dialog label:contains("URL")';
const headerValue = 'Header';
const oneSuggestionText = '1 suggestion is available';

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

describe('browser.tinymce.plugins.link.UrlInputTest status region', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    plugins: 'link',
    toolbar: 'link',
    anchor_top: false,
    anchor_bottom: false,
    base_url: '/project/tinymce/js/tinymce'
  }, [ Plugin ]);

  before(() => {
    TestLinkUi.clearHistory();
  });

  const getStatusText = () =>
    TextContent.get(UiFinder.findIn(SugarBody.body(), statusRegionSelector).getOrDie());

  it('TINYMCE-10975: status region is in the aria-modal dialog', async () => {
    const editor = hook.editor();
    editor.setContent('<h1>Header One</h1>');
    await TestLinkUi.pOpenLinkDialog(editor);
    UiFinder.exists(SugarBody.body(), modalStatusRegionSelector);
    TinyUiActions.closeDialog(editor);
  });

  it('TINYMCE-10975: status region text is "1 suggestion is available" after the active value is set to Header', async () => {
    const editor = hook.editor();
    editor.setContent('<h1>Header One</h1>');
    await TestLinkUi.pOpenLinkDialog(editor);
    FocusTools.setActiveValue(SugarDocument.getDocument(), headerValue);
    await Waiter.pTryUntil('Waiting for the status region text', () => {
      assert.equal(getStatusText(), oneSuggestionText);
    });
    TinyUiActions.closeDialog(editor);
  });

  it('TINYMCE-10975: Enter with the listbox open closes the dialog and adds a[href="Header"] to the content', async () => {
    const editor = hook.editor();
    editor.setContent('<h1>Header One</h1>');
    await TestLinkUi.pOpenLinkDialog(editor);
    FocusTools.setActiveValue(SugarDocument.getDocument(), headerValue);
    await UiFinder.pWaitForVisible('Waiting for the listbox', SugarBody.body(), popupListboxSelector);
    TinyUiActions.keydown(editor, Keys.enter());
    await TestLinkUi.pWaitForDialogClose();
    await TestLinkUi.pAssertContentPresence(editor, { 'a[href="Header"]': 1 });
  });
});

describe('browser.tinymce.plugins.link.UrlInputTest with typeahead_urls false', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    plugins: 'link',
    toolbar: 'link',
    typeahead_urls: false,
    base_url: '/project/tinymce/js/tinymce'
  }, [ Plugin ]);

  const getUrlInput = () => UiFinder.findIn(SugarBody.body(), urlInputSelector).getOrDie();

  it('TINYMCE-10975: URL input has no role attribute', async () => {
    const editor = hook.editor();
    await TestLinkUi.pOpenLinkDialog(editor);
    assert.isUndefined(Attribute.get(getUrlInput(), 'role'));
    TinyUiActions.closeDialog(editor);
  });

  it('TINYMCE-10975: URL label for attribute is the URL input id', async () => {
    const editor = hook.editor();
    await TestLinkUi.pOpenLinkDialog(editor);
    const urlLabel = UiFinder.findIn(SugarBody.body(), urlLabelSelector).getOrDie();
    assert.equal(Attribute.get(urlLabel, 'for'), Attribute.get(getUrlInput(), 'id'));
    TinyUiActions.closeDialog(editor);
  });
});

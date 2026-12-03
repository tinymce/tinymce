import { Keys, UiFinder } from '@ephox/agar';
import { afterEach, describe, it } from '@ephox/bedrock-client';
import { SugarBody } from '@ephox/sugar';
import { TinyAssertions, TinyDom, TinyHooks, TinySelections, TinyState, TinyUiActions } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import ListsPlugin from 'tinymce/plugins/lists/Plugin';

type ListMenuTitle = 'Numbered list' | 'Bullet list';

const pOpenFormatMenu = async (editor: Editor): Promise<void> => {
  TinyUiActions.clickOnMenu(editor, 'button:contains("Format")');
  await TinyUiActions.pWaitForUi(editor, '[role="menuitemcheckbox"][aria-label="Numbered list"]');
};

const pClickMenuItem = async (editor: Editor, title: ListMenuTitle): Promise<void> => {
  await pOpenFormatMenu(editor);
  TinyUiActions.clickOnUi(editor, `[role="menuitemcheckbox"][aria-label="${title}"]`);
  await UiFinder.pWaitForNotExists('Menu should close after clicking an item', SugarBody.body(), '.tox-menu');
};

describe('browser.tinymce.plugins.lists.MenuItemsTest', () => {
  const hook = TinyHooks.bddSetup<Editor>({
    plugins: 'lists',
    menubar: 'format',
    toolbar: 'numlist bullist',
    indent: false,
    base_url: '/project/tinymce/js/tinymce'
  }, [ ListsPlugin ]);

  afterEach(async () => {
    const editor = hook.editor();
    TinyUiActions.keyup(editor, Keys.escape());
    await UiFinder.pWaitForNotExists('Menus should be closed', SugarBody.body(), '.tox-menu');
  });

  it('TINYMCE-15329: Numbered list and Bullet list are toggle menu items without a submenu', async () => {
    const editor = hook.editor();
    editor.setContent('<p>a</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 0);
    await pOpenFormatMenu(editor);
    const body = SugarBody.body();
    UiFinder.exists(body, '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-haspopup="false"]');
    UiFinder.exists(body, '[role="menuitemcheckbox"][aria-label="Bullet list"][aria-haspopup="false"]');
    UiFinder.notExists(body, '[role="menuitemcheckbox"][aria-label="Numbered list"] .tox-collection__item-caret');
    UiFinder.notExists(body, '[role="menuitemcheckbox"][aria-label="Bullet list"] .tox-collection__item-caret');
  });

  it('TINYMCE-15329: Numbered list is checked and Bullet list unchecked inside an ordered list', async () => {
    const editor = hook.editor();
    editor.setContent('<ol><li>a</li></ol>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
    await pOpenFormatMenu(editor);
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-checked="true"]');
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Bullet list"][aria-checked="false"]');
  });

  it('TINYMCE-15329: Bullet list is checked and Numbered list unchecked inside an unordered list', async () => {
    const editor = hook.editor();
    editor.setContent('<ul><li>a</li></ul>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
    await pOpenFormatMenu(editor);
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-checked="false"]');
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Bullet list"][aria-checked="true"]');
  });

  it('TINYMCE-15329: Numbered list and Bullet list are unchecked outside a list', async () => {
    const editor = hook.editor();
    editor.setContent('<p>a</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 0);
    await pOpenFormatMenu(editor);
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-checked="false"]');
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Bullet list"][aria-checked="false"]');
  });

  it('TINYMCE-15329: Clicking Numbered list creates an ordered list', async () => {
    const editor = hook.editor();
    editor.setContent('<p>a</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 0);
    await pClickMenuItem(editor, 'Numbered list');
    TinyAssertions.assertContent(editor, '<ol><li>a</li></ol>');
  });

  it('TINYMCE-15329: Clicking Bullet list creates an unordered list', async () => {
    const editor = hook.editor();
    editor.setContent('<p>a</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 0);
    await pClickMenuItem(editor, 'Bullet list');
    TinyAssertions.assertContent(editor, '<ul><li>a</li></ul>');
  });

  it('TINYMCE-15329: Clicking Numbered list inside an ordered list removes the list', async () => {
    const editor = hook.editor();
    editor.setContent('<ol><li>a</li></ol>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
    await pClickMenuItem(editor, 'Numbered list');
    TinyAssertions.assertContent(editor, '<p>a</p>');
  });

  it('TINYMCE-15329: Clicking Bullet list inside an unordered list removes the list', async () => {
    const editor = hook.editor();
    editor.setContent('<ul><li>a</li></ul>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
    await pClickMenuItem(editor, 'Bullet list');
    TinyAssertions.assertContent(editor, '<p>a</p>');
  });

  it('TINYMCE-15329: Numbered list and Bullet list menu items are disabled in a noneditable root', async () => {
    await TinyState.withNoneditableRootEditorAsync<Editor>(hook.editor(), async (editor) => {
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenFormatMenu(editor);
      UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-disabled="true"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Bullet list"][aria-disabled="true"]');
    });
  });

  it('TINYMCE-15329: Numbered list and Bullet list menu items are disabled inside a non-editable list, like the toolbar buttons', async () => {
    const editor = hook.editor();
    editor.setContent('<ol contenteditable="false"><li contenteditable="true">x</li></ol>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
    editor.nodeChanged();
    UiFinder.exists(TinyDom.container(editor), 'button[data-mce-name="numlist"][aria-disabled="true"]');
    UiFinder.exists(TinyDom.container(editor), 'button[data-mce-name="bullist"][aria-disabled="true"]');
    await pOpenFormatMenu(editor);
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-disabled="true"]');
    UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Bullet list"][aria-disabled="true"]');
  });
});

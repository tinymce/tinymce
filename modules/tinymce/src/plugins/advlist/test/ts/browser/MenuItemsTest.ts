import { FocusTools, Keys, UiFinder } from '@ephox/agar';
import { afterEach, context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { Attribute, SugarBody, SugarDocument, SugarElement } from '@ephox/sugar';
import { TinyAssertions, TinyContentActions, TinyDom, TinyHooks, TinySelections, TinyUiActions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import AdvListPlugin from 'tinymce/plugins/advlist/Plugin';
import ListsPlugin from 'tinymce/plugins/lists/Plugin';

// With 2+ styles the submenu is a grid of the styles, like the menu of the toolbar split button
const submenuItemSelector = '.tox-selected-menu .tox-fancymenuitem .tox-collection--toolbar-lg [role="menuitemradio"]';

const pOpenFormatMenu = async (editor: Editor, itemSelector: string): Promise<void> => {
  TinyUiActions.clickOnMenu(editor, 'button:contains("Format")');
  await TinyUiActions.pWaitForUi(editor, itemSelector);
};

const pOpenListSubmenu = async (editor: Editor, title: string): Promise<void> => {
  await pOpenFormatMenu(editor, `[role="menuitem"][aria-label="${title}"]`);
  TinyUiActions.clickOnUi(editor, `[role="menuitem"][aria-label="${title}"]`);
  await TinyUiActions.pWaitForUi(editor, submenuItemSelector);
};

const pCloseMenus = async (editor: Editor): Promise<void> => {
  TinyUiActions.keyup(editor, Keys.escape());
  TinyUiActions.keyup(editor, Keys.escape());
  await UiFinder.pWaitForNotExists('Menus should be closed', SugarBody.body(), '.tox-menu');
};

const getSubmenuItems = (): SugarElement<HTMLElement>[] =>
  UiFinder.findAllIn<HTMLElement>(SugarBody.body(), submenuItemSelector);

const assertSubmenuItemLabels = (expected: string[]): void => {
  const labels = Arr.map(getSubmenuItems(), (item) => Attribute.get(item, 'aria-label'));
  assert.deepEqual(labels, expected, 'Submenu item labels');
};

const assertSubmenuGridRows = (expected: number[]): void => {
  const rows = UiFinder.findAllIn<HTMLElement>(SugarBody.body(), '.tox-selected-menu .tox-fancymenuitem .tox-collection--toolbar-lg .tox-collection__group');
  assert.deepEqual(Arr.map(rows, (row) => UiFinder.findAllIn(row, '[role="menuitemradio"]').length), expected, 'Submenu items per row');
};

const assertCheckedItems = (expectedChecked: string[]): void => {
  const checked = Arr.filter(getSubmenuItems(), (item) => Attribute.get(item, 'aria-checked') === 'true');
  assert.deepEqual(Arr.map(checked, (item) => Attribute.get(item, 'aria-label')), expectedChecked, 'Checked submenu items');
  const unchecked = Arr.filter(getSubmenuItems(), (item) => Attribute.get(item, 'aria-checked') === 'false');
  assert.lengthOf(unchecked, getSubmenuItems().length - expectedChecked.length, 'All other items should have aria-checked="false"');
};

const assertSubmenuIcons = (editor: Editor, expectedIconNames: string[]): void => {
  const icons = editor.ui.registry.getAll().icons;
  const items = getSubmenuItems();
  assert.lengthOf(items, expectedIconNames.length, 'Number of submenu items');
  Arr.each(items, (item, i) => {
    const svg = UiFinder.findIn<SVGElement>(item, '.tox-collection__item-icon svg').getOrDie();
    const expected = SugarElement.fromHtml<SVGElement>(icons[expectedIconNames[i]]);
    // An unknown icon name renders the `temporary-placeholder` icon, so compare the drawing. The rendered
    // svg gets extra attributes (e.g. `focusable`), so only its contents are compared
    assert.equal(svg.dom.innerHTML, expected.dom.innerHTML, `Icon of item ${i} should be ${expectedIconNames[i]}`);
    // The previews are shown at their real size, like in the menu of the toolbar split button
    const rect = svg.dom.getBoundingClientRect();
    assert.equal(rect.width, 48, `Icon of item ${i} should be 48px wide`);
    assert.equal(rect.height, 48, `Icon of item ${i} should be 48px high`);
  });
};

const pClickSubmenuItem = async (editor: Editor, listTitle: string, itemTitle: string): Promise<void> => {
  await pOpenListSubmenu(editor, listTitle);
  TinyUiActions.clickOnUi(editor, `${submenuItemSelector}[aria-label="${itemTitle}"]`);
  await UiFinder.pWaitForNotExists('Menus should close after clicking an item', SugarBody.body(), '.tox-menu');
};

const pClickToggleMenuItem = async (editor: Editor, title: string): Promise<void> => {
  const selector = `[role="menuitemcheckbox"][aria-label="${title}"]`;
  await pOpenFormatMenu(editor, selector);
  TinyUiActions.clickOnUi(editor, selector);
  await UiFinder.pWaitForNotExists('Menu should close after clicking an item', SugarBody.body(), '.tox-menu');
};

describe('browser.tinymce.plugins.advlist.MenuItemsTest', () => {
  context('Default styles', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      plugins: 'lists advlist',
      menubar: 'format',
      toolbar: false,
      indent: false,
      base_url: '/project/tinymce/js/tinymce'
    }, [ ListsPlugin, AdvListPlugin ]);

    afterEach(async () => {
      await pCloseMenus(hook.editor());
    });

    it('TINYMCE-15329: Numbered list submenu lists the default number styles in order', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertSubmenuItemLabels([ 'Default', 'Lower Alpha', 'Lower Greek', 'Lower Roman', 'Upper Alpha', 'Upper Roman' ]);
    });

    it('TINYMCE-15329: Numbered list submenu shows the number styles in a grid of 3 columns', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertSubmenuGridRows([ 3, 3 ]);
    });

    it('TINYMCE-15329: Bullet list submenu shows the bullet styles in a grid of 4 columns', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Bullet list');
      assertSubmenuGridRows([ 4 ]);
    });

    it('TINYMCE-15329: Bullet list submenu lists the default bullet styles in order', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Bullet list');
      assertSubmenuItemLabels([ 'Default', 'Disc', 'Circle', 'Square' ]);
    });

    it('TINYMCE-15329: Clicking "Lower Roman" in the Numbered list submenu creates a lower-roman ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Lower Roman');
      TinyAssertions.assertContent(editor, '<ol style="list-style-type: lower-roman;"><li>a</li></ol>');
    });

    it('TINYMCE-15329: Clicking "Square" in the Bullet list submenu creates a square unordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Bullet list', 'Square');
      TinyAssertions.assertContent(editor, '<ul style="list-style-type: square;"><li>a</li></ul>');
    });

    it('TINYMCE-15329: Clicking "Default" in the Numbered list submenu creates an ordered list without a style', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Default');
      TinyAssertions.assertContent(editor, '<ol><li>a</li></ol>');
    });

    it('TINYMCE-15329: Numbered list submenu checks only the style of the current ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol style="list-style-type: lower-alpha;"><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertCheckedItems([ 'Lower Alpha' ]);
    });

    it('TINYMCE-15329: Numbered list submenu checks "Default" when the ordered list has no style', async () => {
      const editor = hook.editor();
      editor.setContent('<ol><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertCheckedItems([ 'Default' ]);
    });

    it('TINYMCE-15329: Bullet list submenu checks only the style of the current unordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ul style="list-style-type: square;"><li>a</li></ul>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Bullet list');
      assertCheckedItems([ 'Square' ]);
    });

    it('TINYMCE-15329: Bullet list submenu has no checked item when the selection is in an ordered list', async () => {
      const editor = hook.editor();
      // An unstyled list makes "Default" match by style value, so only the list type check prevents it being checked
      editor.setContent('<ol><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Bullet list');
      assertCheckedItems([]);
    });

    it('TINYMCE-15329: Each Numbered list submenu item renders its icon at its real size', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertSubmenuIcons(editor, [
        'list-num-default',
        'list-num-lower-alpha',
        'list-num-lower-greek',
        'list-num-lower-roman',
        'list-num-upper-alpha',
        'list-num-upper-roman'
      ]);
    });

    it('TINYMCE-15329: Each Bullet list submenu item renders its icon at its real size', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Bullet list');
      assertSubmenuIcons(editor, [ 'list-bull-default', 'list-bull-disc', 'list-bull-circle', 'list-bull-square' ]);
    });

    it('TINYMCE-15329: Numbered list and Bullet list menu items announce their submenu', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenFormatMenu(editor, '[role="menuitem"][aria-label="Numbered list"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitem"][aria-label="Numbered list"][aria-haspopup="true"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitem"][aria-label="Bullet list"][aria-haspopup="true"]');
    });

    it('TINYMCE-15329: Numbered list submenu checks "Lower Alpha" for a lower-latin ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol style="list-style-type: lower-latin;"><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertCheckedItems([ 'Lower Alpha' ]);
    });

    it('TINYMCE-15329: Clicking the checked "Lower Roman" style removes the ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol style="list-style-type: lower-roman;"><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Lower Roman');
      TinyAssertions.assertContent(editor, '<p>a</p>');
    });

    it('TINYMCE-15329: Clicking the checked "Default" style removes the unstyled ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Default');
      TinyAssertions.assertContent(editor, '<p>a</p>');
    });

    it('TINYMCE-15329: Clicking the checked alias "Lower Alpha" style removes the lower-latin ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol style="list-style-type: lower-latin;"><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Lower Alpha');
      TinyAssertions.assertContent(editor, '<p>a</p>');
    });

    it('TINYMCE-15329: Clicking an unchecked style changes the style of the ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol style="list-style-type: lower-roman;"><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Upper Roman');
      TinyAssertions.assertContent(editor, '<ol style="list-style-type: upper-roman;"><li>a</li></ol>');
    });
  });

  context('Custom number styles', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      plugins: 'lists advlist',
      menubar: 'format',
      toolbar: false,
      indent: false,
      advlist_number_styles: 'upper-roman,lower-alpha',
      base_url: '/project/tinymce/js/tinymce'
    }, [ ListsPlugin, AdvListPlugin ]);

    afterEach(async () => {
      await pCloseMenus(hook.editor());
    });

    it('TINYMCE-15329: Numbered list submenu only lists the configured number styles', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertSubmenuItemLabels([ 'Upper Roman', 'Lower Alpha' ]);
    });

    it('TINYMCE-15329: Numbered list submenu shows the configured number styles in a single row', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenListSubmenu(editor, 'Numbered list');
      assertSubmenuGridRows([ 2 ]);
    });

    it('TINYMCE-15329: Clicking a configured number style creates a list with that style', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pClickSubmenuItem(editor, 'Numbered list', 'Upper Roman');
      TinyAssertions.assertContent(editor, '<ol style="list-style-type: upper-roman;"><li>a</li></ol>');
    });
  });

  context('Keyboard navigation', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      plugins: 'lists advlist',
      menubar: 'format',
      menu: {
        format: { title: 'Format', items: 'numlist bullist' }
      },
      toolbar: false,
      indent: false,
      base_url: '/project/tinymce/js/tinymce'
    }, [ ListsPlugin, AdvListPlugin ]);

    const pOpenNumberedListSubmenuWithKeyboard = async (editor: Editor): Promise<void> => {
      const doc = SugarDocument.getDocument();
      TinyContentActions.keystroke(editor, 120, { alt: true });
      await FocusTools.pTryOnSelector('The Format menu button should be focused', doc, '.tox-mbtn:contains("Format")');
      TinyUiActions.keydown(editor, Keys.down());
      await FocusTools.pTryOnSelector('The Numbered list item should be focused', doc, '[role="menuitem"][aria-label="Numbered list"]');
      TinyUiActions.keydown(editor, Keys.right());
      await FocusTools.pTryOnSelector('The first style of the grid should be focused', doc, `${submenuItemSelector}[aria-label="Default"]`);
    };

    afterEach(async () => {
      await pCloseMenus(hook.editor());
    });

    it('TINYMCE-15329: The arrow keys move in the grid and Enter applies the focused style', async () => {
      const editor = hook.editor();
      const doc = SugarDocument.getDocument();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenNumberedListSubmenuWithKeyboard(editor);
      TinyUiActions.keydown(editor, Keys.right());
      await FocusTools.pTryOnSelector('Right should move to the next style of the row', doc, `${submenuItemSelector}[aria-label="Lower Alpha"]`);
      TinyUiActions.keydown(editor, Keys.down());
      await FocusTools.pTryOnSelector('Down should move to the style below', doc, `${submenuItemSelector}[aria-label="Upper Alpha"]`);
      TinyUiActions.keydown(editor, Keys.enter());
      await UiFinder.pWaitForNotExists('Menus should close after choosing a style', SugarBody.body(), '.tox-menu');
      TinyAssertions.assertContent(editor, '<ol style="list-style-type: upper-alpha;"><li>a</li></ol>');
    });

    it('TINYMCE-15329: Escape closes the grid and returns the focus to the Numbered list item', async () => {
      const editor = hook.editor();
      const doc = SugarDocument.getDocument();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenNumberedListSubmenuWithKeyboard(editor);
      TinyUiActions.keyup(editor, Keys.escape());
      await UiFinder.pWaitForNotExists('The grid should be closed', SugarBody.body(), submenuItemSelector);
      await FocusTools.pTryOnSelector('The Numbered list item should be focused', doc, '[role="menuitem"][aria-label="Numbered list"]');
      TinyAssertions.assertContent(editor, '<p>a</p>');
    });
  });

  context('No number styles', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      plugins: 'lists advlist',
      menubar: 'format',
      toolbar: false,
      indent: false,
      advlist_number_styles: '',
      base_url: '/project/tinymce/js/tinymce'
    }, [ ListsPlugin, AdvListPlugin ]);

    afterEach(async () => {
      await pCloseMenus(hook.editor());
    });

    it('TINYMCE-15329: Numbered list is a toggle menu item without a submenu', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenFormatMenu(editor, '[role="menuitemcheckbox"][aria-label="Numbered list"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-checked="false"]');
      UiFinder.notExists(SugarBody.body(), '[aria-label="Numbered list"] .tox-collection__item-caret');
    });

    it('TINYMCE-15329: Numbered list toggle menu item is checked inside an ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pOpenFormatMenu(editor, '[role="menuitemcheckbox"][aria-label="Numbered list"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitemcheckbox"][aria-label="Numbered list"][aria-checked="true"]');
    });

    it('TINYMCE-15329: Clicking the Numbered list toggle menu item creates an unstyled ordered list', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pClickToggleMenuItem(editor, 'Numbered list');
      TinyAssertions.assertContent(editor, '<ol><li>a</li></ol>');
    });

    it('TINYMCE-15329: Clicking the Numbered list toggle menu item inside an ordered list removes the list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pClickToggleMenuItem(editor, 'Numbered list');
      TinyAssertions.assertContent(editor, '<p>a</p>');
    });
  });

  context('Single number style', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      plugins: 'lists advlist',
      menubar: 'format',
      toolbar: false,
      indent: false,
      advlist_number_styles: 'lower-alpha',
      base_url: '/project/tinymce/js/tinymce'
    }, [ ListsPlugin, AdvListPlugin ]);

    afterEach(async () => {
      await pCloseMenus(hook.editor());
    });

    it('TINYMCE-15329: Numbered list is a toggle menu item without a submenu', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pOpenFormatMenu(editor, '[role="menuitemcheckbox"][aria-label="Numbered list"]');
      UiFinder.notExists(SugarBody.body(), '[aria-label="Numbered list"] .tox-collection__item-caret');
    });

    it('TINYMCE-15329: Clicking the Numbered list toggle menu item creates a list with the configured style', async () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 0);
      await pClickToggleMenuItem(editor, 'Numbered list');
      TinyAssertions.assertContent(editor, '<ol style="list-style-type: lower-alpha;"><li>a</li></ol>');
    });

    it('TINYMCE-15329: Clicking the Numbered list toggle menu item inside an ordered list removes the list', async () => {
      const editor = hook.editor();
      editor.setContent('<ol style="list-style-type: lower-alpha;"><li>a</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      await pClickToggleMenuItem(editor, 'Numbered list');
      TinyAssertions.assertContent(editor, '<p>a</p>');
    });
  });

  context('Non-editable list', () => {
    const hook = TinyHooks.bddSetup<Editor>({
      plugins: 'lists advlist',
      menubar: 'format',
      toolbar: 'numlist bullist',
      indent: false,
      base_url: '/project/tinymce/js/tinymce'
    }, [ ListsPlugin, AdvListPlugin ]);

    afterEach(async () => {
      await pCloseMenus(hook.editor());
    });

    it('TINYMCE-15329: Numbered list and Bullet list menu items are disabled inside a non-editable list, like the toolbar buttons', async () => {
      const editor = hook.editor();
      editor.setContent('<ol contenteditable="false"><li contenteditable="true">x</li></ol>');
      TinySelections.setCursor(editor, [ 0, 0, 0 ], 0);
      editor.nodeChanged();
      UiFinder.exists(TinyDom.container(editor), 'button[data-mce-name="numlist"][aria-disabled="true"]');
      UiFinder.exists(TinyDom.container(editor), 'button[data-mce-name="bullist"][aria-disabled="true"]');
      await pOpenFormatMenu(editor, '[role="menuitem"][aria-label="Numbered list"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitem"][aria-label="Numbered list"][aria-disabled="true"]');
      UiFinder.exists(SugarBody.body(), '[role="menuitem"][aria-label="Bullet list"][aria-disabled="true"]');
    });
  });
});

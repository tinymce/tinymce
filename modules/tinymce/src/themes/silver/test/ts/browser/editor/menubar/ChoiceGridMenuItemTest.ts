import { FocusTools, Keys, TestStore, UiFinder } from '@ephox/agar';
import { afterEach, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { Attribute, SugarBody, SugarDocument, type SugarElement } from '@ephox/sugar';
import { TinyHooks, TinyUiActions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import type { Menu } from 'tinymce/core/api/ui/Ui';

describe('browser.tinymce.themes.silver.editor.menubar.ChoiceGridMenuItemTest', () => {
  const store = TestStore<string>();
  const letters = [ 'a', 'b', 'c', 'd', 'e' ];
  const gridSelector = '.tox-selected-menu .tox-fancymenuitem .tox-collection.tox-collection--toolbar.tox-collection--toolbar-lg';
  const itemSelector = `${gridSelector} [role="menuitemradio"]`;
  // A 48px icon, like the advlist list style previews, without a viewBox so it is drawn at its real size
  const icon = (fill: string) => `<svg width="48" height="48"><rect width="48" height="48" fill="${fill}"></rect></svg>`;

  const hook = TinyHooks.bddSetup<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    toolbar: false,
    menubar: 'custom',
    menu: {
      custom: { title: 'Custom', items: 'grid gridzerocolumns gridnegativecolumns gridmixeditems' }
    },
    setup: (editor: Editor) => {
      Arr.each(letters, (letter) => editor.ui.registry.addIcon(`grid-${letter}`, icon('#' + letter.repeat(3))));
      editor.ui.registry.addNestedMenuItem('grid', {
        text: 'Grid',
        getSubmenuItems: () => [{
          type: 'fancymenuitem',
          fancytype: 'choicegrid',
          initData: {
            columns: 3,
            items: Arr.map(letters, (letter) => ({
              type: 'choiceitem',
              value: letter,
              icon: `grid-${letter}`,
              text: `Item ${letter.toUpperCase()}`
            }))
          },
          select: (value) => value === 'b',
          onAction: (data) => store.add(data.value)
        }]
      });

      const addGrid = (name: string, text: string, columns: number, items: Menu.ChoiceMenuItemSpec[]) =>
        editor.ui.registry.addNestedMenuItem(name, {
          text,
          getSubmenuItems: () => [{
            type: 'fancymenuitem',
            fancytype: 'choicegrid',
            initData: { columns, items },
            onAction: (data) => store.add(data.value)
          }]
        });
      const choiceItems = (values: string[]): Menu.ChoiceMenuItemSpec[] =>
        Arr.map(values, (value) => ({ type: 'choiceitem', value, icon: `grid-${value}`, text: `Item ${value.toUpperCase()}` }));

      addGrid('gridzerocolumns', 'Grid with zero columns', 0, choiceItems([ 'a', 'b' ]));
      addGrid('gridnegativecolumns', 'Grid with negative columns', -1, choiceItems([ 'a', 'b' ]));
      // Items of other types are not supported by the type, but the schema does not reject them
      addGrid('gridmixeditems', 'Grid with mixed items', 3, [
        ...choiceItems([ 'a' ]),
        { type: 'imageitem', url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', label: 'Image' } as unknown as Menu.ChoiceMenuItemSpec,
        { type: 'togglemenuitem', text: 'Toggle' } as unknown as Menu.ChoiceMenuItemSpec,
        ...choiceItems([ 'c' ])
      ]);
    }
  }, []);

  const pOpenGrid = async (editor: Editor, label: string = 'Grid'): Promise<void> => {
    TinyUiActions.clickOnMenu(editor, 'button:contains("Custom")');
    await TinyUiActions.pWaitForUi(editor, `[role="menuitem"][aria-label="${label}"]`);
    TinyUiActions.clickOnUi(editor, `[role="menuitem"][aria-label="${label}"]`);
    await TinyUiActions.pWaitForUi(editor, itemSelector);
  };

  const getItemsPerRow = (): number[] => {
    const grid = UiFinder.findIn<HTMLElement>(SugarBody.body(), gridSelector).getOrDie();
    return Arr.map(UiFinder.findAllIn<HTMLElement>(grid, '.tox-collection__group'), (row) => UiFinder.findAllIn(row, '[role="menuitemradio"]').length);
  };

  const getItems = (): SugarElement<HTMLElement>[] =>
    UiFinder.findAllIn<HTMLElement>(SugarBody.body(), itemSelector);

  afterEach(async () => {
    TinyUiActions.keyup(hook.editor(), Keys.escape());
    TinyUiActions.keyup(hook.editor(), Keys.escape());
    await UiFinder.pWaitForNotExists('Menus should be closed', SugarBody.body(), '.tox-menu');
    store.clear();
  });

  it('TINYMCE-15329: renders the items as a grid with the configured number of columns', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor);
    assert.deepEqual(getItemsPerRow(), [ 3, 2 ], 'Items per row');
    assert.deepEqual(Arr.map(getItems(), (item) => Attribute.get(item, 'aria-label')), [ 'Item A', 'Item B', 'Item C', 'Item D', 'Item E' ]);

    // The rows are laid out horizontally, one under the other
    const rects = Arr.map(getItems(), (item) => item.dom.getBoundingClientRect());
    assert.equal(rects[1].top, rects[0].top, 'Items of the first row should be on the same line');
    assert.equal(rects[2].top, rects[0].top, 'Items of the first row should be on the same line');
    assert.isAbove(rects[1].left, rects[0].left, 'Items of a row should go from left to right');
    assert.isAbove(rects[2].left, rects[1].left, 'Items of a row should go from left to right');
    assert.isAbove(rects[3].top, rects[0].top, 'The second row should be under the first one');
    assert.equal(rects[3].left, rects[0].left, 'The rows should be aligned');
    assert.equal(rects[4].top, rects[3].top, 'Items of the second row should be on the same line');

    // The submenu is large enough to show the whole grid, as it hides its overflow
    const submenuRect = UiFinder.findIn<HTMLElement>(SugarBody.body(), '.tox-selected-menu.tox-collection--list').getOrDie().dom.getBoundingClientRect();
    assert.isAtMost(submenuRect.left, rects[0].left, 'The grid should not be cut on the left');
    assert.isAtMost(submenuRect.top, rects[0].top, 'The grid should not be cut on the top');
    assert.isAtLeast(submenuRect.right, rects[2].right, 'The grid should not be cut on the right');
    assert.isAtLeast(submenuRect.bottom, rects[4].bottom, 'The grid should not be cut on the bottom');
  });

  it('TINYMCE-15329: renders the icons at their real size', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor);
    Arr.each(getItems(), (item) => {
      const svgRect = UiFinder.findIn<SVGElement>(item, '.tox-collection__item-icon svg').getOrDie().dom.getBoundingClientRect();
      assert.equal(svgRect.width, 48, 'Icon width');
      assert.equal(svgRect.height, 48, 'Icon height');
      const itemRect = item.dom.getBoundingClientRect();
      assert.isAtLeast(itemRect.width, 48, 'The item should not crop the icon');
      assert.isAtLeast(itemRect.height, 48, 'The item should not crop the icon');
    });
  });

  it('TINYMCE-15329: marks the items for which `select` returns true', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor);
    assert.deepEqual(
      Arr.map(getItems(), (item) => Attribute.get(item, 'aria-checked')),
      [ 'false', 'true', 'false', 'false', 'false' ]
    );
  });

  it('TINYMCE-15329: clicking an item calls `onAction` with its value and closes the menus', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor);
    TinyUiActions.clickOnUi(editor, `${itemSelector}[aria-label="Item D"]`);
    await UiFinder.pWaitForNotExists('Menus should close after clicking an item', SugarBody.body(), '.tox-menu');
    store.assertEq('onAction should be called with the item value', [ 'd' ]);
  });

  it('TINYMCE-15329: the grid is focused when the submenu is opened with the keyboard and is navigable with the arrow keys', async () => {
    const editor = hook.editor();
    const doc = SugarDocument.getDocument();
    TinyUiActions.clickOnMenu(editor, 'button:contains("Custom")');
    await FocusTools.pTryOnSelector('The nested menu item should be focused', doc, '[role="menuitem"][aria-label="Grid"]');
    TinyUiActions.keystroke(editor, Keys.right());
    await FocusTools.pTryOnSelector('The first grid item should be focused', doc, `${itemSelector}[aria-label="Item A"]`);
    TinyUiActions.keystroke(editor, Keys.right());
    await FocusTools.pTryOnSelector('Right should move to the next item of the row', doc, `${itemSelector}[aria-label="Item B"]`);
    TinyUiActions.keystroke(editor, Keys.down());
    await FocusTools.pTryOnSelector('Down should move to the next row', doc, `${itemSelector}[aria-label="Item E"]`);
    TinyUiActions.keystroke(editor, Keys.enter());
    await UiFinder.pWaitForNotExists('Menus should close after choosing an item', SugarBody.body(), '.tox-menu');
    store.assertEq('onAction should be called with the item value', [ 'e' ]);
  });

  it('TINYMCE-15329: a zero number of columns falls back to one column', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor, 'Grid with zero columns');
    assert.deepEqual(getItemsPerRow(), [ 1, 1 ], 'Items per row');
  });

  it('TINYMCE-15329: a negative number of columns falls back to one column', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor, 'Grid with negative columns');
    assert.deepEqual(getItemsPerRow(), [ 1, 1 ], 'Items per row');
  });

  it('TINYMCE-15329: items that are not choice items are not rendered', async () => {
    const editor = hook.editor();
    await pOpenGrid(editor, 'Grid with mixed items');
    assert.deepEqual(Arr.map(getItems(), (item) => Attribute.get(item, 'aria-label')), [ 'Item A', 'Item C' ]);
    UiFinder.notExists(SugarBody.body(), `${gridSelector} .tox-collection__item-image`);
  });
});

import { UiFinder, Waiter } from '@ephox/agar';
import { context, describe, it } from '@ephox/bedrock-client';
import { Css, Insert, Remove, Scroll, SelectorFind, SugarBody, SugarElement, SugarLocation, TextContent, Traverse } from '@ephox/sugar';
import { TinyHooks, TinyUiActions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';

describe('browser.tinymce.themes.silver.editor.header.InlineHeaderTest', () => {
  context('horizontal ', () => {
    const wrapper = SugarElement.fromTag('div');
    const editorTarget = SugarElement.fromTag('div');
    const hook = TinyHooks.bddSetupFromElement<Editor>({
      base_url: '/project/tinymce/js/tinymce',
      toolbar: 'undo redo sidebar1 | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | align lineheight fontsize fontfamily blocks styles insertfile | styles | ' +
      'bullist numlist outdent indent | link image | print preview media | forecolor backcolor emoticons table codesample code language | ltr rtl',
      inline: true,
      width: '400px'
    }, () => {
      // Room for the tallest header above the target, which would otherwise depend on the test runner's own content
      Css.set(wrapper, 'margin-top', '200px');
      Insert.append(wrapper, editorTarget);
      Insert.append(SugarBody.body(), wrapper);

      return {
        element: editorTarget,
        teardown: () => {
          Remove.remove(wrapper);
        }
      };
    });

    const pRunToolbarWidthTest = async (remainingWidth: number, expectedWidth: string) => {
      const editor = setupEditor(remainingWidth);

      editor.setContent('<p>Content</p>');
      editor.focus();
      // Moving the target sideways is not a scroll or a node change, so tell the header the layout changed
      editor.dispatch('ResizeWindow');

      await pAssertHeaderWidth(expectedWidth, '400px');
    };

    // The header is only repositioned on scroll, resize and node change, so announce a resize and wait for it to sit on
    // the content before measuring anything
    const pSettleHeader = async (editor: Editor) => {
      editor.focus();
      editor.dispatch('ResizeWindow');
      await Waiter.pTryUntil('The toolbar should sit on top of the content', () => {
        const toolbar = SelectorFind.descendant<HTMLElement>(SugarBody.body(), '.tox-editor-header').getOrDie();
        const toolbarBottom = toolbar.dom.getBoundingClientRect().bottom;
        const targetTop = editorTarget.dom.getBoundingClientRect().top;
        assert.approximately(toolbarBottom, targetTop, 5, `Toolbar bottom ${toolbarBottom} should be at the content top ${targetTop}`);
      });
    };

    const setupEditor = (remainingWidth: number) => {
      const editor = hook.editor();
      const totalWidth = editor.getDoc().documentElement.clientWidth;
      Css.set(wrapper, 'width', 2 * totalWidth + 'px');
      Css.set(editorTarget, 'margin-left', totalWidth - remainingWidth + 'px');

      return editor;
    };

    const pAssertHeaderWidth = (expectedWidth: string, expectedMaxWidth: string) =>
      Waiter.pTryUntil('Could not verify width', () => {
        const header = SelectorFind.descendant(SugarBody.body(), '.tox-editor-header').getOrDie();
        const headerWrapper = SelectorFind.descendant(SugarBody.body(), '.tox-tinymce--toolbar-sticky-off').getOrDie();
        const width = Css.getRaw(headerWrapper, 'width');
        const maxWidth = Css.getRaw(header, 'max-width');
        if (maxWidth.getOrDie() !== expectedMaxWidth) {
          throw new Error(`maxWidth is ${maxWidth.isSome()}, ${maxWidth.getOrNull()} and expectedMaxWidth is ${expectedMaxWidth}`);
        }
        if (width.getOrDie() !== expectedWidth) {
          throw new Error(`Width is ${width.isSome()}, ${width.getOrNull()} and expectedWidth is ${expectedWidth}`);
        }
      });

    it('TINY-9646: The width should remain on the editor', async () => {
      // The toolbar is written at its natural width, which depends on the font, so take it from the editor before moving it
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      await pSettleHeader(editor);
      const headerWrapper = SelectorFind.descendant(SugarBody.body(), '.tox-tinymce--toolbar-sticky-off').getOrDie();
      const naturalWidth = Css.getRaw(headerWrapper, 'width').getOrDie('The toolbar should have its width set');
      await pRunToolbarWidthTest(500, naturalWidth);
    });

    it('TINY-8977: If the editor does not fit within the view', () =>
      pRunToolbarWidthTest(200, '200px')
    );

    it('TINY-8977: If the visible editor is smaller than the minimum', () =>
      pRunToolbarWidthTest(50, '150px')
    );

    it('TINY-8977: If the editor is not visible at all', () =>
      pRunToolbarWidthTest(-50, '150px')
    );

    it('TINY-10580: when the inline editor is on the edge the bottom of the toolbar should be close to the top of the content', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      const totalWidth = editor.getDoc().documentElement.clientWidth;
      Css.set(editorTarget, 'margin-left', totalWidth - 250 + 'px');
      await pSettleHeader(editor);
    });
  });

  const makeHook = (setup: () => TinyHooks.SetupElement) => TinyHooks.bddSetupFromElement<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    menubar: false,
    toolbar: 'undo redo | styles | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | outdent indent outdent indent | bold bold',
    inline: true,
  }, setup);

  const pAssertToolbarGroupsAtleast = async (expectedGroups: number) => {
    const toolbar = await UiFinder.pWaitFor('the toolbar should be visible', SugarBody.body(), '.tox-toolbar__primary');
    const toolbarGroups = Traverse.children(toolbar);
    assert.isAtLeast(toolbarGroups.length, expectedGroups, `Toolbar should have more than ${expectedGroups} groups`);
  };

  const pAssertOverflowToolbarGroupsAtAleast = async (expectedGroups: number) => {
    const toolbar = await UiFinder.pWaitFor('the toolbar should be visible', SugarBody.body(), '.tox-toolbar__overflow');
    const toolbarGroups = Traverse.children(toolbar);
    assert.isAtLeast(toolbarGroups.length, expectedGroups, `Toolbar should have more than ${expectedGroups} groups`);
  };

  // The editor blurs on a timer after focusout. Waiting for the toolbar to hide makes the next focus show it again, laid out for
  // the scroll position at that time, instead of relying on the scroll handler to lay out a toolbar that stayed open
  const pBlur = async (element: SugarElement<HTMLElement>) => {
    element.dom.blur();
    await UiFinder.pWaitForHidden('Wait for toolbar to be hidden', SugarBody.body(), '.tox-toolbar__primary');
  };

  const pBlurAndScrollX = async (element: SugarElement<HTMLElement>, scrollToX: number) => {
    await pBlur(element);
    Scroll.to(scrollToX, 0);
  };

  const pAssertOverflowButtonExist = async () => {
    const toolbar = await UiFinder.pWaitFor<HTMLElement>('the toolbar should be visible', SugarBody.body(), '.tox-toolbar__primary');
    await Waiter.pTryUntil('Wait for toolbar to be rendered and contains at least 1 group', () => {
      if (UiFinder.findIn(toolbar, '[data-mce-name="overflow-button"]').isError()) {
        const header = SelectorFind.descendant<HTMLElement>(SugarBody.body(), '.tox-editor-header').map((h) => h.dom.getBoundingClientRect());
        throw new Error('Expected the overflow button in the toolbar. ' +
          `Toolbar groups: ${Traverse.children(toolbar).length}, toolbar width: ${toolbar.dom.getBoundingClientRect().width}, ` +
          `header: ${header.map((r) => `${r.left},${r.top} ${r.width}x${r.height}`).getOr('none')}, ` +
          `window: ${window.innerWidth}x${window.innerHeight} scrolled ${window.scrollX},${window.scrollY}, document has focus: ${document.hasFocus()}`);
      }
    });
  };

  const clickOnOverflowButton = (editor: Editor) => {
    TinyUiActions.clickOnToolbar(editor, '[data-mce-name="overflow-button"]');
  };

  context('editor in horizontal scrollable table, showing more button', () => {
    const wrapper = SugarElement.fromTag('div');
    const editorTarget = SugarElement.fromTag('div');
    const table = SugarElement.fromTag('table');
    const row = SugarElement.fromTag('tr');
    const td = SugarElement.fromTag('td');
    const td2 = SugarElement.fromTag('td');

    const hook = makeHook(() => {
      Insert.append(SugarBody.body(), wrapper);
      Insert.append(wrapper, table);
      Insert.append(table, row);
      Insert.append(row, td);
      Insert.append(row, td2);
      Insert.append(td2, editorTarget);

      Css.set(td, 'width', '90vw');
      Css.set(td2, 'width', '30vw');
      Css.setAll(table, {
        'table-layout': 'fixed',
        'width': '120vw',
        'margin-top': '50px'
      });

      TextContent.set(td, 'Some text');

      return {
        element: editorTarget,
        teardown: () => {
          Remove.remove(wrapper);
        }
      };
    });

    it('TINY-10684: Toolbar should only show more button, then expanded when scrolled, but not all items are rendered due to width constraint (scrolling left)', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(2);
    });

    it('TINY-10684: Toolbar should only show more button, then expanded when scrolled, but not all items are rendered due to width constraint (scrolling right)', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(2);
      await pBlurAndScrollX(editorTarget, 0);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
    });
  });

  context('editor in horizontal scrollable table, sufficient width to render all toolbar items', () => {
    const wrapper = SugarElement.fromTag('div');
    const editorTarget = SugarElement.fromTag('div');
    const table = SugarElement.fromTag('table');
    const row = SugarElement.fromTag('tr');
    const td = SugarElement.fromTag('td');
    const cellWithEditor = SugarElement.fromTag('td');
    const td3 = SugarElement.fromTag('td');

    const hook = makeHook(() => {
      Insert.append(SugarBody.body(), wrapper);
      Insert.append(wrapper, table);
      Insert.append(table, row);
      Insert.append(row, td);
      Insert.append(row, cellWithEditor);
      Insert.append(cellWithEditor, editorTarget);
      Insert.append(row, td3);

      Css.set(td, 'width', '90vw');
      Css.set(cellWithEditor, 'width', '30vw');
      Css.set(td3, 'width', '60vw');
      Css.setAll(table, {
        'table-layout': 'fixed',
        'width': '180vw',
        'margin-top': '50px'
      });

      TextContent.set(td, 'Some text');

      return {
        element: editorTarget,
        teardown: () => {
          Remove.remove(wrapper);
        }
      };
    });

    it('TINY-10684: Toolbar should expand the width of viewport when there\'s sufficient space, all items should be rendered, showing only show more button when width is constrained', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertToolbarGroupsAtleast(5);
      await pBlurAndScrollX(editorTarget, 0);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
    });

    it('TINY-10684: Toolbar should only show show more button, then expanded the width of viewport when there\'s sufficient space, all items should be rendered', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertToolbarGroupsAtleast(5);
    });
  });

  context('editor in horizontal scrollable table, editor in different location', () => {
    const wrapper = SugarElement.fromTag('div');
    const editorTarget = SugarElement.fromTag('div');
    const table = SugarElement.fromTag('table');
    const row = SugarElement.fromTag('tr');
    const td = SugarElement.fromTag('td');
    const cellWithEditor = SugarElement.fromTag('td');
    const td3 = SugarElement.fromTag('td');

    const hook = makeHook(() => {
      Insert.append(SugarBody.body(), wrapper);
      Insert.append(wrapper, table);
      Insert.append(table, row);
      Insert.append(row, td);
      Insert.append(row, cellWithEditor);
      Insert.append(cellWithEditor, editorTarget);
      Insert.append(row, td3);

      Css.set(td, 'width', '120vw');
      Css.set(cellWithEditor, 'width', '30vw');
      Css.set(td3, 'width', '30vw');
      Css.setAll(table, {
        'table-layout': 'fixed',
        'width': '180vw',
        'margin-top': '50px'
      });

      TextContent.set(td, 'Some text');

      return {
        element: editorTarget,
        teardown: () => {
          Remove.remove(wrapper);
        }
      };
    });

    it('TINY-10684: Toolbar should expand the width of viewport when there\'s sufficient space, all items should be rendered (scrolling right)', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      editorTarget.dom.scrollIntoView({ inline: 'end' });
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertToolbarGroupsAtleast(5);
    });

    it('TINY-10684: Toolbar should expand the width of viewport when there\'s sufficient space, all items should be rendered (scrolling left)', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertToolbarGroupsAtleast(5);
      await pBlur(editorTarget);
      editorTarget.dom.scrollIntoView({ inline: 'end' });
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
    });
  });

  context('editor in horizontal scrollable table, editor is off screen', () => {
    const wrapper = SugarElement.fromTag('div');
    const editorTarget = SugarElement.fromTag('div');
    const table = SugarElement.fromTag('table');
    const row = SugarElement.fromTag('tr');
    const td = SugarElement.fromTag('td');
    const cellWithEditor = SugarElement.fromTag('td');

    const hook = makeHook(() => {
      Insert.append(SugarBody.body(), wrapper);
      Insert.append(wrapper, table);
      Insert.append(row, td);
      Insert.append(row, cellWithEditor);
      Insert.append(cellWithEditor, editorTarget);
      Insert.append(table, row);

      Css.set(td, 'width', '150vw');
      Css.set(cellWithEditor, 'width', '30vw');
      Css.setAll(table, {
        'table-layout': 'fixed',
        'width': '180vw',
        'margin-top': '50px'
      });

      TextContent.set(td, 'Some text');

      return {
        element: editorTarget,
        teardown: () => {
          Remove.remove(wrapper);
        }
      };
    });

    it('TINY-10684: Toolbar should only show more button, then expanded when scrolled, but not all items are rendered due to width constraint (scrolling left)', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(2);
      await pBlurAndScrollX(editorTarget, 800);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
    });

    it('TINY-10684: Toolbar should only show more button, then expanded when scrolled, but not all items are rendered due to width constraint (scrolling right)', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pBlurAndScrollX(editorTarget, 800);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(1);
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertOverflowButtonExist();
      await pAssertToolbarGroupsAtleast(2);
    });

    it('TINY-10684: When overflow toolbar drawer is shown, and when document is scrolled, the scrolling state should be maintained', async () => {
      const editor = hook.editor();
      editor.setContent('<p>Content</p>');
      Scroll.to(0, 0);
      editor.focus();
      await pBlurAndScrollX(editorTarget, document.documentElement.scrollWidth);
      editor.focus();
      await pAssertOverflowButtonExist();
      clickOnOverflowButton(editor);
      editor.focus();
      await pAssertOverflowToolbarGroupsAtAleast(2);

      Scroll.to(SugarLocation.absolute(editorTarget).left + 200 - window.innerWidth, 0);
      await Waiter.pWaitBetweenUserActions();
      assert.notEqual(Scroll.get().left, 0, 'Scroll should be reset to 0');

      Scroll.to(document.documentElement.scrollWidth, 0);
      await Waiter.pWaitBetweenUserActions();
      assert.notEqual(Scroll.get().left, 0, 'Scroll should be reset to 0');
    });
  });
});

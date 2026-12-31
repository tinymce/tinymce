import { RealKeys, UiFinder, Waiter } from '@ephox/agar';
import { context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { Insert, Remove, SugarBody, SugarElement } from '@ephox/sugar';
import { TinyAssertions, TinyDom, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import AutoresizePlugin from 'tinymce/plugins/autoresize/Plugin';

import * as PageScroll from '../../module/PageScroll';
import * as StickyUtils from '../../module/StickyHeaderUtils';

describe('webdriver.tinymce.themes.silver.editor.StickyHeaderNavigationTest', () => {
  const lineHeight = 24;
  const settings = {
    plugins: 'autoresize',
    toolbar_sticky: true,
    toolbar: 'bold italic',
    menubar: false,
    content_style: `body, p { margin: 0; line-height: ${lineHeight}px; }`,
    base_url: '/project/tinymce/js/tinymce'
  };

  const getHeader = (editor: Editor) => UiFinder.findIn(TinyDom.container(editor), '.tox-editor-header').getOrDie().dom;

  const getCaretClearance = (editor: Editor, header: Element) => {
    const iframe = UiFinder.findIn(TinyDom.container(editor), 'iframe').getOrDie().dom;
    const caretTop = iframe.getBoundingClientRect().top + editor.selection.getRng().getBoundingClientRect().top;
    return caretTop - header.getBoundingClientRect().bottom;
  };

  const setupLines = (editor: Editor) => {
    editor.setContent('<p>Hello World</p>' + '<p>Next line</p>'.repeat(60));
    TinySelections.setCursor(editor, [ 1, 0 ], 1);
  };

  const pMoveToFirstLine = async (editor: Editor, header: Element, key: 'ArrowUp' | 'ArrowLeft') => {
    await RealKeys.pSendKeysOn('iframe => body', [ RealKeys.combo({}, key) ]);
    await Waiter.pTryUntil('The first line is visible below the toolbar', () => {
      assert.isTrue(editor.selection.isCollapsed());
      assert.equal(editor.selection.getStart().textContent, 'Hello World');
      assert.isAtLeast(getCaretClearance(editor, header), 0);
    });
  };

  Arr.each([ 0, 40 ], (offset) => {
    context('Sticky toolbar offset: ' + offset, () => {
      const hook = TinyHooks.bddSetup<Editor>({
        ...settings,
        toolbar_sticky_offset: offset
      }, [ AutoresizePlugin ], true);

      PageScroll.bddSetup(hook.editor, 500);

      const pDockHeader = async (editor: Editor, overlap: number) => {
        const header = getHeader(editor);
        StickyUtils.scrollRelativeEditor(overlap - offset, true);
        await Waiter.pTryUntil('The toolbar is docked at the configured offset', () => {
          assert.equal(window.getComputedStyle(header).position, 'fixed');
          assert.approximately(header.getBoundingClientRect().top, offset, 1);
        });
        return header;
      };

      it('GH-11246: ArrowUp reveals the first line behind the sticky toolbar', async () => {
        const editor = hook.editor();
        setupLines(editor);
        const header = await pDockHeader(editor, lineHeight);
        assert.isAtLeast(getCaretClearance(editor, header), 0);
        assert.isBelow(getCaretClearance(editor, header), lineHeight);
        await pMoveToFirstLine(editor, header, 'ArrowUp');
      });

      it('GH-11246: Collapsing a selection reveals the caret at its start', async () => {
        const editor = hook.editor();
        setupLines(editor);
        TinySelections.setSelection(editor, [ 0, 0 ], 1, [ 1, 0 ], 1);
        const header = await pDockHeader(editor, lineHeight);
        assert.isBelow(getCaretClearance(editor, header), 0);
        await pMoveToFirstLine(editor, header, 'ArrowLeft');
        assert.equal(editor.selection.getRng().startOffset, 1);
      });

      Arr.each([
        {
          action: 'ArrowLeft within a line',
          key: 'ArrowLeft',
          select: (editor: Editor) => TinySelections.setCursor(editor, [ 0, 0 ], 11)
        },
        {
          action: 'ArrowUp from the next paragraph',
          key: 'ArrowUp',
          select: (editor: Editor) => TinySelections.setCursor(editor, [ 1, 0 ], 0)
        },
        {
          action: 'Collapsing a selection',
          key: 'ArrowLeft',
          select: (editor: Editor) => TinySelections.setSelection(editor, [ 0, 0 ], 10, [ 1, 0 ], 0)
        }
      ], ({ action, key, select }) => {
        it(`GH-11246: ${action} at a visible soft wrap leaves the page in place`, async () => {
          const editor = hook.editor();
          const style = 'width: 10.5ch; font-family: monospace; word-break: break-all';
          editor.setContent(`<p style="${style}">0123456789abcdefghij</p>` + '<p>Next line</p>'.repeat(60));
          select(editor);
          const header = await pDockHeader(editor, lineHeight);
          assert.isAtLeast(getCaretClearance(editor, header), 0);
          assert.isBelow(getCaretClearance(editor, header), 2 * lineHeight);

          const before = window.scrollY;
          await RealKeys.pSendKeysOn('iframe => body', [ RealKeys.combo({}, key) ]);
          await Waiter.pWaitBetweenUserActions();
          TinyAssertions.assertCursor(editor, [ 0, 0 ], 10);
          assert.equal(window.scrollY, before);
        });
      });
    });
  });

  context('Editor at the top of the page', () => {
    const hook = TinyHooks.bddSetupFromElement<Editor>({
      ...settings,
      toolbar_sticky_offset: 40
    }, () => {
      const wrapper = SugarElement.fromHtml<HTMLElement>('<div style="position: absolute; top: 0; left: 0; width: 100%;"></div>');
      const element = SugarElement.fromTag('textarea');
      Insert.append(wrapper, element);
      Insert.append(SugarBody.body(), wrapper);
      return { element, teardown: () => Remove.remove(wrapper) };
    }, [ AutoresizePlugin ], true);

    it('GH-11246: The first line is reachable when the page cannot scroll any higher', async () => {
      const editor = hook.editor();
      setupLines(editor);
      const header = getHeader(editor);
      window.scrollTo(0, 0);
      await Waiter.pTryUntil('The toolbar is docked at the page top', () => {
        assert.approximately(header.getBoundingClientRect().top, 40, 1);
        assert.equal(window.scrollY, 0);
      });
      await pMoveToFirstLine(editor, header, 'ArrowUp');
    });
  });
});

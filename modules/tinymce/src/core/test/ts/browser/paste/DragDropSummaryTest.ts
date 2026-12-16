import { Waiter } from '@ephox/agar';
import { describe, it } from '@ephox/bedrock-client';
import { PlatformDetection } from '@ephox/sand';
import { TinyAssertions, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';

import * as DragDropUtils from '../../module/test/DragDropUtils';
import * as InputEventUtils from '../../module/test/InputEventUtils';

describe('browser.tinymce.core.paste.DragDropSummaryTest', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    indent: false
  }, [], true);

  it('TINY-9960: Dropping a H1 internally into a summary element should unwrap it', async () => {
    const editor = hook.editor();

    editor.setContent('<details><summary>cd</summary><div>body</div></details><h1>a</h1><p>b</p>');
    TinySelections.setSelection(editor, [ 1, 0 ], 0, [ 2, 0 ], 1);
    DragDropUtils.dragDropHtmlInternallyToPath(editor, '<h1>a</h1><p>b</p>', [ 0, 0 ]);

    await Waiter.pTryUntil('Waited for content to be inserted', () => {
      TinyAssertions.assertContent(editor, '<details><summary>abcd</summary><div>body</div></details><p>&nbsp;</p>');
    });
  });

  it('TINY-9960: Dropping a H1 externally into a summary element should unwrap it', async () => {
    const editor = hook.editor();

    editor.setContent('<details><summary>bc</summary><div>body</div></details><p>d</p>');
    TinySelections.setSelection(editor, [ 1, 0 ], 0, [ 1, 0 ], 1);
    DragDropUtils.dragDropHtmlExternallyToPath(editor, '<h1>a</h1>', [ 0, 0 ]);

    await Waiter.pTryUntil('Waited for content to be inserted', () => {
      TinyAssertions.assertContent(editor, '<details><summary>abc</summary><div>body</div></details><p>d</p>');
    });
  });

  it('TINY-9960: Delete by drag should add back missing summary element', () => {
    const editor = hook.editor();

    editor.setContent('<details><div>body</div></details>', { format: 'raw' });
    TinyAssertions.assertContentPresence(editor, { 'summary': 0, 'summary > br': 0 });
    editor.dispatch('input', InputEventUtils.makeInputEvent('input', { inputType: 'deleteByDrag' }));
    TinyAssertions.assertContentPresence(editor, { 'summary': 1, 'summary > br': 1 });
    TinyAssertions.assertContent(editor, '<details><summary>&nbsp;</summary><div>body</div></details>');
  });

  it('TINY-9960: Delete by drag should add back missing summary element and trim leading BR', () => {
    const editor = hook.editor();

    editor.setContent('<details><br><div>body</div></details>', { format: 'raw' });
    TinyAssertions.assertContentPresence(editor, { 'summary': 0, 'details > br': 1, 'summary > br': 0 });
    editor.dispatch('input', InputEventUtils.makeInputEvent('input', { inputType: 'deleteByDrag' }));
    TinyAssertions.assertContentPresence(editor, { 'summary': 1, 'details > br': 0, 'summary > br': 1 });
    TinyAssertions.assertContent(editor, '<details><summary>&nbsp;</summary><div>body</div></details>');
  });

  it('INT-3373: The editor should not scroll away when gaining dragover focus.', async () => {
    const editor = hook.editor();

    editor.setContent('<p>Text</p>'.repeat(1000));
    const div = document.createElement('div');
    div.setAttribute('contentEditable', 'true');
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    editor.getContainer().parentElement!.append(div);

    const scrollAmount = 5000;
    editor.getWin().scrollTo(0, scrollAmount);
    await Waiter.pTryUntil('Scroll to point', () => assert.equal(editor.getWin().scrollY, scrollAmount));

    assert.equal(scrollAmount, editor.getWin().scrollY);
    div.focus();
    editor.dispatch('dragover');
    // Safari aligns the caret line into view when the editor gains focus, which is not scrolling away
    if (PlatformDetection.detect().browser.isSafari()) {
      assert.closeTo(editor.getWin().scrollY, scrollAmount, 25, 'The editor should stay at the scroll position');
    } else {
      assert.equal(scrollAmount, editor.getWin().scrollY);
    }

    div.remove();
  });
});


import { RealKeys } from '@ephox/agar';
import { Assert, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { PlatformDetection } from '@ephox/sand';
import { TinyAssertions, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';

type DeleteKey = 'Backspace' | 'Delete';
type Modifiers = { altKey: true } | { ctrlKey: true } | { metaKey: true };

describe('webdriver.tinymce.core.undo.UndoModifiedDeleteTest', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    indent: false
  }, [], true);
  const isMacOS = PlatformDetection.detect().os.isMacOS();

  const reset = (editor: Editor, html: string, path: number[], offset: number) => {
    editor.resetContent(html);
    editor.focus();
    TinySelections.setCursor(editor, path, offset);
  };

  const typeText = (text: string) =>
    RealKeys.pSendKeysOn('iframe => body', [ RealKeys.text(text) ]);

  const pressDelete = (modifiers: Modifiers, key: DeleteKey) =>
    RealKeys.pSendKeysOn('iframe => body', [ RealKeys.combo(modifiers, key) ]);

  const assertHasUndoLevel = (editor: Editor) =>
    Assert.eq('Should have an undo level before the press', true, editor.undoManager.data.length > 0);

  // Alt deletes a word on macOS. Elsewhere it may do nothing, which the undo checks allow for.
  const assertAltDeleted = (before: string, after: string) => {
    if (isMacOS) {
      Assert.eq('Alt delete should change the content on macOS', false, before === after);
    }
  };

  // Each change of content is one undo step, so a press that changes nothing must not add one.
  // Safari doesn't send the Backspace keyup for these combos, so check what undo restores rather
  // than the number of levels.
  const assertUndoSteps = (editor: Editor, states: string[]) => {
    const steps = Arr.foldl(states, (acc: string[], html) => Arr.last(acc).exists((last) => last === html) ? acc : acc.concat([ html ]), []);
    const newestFirst = Arr.reverse(steps);
    TinyAssertions.assertContent(editor, newestFirst[0]);
    Arr.each(newestFirst.slice(1), (html) => {
      editor.undoManager.undo();
      TinyAssertions.assertContent(editor, html);
    });
    Assert.eq('Should have no more undo steps', false, editor.undoManager.hasUndo());
  };

  const testTypeThenDelete = async (modifiers: Modifiers, key: DeleteKey, cursorAfterTyping?: number) => {
    const editor = hook.editor();
    reset(editor, '', [ 0 ], 0);
    await typeText('abc def');
    if (cursorAfterTyping !== undefined) {
      // Moving the caret with the API fires no key events, so the typing state carries on into the delete
      TinySelections.setCursor(editor, [ 0, 0 ], cursorAfterTyping);
    }
    const typed = editor.getContent();
    assertHasUndoLevel(editor);
    await pressDelete(modifiers, key);
    const deleted = editor.getContent();
    if ('altKey' in modifiers) {
      assertAltDeleted(typed, deleted);
    }
    assertUndoSteps(editor, [ '', typed, deleted ]);
  };

  const testAltBackspaceTwice = async () => {
    const editor = hook.editor();
    reset(editor, '', [ 0 ], 0);
    await typeText('abc def ghi');
    const typed = editor.getContent();
    assertHasUndoLevel(editor);
    await pressDelete({ altKey: true }, 'Backspace');
    const afterFirst = editor.getContent();
    await pressDelete({ altKey: true }, 'Backspace');
    const afterSecond = editor.getContent();
    assertAltDeleted(typed, afterFirst);
    assertAltDeleted(afterFirst, afterSecond);
    assertUndoSteps(editor, [ '', typed, afterFirst, afterSecond ]);
  };

  const testDeleteAsFirstEdit = async (modifiers: Modifiers) => {
    const editor = hook.editor();
    reset(editor, '<p>abc def</p>', [ 0, 0 ], 7);
    assertHasUndoLevel(editor);
    await pressDelete(modifiers, 'Backspace');
    const deleted = editor.getContent();
    if ('altKey' in modifiers) {
      assertAltDeleted('<p>abc def</p>', deleted);
    }
    assertUndoSteps(editor, [ '<p>abc def</p>', deleted ]);
  };

  const testTypeAndBackspaceTwice = async () => {
    const editor = hook.editor();
    reset(editor, '', [ 0 ], 0);
    assertHasUndoLevel(editor);
    await typeText('a');
    await RealKeys.pSendKeysOn('iframe => body', [ RealKeys.backspace() ]);
    await typeText('b');
    await RealKeys.pSendKeysOn('iframe => body', [ RealKeys.backspace() ]);
    assertUndoSteps(editor, [ '', '<p>a</p>', '', '<p>b</p>', '' ]);
  };

  const testRealUndoShortcut = async () => {
    const editor = hook.editor();
    reset(editor, '', [ 0 ], 0);
    await typeText('abc def');
    const typed = editor.getContent();
    assertHasUndoLevel(editor);
    await pressDelete({ altKey: true }, 'Backspace');
    const deleted = editor.getContent();
    assertAltDeleted(typed, deleted);
    // Meta+Z on macOS, Ctrl+Z elsewhere
    const undoModifiers: Modifiers = isMacOS ? { metaKey: true } : { ctrlKey: true };
    await RealKeys.pSendKeysOn('iframe => body', [ RealKeys.combo(undoModifiers, 'z') ]);
    TinyAssertions.assertContent(editor, typed === deleted ? '' : typed);
    editor.undoManager.redo();
    TinyAssertions.assertContent(editor, deleted);
  };

  // Chrome leaves "one&nbsp; three four" and an empty format caret. Removing that caret on the next keydown
  // rewrites the whitespace to "one &nbsp;three four", which must not become an undo step of its own.
  const testAltDeleteTwice = async () => {
    const editor = hook.editor();
    reset(editor, '<p>one two three four</p>', [ 0, 0 ], 4);
    assertHasUndoLevel(editor);
    await pressDelete({ altKey: true }, 'Delete');
    const afterFirst = editor.getContent();
    await pressDelete({ altKey: true }, 'Delete');
    const afterSecond = editor.getContent();
    assertAltDeleted('<p>one two three four</p>', afterFirst);
    assertAltDeleted(afterFirst, afterSecond);
    assertUndoSteps(editor, [ '<p>one two three four</p>', afterFirst, afterSecond ]);
  };

  // The arrow key removes the format caret too, so it only changes the whitespace and adds no undo step
  const testAltDeleteThenArrow = async () => {
    const editor = hook.editor();
    reset(editor, '<p>one two three four</p>', [ 0, 0 ], 4);
    assertHasUndoLevel(editor);
    await pressDelete({ altKey: true }, 'Delete');
    assertAltDeleted('<p>one two three four</p>', editor.getContent());
    await RealKeys.pSendKeysOn('iframe => body', [ RealKeys.combo({}, 'ArrowLeft') ]);
    editor.undoManager.undo();
    TinyAssertions.assertContent(editor, '<p>one two three four</p>');
    Assert.eq('Should have no more undo steps', false, editor.undoManager.hasUndo());
  };

  it('TINYMCE-11969: typing then Alt+Backspace should be one undo step each', () =>
    testTypeThenDelete({ altKey: true }, 'Backspace'));

  it('TINYMCE-11969: typing then Alt+Delete before a word should be one undo step each', () =>
    testTypeThenDelete({ altKey: true }, 'Delete', 4));

  it('TINYMCE-11969: typing then Ctrl+Backspace should not add an extra undo step', () =>
    testTypeThenDelete({ ctrlKey: true }, 'Backspace'));

  it('TINYMCE-11969: typing then Ctrl+Delete before a word should not add an extra undo step', () =>
    testTypeThenDelete({ ctrlKey: true }, 'Delete', 4));

  it('TINYMCE-11969: each Alt+Backspace press should be its own undo step', testAltBackspaceTwice);

  it('TINYMCE-11969: Alt+Backspace as the first edit should be one undo step', () =>
    testDeleteAsFirstEdit({ altKey: true }));

  it('TINYMCE-11969: Ctrl+Backspace as the first edit should not add an extra undo step', () =>
    testDeleteAsFirstEdit({ ctrlKey: true }));

  it('TINYMCE-11969: typing and plain Backspace in turn should be one undo step each', testTypeAndBackspaceTwice);

  it('TINYMCE-11969: the real undo shortcut after Alt+Backspace should undo it and redo should reapply it', testRealUndoShortcut);

  it('TINYMCE-11969: each Alt+Delete press should be one undo step with no empty step between them', testAltDeleteTwice);
  it('TINYMCE-11969: an arrow key after Alt+Delete should not add an undo step', testAltDeleteThenArrow);
});

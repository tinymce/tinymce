import { Keys } from '@ephox/agar';
import { Assert, context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { PlatformDetection } from '@ephox/sand';
import { TinyAssertions, TinyContentActions, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';

interface Modifier {
  readonly name: string;
  readonly keyCode: number;
  readonly modifiers: Record<string, boolean>;
}

describe('browser.tinymce.core.undo.UndoTypingAndDeletingTest', () => {
  const platform = PlatformDetection.detect();
  const isFirefox = platform.browser.isFirefox();

  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce'
  }, [], true);

  // The keydown handlers run, then the browser would change the text itself. Reproduce that DOM mutation.
  const mutate = (editor: Editor, text: string, offset: number) => {
    const p = editor.getBody().firstChild as HTMLElement;
    if (text === '') {
      p.innerHTML = '<br data-mce-bogus="1">';
      TinySelections.setCursor(editor, [ 0 ], 0);
    } else {
      p.textContent = text;
      TinySelections.setCursor(editor, [ 0, 0 ], offset);
    }
  };

  const pressKey = (editor: Editor, keyCode: number, text: string, offset: number, modifiers: Record<string, boolean> = {}) => {
    TinyContentActions.keydown(editor, keyCode, modifiers);
    mutate(editor, text, offset);
    TinyContentActions.keyup(editor, keyCode, modifiers);
  };

  const typeChar = (editor: Editor, text: string, offset: number) =>
    pressKey(editor, 'A'.charCodeAt(0), text, offset);

  // Holding a key fires a keydown, then repeat keydowns, with no keyup until it's released
  const keydownRepeat = (editor: Editor, keyCode: number, modifiers: Record<string, boolean> = {}) =>
    editor.dom.dispatch(editor.getBody(), 'keydown', { keyCode, repeat: true, ...modifiers });

  const holdKey = (editor: Editor, keyCode: number, steps: Array<[ string, number ]>, modifiers: Record<string, boolean> = {}) => {
    Arr.each(steps, ([ text, offset ], i) => {
      if (i === 0) {
        TinyContentActions.keydown(editor, keyCode, modifiers);
      } else {
        keydownRepeat(editor, keyCode, modifiers);
      }
      mutate(editor, text, offset);
    });
    TinyContentActions.keyup(editor, keyCode, modifiers);
  };

  const pressModifiedDelete = (editor: Editor, mod: Modifier, keyCode: number, text: string, offset: number) => {
    TinyContentActions.keydown(editor, mod.keyCode, mod.modifiers);
    pressKey(editor, keyCode, text, offset, mod.modifiers);
    TinyContentActions.keyup(editor, mod.keyCode, {});
  };

  const assertUndoSteps = (editor: Editor, expected: string[]) => {
    Arr.each(expected, (html, i) => {
      Assert.eq(`Should have undo step ${i + 1}`, true, editor.undoManager.hasUndo());
      editor.execCommand('Undo');
      TinyAssertions.assertContent(editor, html);
    });
    Assert.eq('Should have no more undo steps', false, editor.undoManager.hasUndo());
  };

  const modifiers: Modifier[] = [
    { name: 'Ctrl', keyCode: Keys.control(), modifiers: { ctrlKey: true }},
    { name: 'Meta', keyCode: Keys.meta(isFirefox && platform.os.isMacOS()), modifiers: { metaKey: true }},
    { name: 'Alt', keyCode: Keys.alt(), modifiers: { altKey: true }},
    // AltGr is reported as Ctrl+Alt, so it's a modified delete like the others
    { name: 'Ctrl+Alt', keyCode: Keys.alt(), modifiers: { ctrlKey: true, altKey: true }}
  ];

  it('TINYMCE-11969: typing and deleting in turn should give an undo step for each switch', () => {
    const editor = hook.editor();
    editor.resetContent('');
    TinySelections.setCursor(editor, [ 0 ], 0);

    typeChar(editor, 'a', 1);
    pressKey(editor, Keys.backspace(), '', 0);
    typeChar(editor, 'b', 1);
    pressKey(editor, Keys.backspace(), '', 0);
    TinyAssertions.assertContent(editor, '');

    assertUndoSteps(editor, [ '<p>b</p>', '', '<p>a</p>', '' ]);
  });

  it('TINYMCE-11969: Delete after typing should be its own undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abc</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 1);

    typeChar(editor, 'axbc', 2);
    pressKey(editor, Keys.delete(), 'axc', 2);
    TinyAssertions.assertContent(editor, '<p>axc</p>');

    assertUndoSteps(editor, [ '<p>axbc</p>', '<p>abc</p>' ]);
  });

  it('TINYMCE-11969: typing after deleting should be its own undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abc</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 3);

    pressKey(editor, Keys.backspace(), 'ab', 2);
    typeChar(editor, 'abx', 3);
    typeChar(editor, 'abxy', 4);
    TinyAssertions.assertContent(editor, '<p>abxy</p>');

    assertUndoSteps(editor, [ '<p>ab</p>', '<p>abc</p>' ]);
  });

  it('TINYMCE-11969: holding Backspace should be a single undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 4);

    holdKey(editor, Keys.backspace(), [[ 'abc', 3 ], [ 'ab', 2 ], [ 'a', 1 ]]);
    TinyAssertions.assertContent(editor, '<p>a</p>');

    assertUndoSteps(editor, [ '<p>abcd</p>' ]);
  });

  it('TINYMCE-11969: pressing Backspace repeatedly should be a single undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 4);

    pressKey(editor, Keys.backspace(), 'abc', 3);
    pressKey(editor, Keys.backspace(), 'ab', 2);
    pressKey(editor, Keys.backspace(), 'a', 1);
    TinyAssertions.assertContent(editor, '<p>a</p>');

    assertUndoSteps(editor, [ '<p>abcd</p>' ]);
  });

  it('TINYMCE-11969: mixing Backspace and Delete should be a single undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 2);

    pressKey(editor, Keys.backspace(), 'acd', 1);
    pressKey(editor, Keys.delete(), 'ad', 1);
    pressKey(editor, Keys.backspace(), 'd', 0);
    TinyAssertions.assertContent(editor, '<p>d</p>');

    assertUndoSteps(editor, [ '<p>abcd</p>' ]);
  });

  it('TINYMCE-11969: deleting a selection should be its own undo step and undo should restore the selection', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 4);

    typeChar(editor, 'abcdx', 5);
    TinySelections.setSelection(editor, [ 0, 0 ], 1, [ 0, 0 ], 3);
    pressKey(editor, Keys.backspace(), 'adx', 1);
    pressKey(editor, Keys.backspace(), 'dx', 0);
    TinyAssertions.assertContent(editor, '<p>dx</p>');

    editor.execCommand('Undo');
    TinyAssertions.assertContent(editor, '<p>adx</p>');
    editor.execCommand('Undo');
    TinyAssertions.assertContent(editor, '<p>abcdx</p>');
    TinyAssertions.assertSelection(editor, [ 0, 0 ], 1, [ 0, 0 ], 3);
    assertUndoSteps(editor, [ '<p>abcd</p>' ]);
  });

  it('TINYMCE-11969: deleting a selection with Delete should be its own undo step and undo should restore the selection', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 4);

    typeChar(editor, 'abcdx', 5);
    TinySelections.setSelection(editor, [ 0, 0 ], 1, [ 0, 0 ], 3);
    pressKey(editor, Keys.delete(), 'adx', 1);
    pressKey(editor, Keys.delete(), 'ax', 1);
    TinyAssertions.assertContent(editor, '<p>ax</p>');

    editor.execCommand('Undo');
    TinyAssertions.assertContent(editor, '<p>adx</p>');
    editor.execCommand('Undo');
    TinyAssertions.assertContent(editor, '<p>abcdx</p>');
    TinyAssertions.assertSelection(editor, [ 0, 0 ], 1, [ 0, 0 ], 3);
    assertUndoSteps(editor, [ '<p>abcd</p>' ]);
  });

  it('TINYMCE-11969: holding Backspace on a selection that stays selected should not snapshot on each repeat', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setSelection(editor, [ 0, 0 ], 1, [ 0, 0 ], 3);
    let snapshots = 0;
    const countSnapshots = () => snapshots++;
    editor.on('BeforeAddUndo', countSnapshots);

    // Nothing deletes the selection (for example a blocked delete), so every repeat is still a selection delete
    TinyContentActions.keydown(editor, Keys.backspace());
    Assert.eq('The first keydown should take one undo snapshot', 1, snapshots);
    keydownRepeat(editor, Keys.backspace());
    keydownRepeat(editor, Keys.backspace());
    editor.off('BeforeAddUndo', countSnapshots);
    TinyContentActions.keyup(editor, Keys.backspace());

    Assert.eq('Repeat keydowns should not take any undo snapshots', 1, snapshots);
  });

  it('TINYMCE-11969: holding Backspace over a selection should be a single undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abcdef</p>');
    TinySelections.setSelection(editor, [ 0, 0 ], 2, [ 0, 0 ], 4);
    Assert.eq('Should have an undo level before the press', true, editor.undoManager.data.length > 0);

    // The first keydown deletes the selection, then the repeats delete one character each
    holdKey(editor, Keys.backspace(), [[ 'abef', 2 ], [ 'aef', 1 ], [ 'ef', 0 ]]);
    TinyAssertions.assertContent(editor, '<p>ef</p>');

    assertUndoSteps(editor, [ '<p>abcdef</p>' ]);
  });

  const testNonPrintingKeyInBackspaceRun = (getEditor: () => Editor, keyCode: number) => {
    const editor = getEditor();
    editor.resetContent('<p>abcd</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 4);

    pressKey(editor, Keys.backspace(), 'abc', 3);
    pressKey(editor, keyCode, 'abc', 3);
    pressKey(editor, Keys.backspace(), 'ab', 2);
    pressKey(editor, keyCode, 'ab', 2);
    pressKey(editor, Keys.backspace(), 'a', 1);
    TinyAssertions.assertContent(editor, '<p>a</p>');

    assertUndoSteps(editor, [ '<p>abcd</p>' ]);
  };

  it('TINYMCE-11969: Escape in the middle of a Backspace run should not split it', () =>
    testNonPrintingKeyInBackspaceRun(hook.editor, Keys.escape())
  );

  context('Tab without list indenting', () => {
    // With lists_indent_on_tab (the default) the core lists Tab handler wraps every Tab in a transact,
    // which ends the level on main as well. Turn it off so only the undo key handling is tested.
    const noListTabHook = TinyHooks.bddSetupLight<Editor>({
      base_url: '/project/tinymce/js/tinymce',
      lists_indent_on_tab: false
    }, [], true);

    it('TINYMCE-11969: Tab in the middle of a Backspace run should not split it', () =>
      testNonPrintingKeyInBackspaceRun(noListTabHook.editor, Keys.tab())
    );
  });

  it('TINYMCE-11969: an IME keydown should still start a typing state', () => {
    const editor = hook.editor();
    editor.resetContent('');
    TinySelections.setCursor(editor, [ 0 ], 0);

    editor.dom.dispatch(editor.getBody(), 'keydown', { keyCode: 229, key: 'Process' });
    Assert.eq('Should be typing after an IME keydown', true, editor.undoManager.typing);
    mutate(editor, 'a', 1);
    editor.dom.dispatch(editor.getBody(), 'keyup', { keyCode: 229, key: 'Process' });

    assertUndoSteps(editor, [ '' ]);
  });

  it('TINYMCE-11969: Backspace with nothing to delete should not add an undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<p>abc</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 0);

    pressKey(editor, Keys.backspace(), 'abc', 0);
    typeChar(editor, 'xabc', 1);
    TinyAssertions.assertContent(editor, '<p>xabc</p>');

    assertUndoSteps(editor, [ '<p>abc</p>' ]);
  });

  it('TINYMCE-11969: deleting a cef block with Backspace should be its own undo step', () => {
    const editor = hook.editor();
    editor.resetContent('<div contenteditable="false">a</div><p>b</p>');
    // The fake caret position after the cef block, so the core Backspace handler deletes the block
    TinySelections.setSelection(editor, [], 2, [], 2);

    TinyContentActions.keystroke(editor, Keys.backspace());
    TinyAssertions.assertContent(editor, '<p>b</p>');
    TinySelections.setCursor(editor, [ 0, 0 ], 1);
    typeChar(editor, 'bx', 2);
    TinyAssertions.assertContent(editor, '<p>bx</p>');

    assertUndoSteps(editor, [ '<p>b</p>', '<div contenteditable="false">a</div>\n<p>b</p>' ]);
  });

  Arr.each(modifiers, (mod) => {
    it(`TINYMCE-11969: ${mod.name}+Backspace should be its own undo step`, () => {
      const editor = hook.editor();
      editor.resetContent('<p>abc,def</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 7);

      typeChar(editor, 'abc,defx', 8);
      pressModifiedDelete(editor, mod, Keys.backspace(), 'abc,', 4);
      typeChar(editor, 'abc,y', 5);
      TinyAssertions.assertContent(editor, '<p>abc,y</p>');

      assertUndoSteps(editor, [ '<p>abc,</p>', '<p>abc,defx</p>', '<p>abc,def</p>' ]);
    });

    it(`TINYMCE-11969: ${mod.name}+Delete should be its own undo step`, () => {
      const editor = hook.editor();
      editor.resetContent('<p>abc def</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 4);

      typeChar(editor, 'abc xdef', 5);
      pressModifiedDelete(editor, mod, Keys.delete(), 'abc x', 5);
      typeChar(editor, 'abc xy', 6);
      TinyAssertions.assertContent(editor, '<p>abc xy</p>');

      assertUndoSteps(editor, [ '<p>abc x</p>', '<p>abc xdef</p>', '<p>abc def</p>' ]);
    });

    it(`TINYMCE-11969: each ${mod.name}+Backspace press should be its own undo step`, () => {
      const editor = hook.editor();
      editor.resetContent('<p>abc,def,ghi</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 11);

      pressModifiedDelete(editor, mod, Keys.backspace(), 'abc,def,', 8);
      pressModifiedDelete(editor, mod, Keys.backspace(), 'abc,', 4);
      TinyAssertions.assertContent(editor, '<p>abc,</p>');

      editor.execCommand('Undo');
      TinyAssertions.assertContent(editor, '<p>abc,def,</p>');
      TinyAssertions.assertCursor(editor, [ 0, 0 ], 8);
      assertUndoSteps(editor, [ '<p>abc,def,ghi</p>' ]);
    });

    it(`TINYMCE-11969: each ${mod.name}+Backspace press with ${mod.name} held and no Backspace keyup should be its own undo step`, () => {
      const editor = hook.editor();
      editor.resetContent('<p>abc,def,ghi</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 11);

      // macOS often suppresses the Backspace keyup while Meta is held, so only the modifier keyup arrives
      TinyContentActions.keydown(editor, mod.keyCode, mod.modifiers);
      TinyContentActions.keydown(editor, Keys.backspace(), mod.modifiers);
      mutate(editor, 'abc,def,', 8);
      TinyContentActions.keydown(editor, Keys.backspace(), mod.modifiers);
      mutate(editor, 'abc,', 4);
      TinyContentActions.keyup(editor, mod.keyCode, {});
      TinyAssertions.assertContent(editor, '<p>abc,</p>');

      assertUndoSteps(editor, [ '<p>abc,def,</p>', '<p>abc,def,ghi</p>' ]);
    });

    it(`TINYMCE-11969: holding ${mod.name}+Backspace should be a single undo step`, () => {
      const editor = hook.editor();
      editor.resetContent('<p>abc,def,ghi</p>');
      TinySelections.setCursor(editor, [ 0, 0 ], 11);

      TinyContentActions.keydown(editor, mod.keyCode, mod.modifiers);
      holdKey(editor, Keys.backspace(), [[ 'abc,def,', 8 ], [ 'abc,', 4 ]], mod.modifiers);
      TinyContentActions.keyup(editor, mod.keyCode, {});
      TinyAssertions.assertContent(editor, '<p>abc,</p>');

      assertUndoSteps(editor, [ '<p>abc,def,ghi</p>' ]);
    });
  });
});

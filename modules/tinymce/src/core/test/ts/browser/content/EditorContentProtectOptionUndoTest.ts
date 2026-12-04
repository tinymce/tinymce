import { describe, it } from '@ephox/bedrock-client';
import { TinyAssertions, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';

describe('browser.tinymce.core.content.EditorContentProtectOptionUndoTest', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    protect: [ /undo/g, /%\w+%/g, /<\?php.*?\?>/g, /﻿\[bom\]/g ],
    indent: false
  });

  const initialContent = '<p>Make a change, and then [undo] the change for %NAME% and <?php echo "é"; ?></p>';
  const editedContent = '<p>XMake a change, and then [undo] the change for %NAME% and <?php echo "é"; ?></p>';

  const assertProtectedContentIntact = (editor: Editor, expected: string) => {
    TinyAssertions.assertContent(editor, expected);
    assert.notInclude(editor.getBody().textContent, '-->', 'No comment markup should leak into the visible text');
  };

  const setupEditedContent = (editor: Editor) => {
    editor.setContent(initialContent);
    editor.undoManager.clear();
    editor.undoManager.add();
    TinySelections.setCursor(editor, [ 0, 0 ], 0);
    editor.insertContent('X');
  };

  it('TINYMCE-13181: Protected content should stay intact after undo', () => {
    const editor = hook.editor();
    setupEditedContent(editor);

    editor.undoManager.undo();
    assertProtectedContentIntact(editor, initialContent);
  });

  it('TINYMCE-13181: Protected content should stay intact after repeated undo and redo', () => {
    const editor = hook.editor();
    setupEditedContent(editor);

    editor.undoManager.undo();
    editor.undoManager.redo();
    assertProtectedContentIntact(editor, editedContent);

    editor.undoManager.undo();
    editor.undoManager.redo();
    editor.undoManager.undo();
    assertProtectedContentIntact(editor, initialContent);
  });

  it('TINYMCE-13181: Protected content should stay intact when raw content is set back into the editor', () => {
    const editor = hook.editor();
    editor.setContent(initialContent);

    editor.setContent(editor.getContent({ format: 'raw' }), { format: 'raw' });
    assertProtectedContentIntact(editor, initialContent);
  });

  it('TINYMCE-13181: Protected content with a leading byte order mark should be preserved', () => {
    const editor = hook.editor();
    editor.setContent('<p>A﻿[bom]B</p>');

    assert.include(editor.getContent(), '[bom]');
  });

  it('TINYMCE-13181: Malformed protected comments should be removed', () => {
    const editor = hook.editor();
    editor.setContent('<p>A<!--mce:protected-base64 not*base64-->B</p>', { format: 'raw' });

    TinyAssertions.assertContent(editor, '<p>AB</p>');
  });
});

import { Keyboard, Keys } from '@ephox/agar';
import { context, describe, it } from '@ephox/bedrock-client';
import { TinyAssertions, TinyDom, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import ListsPlugin from 'tinymce/plugins/lists/Plugin';
import NonbreakingPlugin from 'tinymce/plugins/nonbreaking/Plugin';

describe('browser.tinymce.plugins.nonbreaking.NonbreakingListTabTest', () => {
  const setupEditor = (indentOnTab: boolean) => TinyHooks.bddSetupLight<Editor>({
    plugins: 'lists nonbreaking',
    nonbreaking_force_tab: 3,
    nonbreaking_wrap: false,
    lists_indent_on_tab: indentOnTab,
    indent: false,
    base_url: '/project/tinymce/js/tinymce'
  }, [ ListsPlugin, NonbreakingPlugin ], true);

  const list = '<ul><li>a</li><li>bc</li></ul>';

  const setupListAndPressTab = (editor: Editor) => {
    editor.setContent(list);
    TinySelections.setCursor(editor, [ 0, 1, 0 ], 1);
    Keyboard.activeKeystroke(TinyDom.document(editor), Keys.tab());
  };

  context('List indentation enabled', () => {
    const hook = setupEditor(true);

    it('GH-11274: Tab indents a list item and Shift+Tab outdents it', () => {
      const editor = hook.editor();
      setupListAndPressTab(editor);
      TinyAssertions.assertContent(editor, '<ul><li>a<ul><li>bc</li></ul></li></ul>');
      Keyboard.activeKeystroke(TinyDom.document(editor), Keys.tab(), { shiftKey: true });
      TinyAssertions.assertContent(editor, list);
    });

    it('GH-11274: Tab still inserts spaces in an editable item of a non-editable list', () => {
      const editor = hook.editor();
      editor.setContent('<p>a</p><ul contenteditable="false"><li contenteditable="true">bc</li></ul>');
      TinySelections.setCursor(editor, [ 1, 0, 0 ], 1);
      Keyboard.activeKeystroke(TinyDom.document(editor), Keys.tab());
      TinyAssertions.assertContent(editor, '<p>a</p><ul contenteditable="false"><li contenteditable="true">b&nbsp;&nbsp;&nbsp;c</li></ul>');
    });

    it('GH-11274: A list around a table does not override Tab inside a cell', () => {
      const editor = hook.editor();
      editor.setContent('<ul><li>a<table><tbody><tr><td>bc</td></tr></tbody></table></li></ul>');
      TinySelections.setCursor(editor, [ 0, 0, 1, 0, 0, 0, 0 ], 1);
      Keyboard.activeKeystroke(TinyDom.document(editor), Keys.tab());
      TinyAssertions.assertContent(editor, '<ul><li>a<table><tbody><tr><td>b&nbsp;&nbsp;&nbsp;c</td></tr></tbody></table></li></ul>');
    });
  });

  context('List indentation disabled', () => {
    const hook = setupEditor(false);

    it('GH-11274: Tab inserts the configured number of nonbreaking spaces', () => {
      const editor = hook.editor();
      setupListAndPressTab(editor);
      TinyAssertions.assertContent(editor, '<ul><li>a</li><li>b&nbsp;&nbsp;&nbsp;c</li></ul>');
    });
  });
});

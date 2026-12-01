import { before, describe, it } from '@ephox/bedrock-client';
import { Num } from '@ephox/katamari';
import { McEditor, TinyAssertions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type DOMUtils from 'tinymce/core/api/dom/DOMUtils';
import type Editor from 'tinymce/core/api/Editor';
import EditorManager from 'tinymce/core/api/EditorManager';
import LocalStorage from 'tinymce/core/api/util/LocalStorage';
import Plugin from 'tinymce/plugins/autosave/Plugin';

describe('browser.tinymce.plugins.autosave.UninitialisedEditorTest', () => {
  before(() => {
    Plugin();
  });

  const basePrefix = 'autosave-uninitialised-' + Num.random().toString(36).substring(7) + '-';

  const settings = {
    plugins: 'autosave',
    indent: false,
    base_url: '/project/tinymce/js/tinymce',
    autosave_prefix: basePrefix + '{id}-'
  };

  const prefixFor = (editor: Editor) => basePrefix + editor.id + '-';

  const clearDraft = (editor: Editor) => {
    LocalStorage.removeItem(prefixFor(editor) + 'draft');
    LocalStorage.removeItem(prefixFor(editor) + 'time');
  };

  const makeDirty = (editor: Editor, content: string) => {
    editor.setContent(content);
    editor.undoManager.add();
  };

  // assert.doesNotThrow(fn, message) reads its second argument as an error matcher,
  // not as an assertion message, so a throw that does not match is silently allowed.
  const assertDoesNotThrow = (fn: () => void, message: string) => {
    try {
      fn();
    } catch (e: unknown) {
      assert.fail(`${message}, but it threw: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Reproduces the window between initPlugins() and the content body being loaded:
  // the plugin is registered and reachable, but editor.dom does not exist yet.
  const asUninitialised = <T>(editor: Editor, run: () => T): T => {
    const dom = editor.dom;
    editor.initialized = false;
    editor.dom = undefined as unknown as DOMUtils;
    try {
      return run();
    } finally {
      editor.dom = dom;
      editor.initialized = true;
    }
  };

  it('TINYMCE-15158: storeDraft is a no-op while the editor is still initialising', async () => {
    const editor = await McEditor.pFromSettings<Editor>(settings);
    try {
      makeDirty(editor, '<p>X</p>');
      clearDraft(editor);

      asUninitialised(editor, () => {
        assertDoesNotThrow(() => editor.plugins.autosave.storeDraft(), 'storeDraft should not throw before the content body exists');
      });

      assert.isFalse(editor.plugins.autosave.hasDraft(), 'Nothing should have been stored');
    } finally {
      clearDraft(editor);
      McEditor.remove(editor);
    }
  });

  it('TINYMCE-15158: restoreDraft is a no-op while the editor is still initialising', async () => {
    const editor = await McEditor.pFromSettings<Editor>(settings);
    try {
      makeDirty(editor, '<p>X</p>');
      editor.plugins.autosave.storeDraft();
      makeDirty(editor, '<p>Y</p>');

      asUninitialised(editor, () => {
        assertDoesNotThrow(() => editor.plugins.autosave.restoreDraft(), 'restoreDraft should not throw before the content body exists');
      });

      TinyAssertions.assertContent(editor, '<p>Y</p>');
      assert.isTrue(editor.plugins.autosave.hasDraft(), 'The draft should still be stored');
    } finally {
      clearDraft(editor);
      McEditor.remove(editor);
    }
  });

  it('TINYMCE-15158: an initialising editor does not stop BeforeUnload handling the other editors', async () => {
    // The initialising editor is created first so that its BeforeUnload listener
    // runs first. A throw there used to abort the whole dispatch, leaving the
    // loaded editor's draft unstored and the navigate-away warning unset.
    const initialising = await McEditor.pFromSettings<Editor>(settings);
    const loaded = await McEditor.pFromSettings<Editor>(settings);
    try {
      makeDirty(loaded, '<p>unsaved work</p>');
      clearDraft(initialising);
      clearDraft(loaded);

      const event = asUninitialised(initialising, () => EditorManager.dispatch('BeforeUnload'));

      assert.isTrue(loaded.plugins.autosave.hasDraft(), 'The loaded editor should still have stored its draft');
      assert.equal(
        LocalStorage.getItem(prefixFor(loaded) + 'draft'),
        '<p>unsaved work</p>',
        'The stored draft should be the loaded editor\'s content'
      );
      assert.isFalse(initialising.plugins.autosave.hasDraft(), 'The initialising editor should not have stored anything');
      assert.isString(event.returnValue, 'The navigate-away warning should still have been set');
    } finally {
      clearDraft(initialising);
      clearDraft(loaded);
      McEditor.remove(loaded);
      McEditor.remove(initialising);
    }
  });

  it('TINYMCE-15158: removing an editor unbinds its BeforeUnload listener', async () => {
    const editor = await McEditor.pFromSettings<Editor>(settings);
    const prefix = prefixFor(editor);
    makeDirty(editor, '<p>X</p>');

    // Removing an editor saves it, which clears the dirty flag, and storeDraft
    // skips removed editors, so a listener left bound has no visible effect. Check
    // the binding itself, as this is the only editor on the page.
    assert.isTrue(EditorManager.hasEventListeners('BeforeUnload'), 'The editor should have bound a BeforeUnload listener');

    McEditor.remove(editor);
    LocalStorage.removeItem(prefix + 'draft');
    LocalStorage.removeItem(prefix + 'time');

    assert.isFalse(EditorManager.hasEventListeners('BeforeUnload'), 'The removed editor should have unbound its BeforeUnload listener');

    const event = EditorManager.dispatch('BeforeUnload');
    assert.isNull(LocalStorage.getItem(prefix + 'draft'), 'A removed editor should not store a draft');
    assert.isUndefined(event.returnValue, 'A removed editor should not set the navigate-away warning');
  });

  it('TINYMCE-15158: an editor destroyed without a remove event does not warn on BeforeUnload', async () => {
    const sinksBefore = Array.from(document.querySelectorAll('.tox-silver-sink'));
    const editor = await McEditor.pFromSettings<Editor>(settings);
    try {
      makeDirty(editor, '<p>X</p>');

      // What EditorManager does when it purges an editor whose container has left
      // the page: it destroys the editor without firing 'remove', so the editor
      // is never saved and stays dirty.
      editor.getContainer().remove();
      editor.destroy(true);
      editor.removed = true;

      assert.isTrue(editor.isDirty(), 'The destroyed editor should still report itself dirty');
      const event = EditorManager.dispatch('BeforeUnload');

      assert.isUndefined(event.returnValue, 'A destroyed editor should not set the navigate-away warning');

      // Core binds its own BeforeUnload listener per editor and an automatic destroy
      // leaves it bound, so unbind that one to check that autosave's is gone too.
      EditorManager.off('BeforeUnload', editor._beforeUnload);
      assert.isFalse(EditorManager.hasEventListeners('BeforeUnload'), 'The destroyed editor should have unbound its autosave BeforeUnload listener');
    } finally {
      clearDraft(editor);
      // The purge also takes the editor off EditorManager's list. editor.remove() does
      // nothing for an editor already marked removed, so remove it through the manager.
      EditorManager.remove(editor);
      McEditor.remove(editor);
      // An automatic destroy skips the theme cleanup, so remove the editor's UI sink here.
      document.querySelectorAll('.tox-silver-sink').forEach((sink) => {
        if (!sinksBefore.includes(sink)) {
          sink.remove();
        }
      });
    }
  });
});

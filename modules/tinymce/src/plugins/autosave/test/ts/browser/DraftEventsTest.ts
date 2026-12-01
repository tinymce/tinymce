import { afterEach, describe, it } from '@ephox/bedrock-client';
import { Arr, Num } from '@ephox/katamari';
import { TinyAssertions, TinyHooks } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import LocalStorage from 'tinymce/core/api/util/LocalStorage';
import Plugin from 'tinymce/plugins/autosave/Plugin';

describe('browser.tinymce.plugins.autosave.DraftEventsTest', () => {
  const prefix = 'autosave-draft-events-' + Num.random().toString(36).substring(7) + '-';

  const hook = TinyHooks.bddSetupLight<Editor>({
    plugins: 'autosave',
    indent: false,
    base_url: '/project/tinymce/js/tinymce',
    autosave_prefix: prefix
  }, [ Plugin ]);

  // Records the draft events in the order they fire, so a test can assert both
  // which events fired and that nothing else did.
  const monitorEvents = (editor: Editor) => {
    const log: string[] = [];
    const unbinders = Arr.map([ 'StoreDraft', 'RestoreDraft', 'RemoveDraft' ], (name) => {
      const handler = () => log.push(name);
      editor.on(name, handler);
      return () => editor.off(name, handler);
    });

    return {
      log,
      unbind: () => Arr.each(unbinders, (unbind) => unbind())
    };
  };

  const withEventLog = (editor: Editor, run: () => void, expected: string[], message: string) => {
    const monitor = monitorEvents(editor);
    try {
      run();
      assert.deepEqual(monitor.log, expected, message);
    } finally {
      monitor.unbind();
    }
  };

  const makeDirty = (editor: Editor, content: string) => {
    editor.setContent(content);
    editor.undoManager.add();
    // undoManager.add() is a no-op when the content matches the last undo level, so
    // it cannot be relied on to set the dirty flag when tests share one editor.
    editor.setDirty(true);
  };

  // Makes writes to one storage key throw, as a full store does. Other keys are
  // unaffected, so the rest of the session is too.
  const withFailingWrite = (failingKey: string, run: () => void) => {
    const original = window.Storage.prototype.setItem;
    window.Storage.prototype.setItem = function (key: string, value: string): void {
      if (key === failingKey) {
        throw new window.DOMException('Quota exceeded', 'QuotaExceededError');
      }
      original.call(this, key, value);
    };

    try {
      run();
    } finally {
      window.Storage.prototype.setItem = original;
    }
  };

  afterEach(() => {
    LocalStorage.removeItem(prefix + 'draft');
    LocalStorage.removeItem(prefix + 'time');
    hook.editor().setContent('');
  });

  it('TINYMCE-15158: StoreDraft fires when a draft is stored', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>X</p>');

    withEventLog(editor, () => editor.plugins.autosave.storeDraft(), [ 'StoreDraft' ], 'StoreDraft should fire for a stored draft');
    assert.isTrue(editor.plugins.autosave.hasDraft(), 'The draft should have been stored');
  });

  it('TINYMCE-15158: StoreDraft does not fire when the editor is not dirty', () => {
    const editor = hook.editor();
    editor.setContent('<p>X</p>');
    editor.undoManager.add();
    editor.save();

    assert.isFalse(editor.isDirty(), 'The editor should be clean after save');
    withEventLog(editor, () => editor.plugins.autosave.storeDraft(), [], 'Nothing should fire when there is nothing to store');
    assert.isFalse(editor.plugins.autosave.hasDraft(), 'No draft should have been stored');
  });

  it('TINYMCE-15158: StoreDraft does not fire when the editor is empty', () => {
    const editor = hook.editor();
    makeDirty(editor, '');

    withEventLog(editor, () => editor.plugins.autosave.storeDraft(), [], 'Nothing should fire for an empty editor');
    assert.isFalse(editor.plugins.autosave.hasDraft(), 'No draft should have been stored');
  });

  it('TINYMCE-15158: RestoreDraft fires when a draft is restored', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>X</p>');
    editor.plugins.autosave.storeDraft();
    makeDirty(editor, '<p>Y</p>');

    withEventLog(editor, () => editor.plugins.autosave.restoreDraft(), [ 'RestoreDraft' ], 'RestoreDraft should fire for a restored draft');
    TinyAssertions.assertContent(editor, '<p>X</p>');
  });

  it('TINYMCE-15158: RestoreDraft does not fire and content is kept when there is no draft', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>user work</p>');

    assert.isFalse(editor.plugins.autosave.hasDraft(), 'There should be no draft to restore');
    withEventLog(editor, () => editor.plugins.autosave.restoreDraft(), [], 'Nothing should fire when there is no draft');
    TinyAssertions.assertContent(editor, '<p>user work</p>');
  });

  it('TINYMCE-15158: a timestamp without a draft neither reports a draft nor wipes the content', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>user work</p>');

    // A fresh timestamp with no draft beside it. hasDraft used to look only at the
    // timestamp, so restoreDraft set the content to the '' fallback.
    LocalStorage.setItem(prefix + 'time', new Date().getTime().toString());

    assert.isFalse(editor.plugins.autosave.hasDraft(), 'A timestamp on its own is not a draft');
    // Clearing storage for a missing draft could delete a draft that another tab of
    // the same page has just written, so hasDraft leaves it alone.
    assert.isNotNull(LocalStorage.getItem(prefix + 'time'), 'hasDraft should not clear storage when the draft is missing');
    withEventLog(editor, () => editor.plugins.autosave.restoreDraft(), [], 'Nothing should fire when there is no draft to restore');
    TinyAssertions.assertContent(editor, '<p>user work</p>');
  });

  it('TINYMCE-15158: RemoveDraft fires when a draft is removed', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>X</p>');
    editor.plugins.autosave.storeDraft();

    withEventLog(editor, () => editor.plugins.autosave.removeDraft(), [ 'RemoveDraft' ], 'RemoveDraft should fire for a removed draft');
    assert.isFalse(editor.plugins.autosave.hasDraft(), 'The draft should have been removed');
  });

  it('TINYMCE-15158: RemoveDraft does not fire when there is no draft to remove', () => {
    const editor = hook.editor();

    assert.isFalse(editor.plugins.autosave.hasDraft(), 'There should be no draft to remove');
    withEventLog(editor, () => editor.plugins.autosave.removeDraft(), [], 'Nothing should fire when there is no draft to remove');
  });

  it('TINYMCE-15158: removeDraft(false) removes the draft without firing', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>X</p>');
    editor.plugins.autosave.storeDraft();

    withEventLog(editor, () => editor.plugins.autosave.removeDraft(false), [], 'Nothing should fire when the event is suppressed');
    assert.isFalse(editor.plugins.autosave.hasDraft(), 'The draft should still have been removed');
  });

  it('TINYMCE-15158: StoreDraft does not fire and nothing is left behind when the timestamp write fails', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>X</p>');

    // The draft is written before the timestamp write throws, so it has to be cleaned up.
    withFailingWrite(prefix + 'time', () => {
      withEventLog(editor, () => editor.plugins.autosave.storeDraft(), [], 'Nothing should fire when the write fails');
    });

    assert.isNull(LocalStorage.getItem(prefix + 'draft'), 'No partial draft should remain');
    assert.isNull(LocalStorage.getItem(prefix + 'time'), 'No partial timestamp should remain');
    assert.isFalse(editor.plugins.autosave.hasDraft(), 'A failed write must not look like a draft');
  });

  it('TINYMCE-15158: a failed draft write keeps the previous draft', () => {
    const editor = hook.editor();
    makeDirty(editor, '<p>first</p>');
    editor.plugins.autosave.storeDraft();
    const previousTime = LocalStorage.getItem(prefix + 'time');

    // The browser leaves the previous draft untouched when the new draft is rejected,
    // so it is still a valid draft and must not be deleted.
    makeDirty(editor, '<p>second</p>');
    withFailingWrite(prefix + 'draft', () => {
      withEventLog(editor, () => editor.plugins.autosave.storeDraft(), [], 'Nothing should fire when the write fails');
    });

    assert.equal(LocalStorage.getItem(prefix + 'draft'), '<p>first</p>', 'The previous draft should be kept');
    assert.equal(LocalStorage.getItem(prefix + 'time'), previousTime, 'The previous timestamp should be kept');
    assert.isTrue(editor.plugins.autosave.hasDraft(), 'The previous draft should still be restorable');
  });
});

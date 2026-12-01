import { Optional, Type } from '@ephox/katamari';

import type Editor from 'tinymce/core/api/Editor';
import Delay from 'tinymce/core/api/util/Delay';
import LocalStorage from 'tinymce/core/api/util/LocalStorage';
import Tools from 'tinymce/core/api/util/Tools';

import * as Events from '../api/Events';
import * as Options from '../api/Options';

const isEmpty = (editor: Editor, html?: string): boolean => {
  if (Type.isUndefined(html)) {
    return editor.dom.isEmpty(editor.getBody());
  } else {
    const trimmedHtml = Tools.trim(html);

    if (trimmedHtml === '') {
      return true;
    } else {
      const fragment = new DOMParser().parseFromString(trimmedHtml, 'text/html');
      return editor.dom.isEmpty(fragment);
    }
  }
};

const hasDraft = (editor: Editor): boolean => {
  const prefix = Options.getAutoSavePrefix(editor);
  const draft = LocalStorage.getItem(prefix + 'draft');
  const time = parseInt(LocalStorage.getItem(prefix + 'time') ?? '0', 10) || 0;
  const expired = new Date().getTime() - time > Options.getAutoSaveRetention(editor);

  if (Type.isNullable(draft)) {
    return false;
  }

  if (expired) {
    removeDraft(editor, false);
    return false;
  }

  return true;
};

const removeDraft = (editor: Editor, fire?: boolean): void => {
  const prefix = Options.getAutoSavePrefix(editor);
  const hadDraft = Type.isNonNullable(LocalStorage.getItem(prefix + 'draft'));

  LocalStorage.removeItem(prefix + 'draft');
  LocalStorage.removeItem(prefix + 'time');

  if (fire !== false && hadDraft) {
    Events.fireRemoveDraft(editor);
  }
};

const isContentAvailable = (editor: Editor): boolean =>
  editor.initialized && !editor.removed;

const storeDraft = (editor: Editor): void => {
  // Only store a draft if the editor is available, not empty, and has unsaved changes.
  if (isContentAvailable(editor) && !isEmpty(editor) && editor.isDirty()) {
    const prefix = Options.getAutoSavePrefix(editor);
    let draftWritten = false;

    try {
      LocalStorage.setItem(prefix + 'draft', editor.getContent({ format: 'raw', no_events: true }));
      draftWritten = true; // Mark draft for cleanup if the timestamp write fails
      LocalStorage.setItem(prefix + 'time', new Date().getTime().toString());
      Events.fireStoreDraft(editor);
    } catch (e: unknown) {
      if (draftWritten) {
        removeDraft(editor, false);
      }
      // eslint-disable-next-line no-console
      console.warn('Failed to store an autosave draft.', e);
    }
  }
};

const restoreDraft = (editor: Editor): void => {
  if (!isContentAvailable(editor)) {
    return;
  }

  const prefix = Options.getAutoSavePrefix(editor);

  if (hasDraft(editor)) {
    Optional.from(LocalStorage.getItem(prefix + 'draft')).each((draft) => {
      editor.setContent(draft, { format: 'raw' });
      Events.fireRestoreDraft(editor);
    });
  }
};

const startStoreDraft = (editor: Editor): void => {
  const interval = Options.getAutoSaveInterval(editor);
  Delay.setEditorInterval(editor, () => {
    storeDraft(editor);
  }, interval);
};

const restoreLastDraft = (editor: Editor): void => {
  editor.undoManager.transact(() => {
    restoreDraft(editor);
    removeDraft(editor);
  });

  editor.focus();
};

export {
  isEmpty,
  hasDraft,
  removeDraft,
  storeDraft,
  restoreDraft,
  startStoreDraft,
  restoreLastDraft
};

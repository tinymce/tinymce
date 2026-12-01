import type Editor from 'tinymce/core/api/Editor';
import type { EditorManagerEventMap } from 'tinymce/core/api/EventTypes';
import type { EditorEvent } from 'tinymce/core/api/util/EventDispatcher';

import * as Options from '../api/Options';
import * as Storage from '../core/Storage';

const setup = (editor: Editor): void => {
  const onBeforeUnload = (e: EditorEvent<EditorManagerEventMap['BeforeUnload']>) => {
    if (editor.removed) { // Fallback for editors removed without firing the 'remove' event
      editor.editorManager.off('BeforeUnload', onBeforeUnload);
      return;
    }

    Storage.storeDraft(editor);

    if (!e.returnValue && editor.isDirty() && Options.shouldAskBeforeUnload(editor)) {
      e.preventDefault();
      e.returnValue = editor.translate('You have unsaved changes are you sure you want to navigate away?');
    }
  };

  editor.editorManager.on('BeforeUnload', onBeforeUnload);

  editor.on('remove', () => {
    editor.editorManager.off('BeforeUnload', onBeforeUnload);
  });
};

export {
  setup
};

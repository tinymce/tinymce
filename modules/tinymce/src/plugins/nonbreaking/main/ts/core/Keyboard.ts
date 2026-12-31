import type Editor from 'tinymce/core/api/Editor';
import VK from 'tinymce/core/api/util/VK';

import * as Options from '../api/Options';

import * as Actions from './Actions';

const isInEditableList = (editor: Editor): boolean => {
  const list = editor.dom.getParent(editor.selection.getStart(true), 'ol,ul,dl');
  if (!editor.dom.isEditable(list)) {
    return false;
  }

  // Use core's list state to respect editing boundaries such as table cells.
  return editor.queryCommandState('InsertUnorderedList') ||
    editor.queryCommandState('InsertOrderedList') ||
    editor.queryCommandState('InsertDefinitionList');
};

const setup = (editor: Editor): void => {
  const spaces = Options.getKeyboardSpaces(editor);

  if (spaces > 0) {
    const indentOnTab = Options.shouldIndentOnTab(editor);
    editor.on('keydown', (e) => {
      if (e.keyCode === VK.TAB && !e.isDefaultPrevented()) {
        // The core list handler runs after plugin keydown handlers.
        if (e.shiftKey || (indentOnTab && !VK.metaKeyPressed(e) && isInEditableList(editor))) {
          return;
        }

        e.preventDefault();
        e.stopImmediatePropagation();
        Actions.insertNbsp(editor, spaces);
      }
    });
  }
};

export {
  setup
};

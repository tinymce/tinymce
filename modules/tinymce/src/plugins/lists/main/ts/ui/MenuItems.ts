import type Editor from 'tinymce/core/api/Editor';
import type { NodeChangeEvent } from 'tinymce/core/api/EventTypes';
import type { Menu } from 'tinymce/core/api/ui/Ui';

import * as Util from './Util';

const setupMenuButtonHandler = (editor: Editor, listName: string) => (api: Menu.MenuItemInstanceApi): () => void => {
  const menuButtonHandler = (e: NodeChangeEvent) =>
    api.setEnabled(Util.inList(e.parents, listName) && !Util.isWithinNonEditableList(editor, e.element));
  return Util.setNodeChangeHandler(editor, menuButtonHandler);
};

const register = (editor: Editor): void => {
  const listProperties: Menu.MenuItemSpec = {
    text: 'List properties...',
    icon: 'ordered-list',
    onAction: () => editor.execCommand('mceListProps'),
    onSetup: setupMenuButtonHandler(editor, 'OL')
  };

  editor.ui.registry.addMenuItem('listprops', listProperties);

  editor.ui.registry.addContextMenu('lists', {
    update: (node) => {
      const parentList = Util.getParentList(editor, node);
      return Util.isOlNode(parentList) ? [ 'listprops' ] : [ ];
    }
  });

  if (!editor.hasPlugin('advlist')) {
    const exec = (command: string) => () => editor.execCommand(command);
    editor.ui.registry.addToggleMenuItem('numlist', {
      text: 'Numbered list',
      icon: 'ordered-list',
      onAction: exec('InsertOrderedList'),
      onSetup: Util.setupToggleHandler(editor, 'OL')
    });

    editor.ui.registry.addToggleMenuItem('bullist', {
      text: 'Bullet list',
      icon: 'unordered-list',
      onAction: exec('InsertUnorderedList'),
      onSetup: Util.setupToggleHandler(editor, 'UL')
    });
  }
};

export {
  register
};

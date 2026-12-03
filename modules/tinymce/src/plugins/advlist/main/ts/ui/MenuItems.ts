import { Arr } from '@ephox/katamari';

import type Editor from 'tinymce/core/api/Editor';
import type { NodeChangeEvent } from 'tinymce/core/api/EventTypes';
import type { Menu } from 'tinymce/core/api/ui/Ui';

import * as Options from '../api/Options';
import * as Actions from '../core/Actions';
import * as ListStyles from '../core/ListStyles';
import { ListType } from '../core/ListStyles';
import * as ListUtils from '../core/ListUtils';

// Same check as the toolbar buttons in Buttons.ts
const isEnabled = (editor: Editor): boolean =>
  !ListUtils.isWithinNonEditableList(editor, editor.selection.getStart(true));

const isInSelectedList = (editor: Editor, nodeName: ListType): boolean =>
  ListUtils.inList(editor, editor.dom.getParents(editor.selection.getNode()), nodeName);

const setupEnabledHandler = (editor: Editor) => (api: Menu.NestedMenuItemInstanceApi): VoidFunction =>
  ListUtils.setNodeChangeHandler(editor, () => api.setEnabled(isEnabled(editor)));

const setupToggleHandler = (editor: Editor, isActive: (parents: Node[]) => boolean) => (api: Menu.ToggleMenuItemInstanceApi): VoidFunction =>
  ListUtils.setNodeChangeHandler(editor, (e: NodeChangeEvent) => {
    api.setActive(isActive(e.parents));
    api.setEnabled(isEnabled(editor));
  });

// A grid of the list styles at their real size, the same as the menu of the toolbar split button in Buttons.ts
const getSubmenuItems = (editor: Editor, nodeName: ListType, styles: string[]): Menu.FancyMenuItemSpec[] => {
  const isStyleSelected = ListStyles.makeStyleSelectedPredicate(editor, styles);
  const isActive = (value: string) => isInSelectedList(editor, nodeName) && isStyleSelected(value);

  const items = Arr.map(styles, (styleValue): Menu.ChoiceMenuItemSpec => ({
    type: 'choiceitem',
    value: ListStyles.normalizeStyleValue(styleValue),
    icon: ListStyles.getStyleIconName(nodeName, styleValue),
    text: ListStyles.styleValueToText(styleValue)
  }));

  return [{
    type: 'fancymenuitem',
    fancytype: 'choicegrid',
    initData: {
      columns: nodeName === ListType.OrderedList ? 3 : 4,
      items
    },
    select: isActive,
    onAction: ({ value }) => {
      // Clicking the style of the selected list removes the list, the same as clicking an active toolbar button
      if (isActive(value)) {
        editor.execCommand(Actions.getListCommand(nodeName));
      } else {
        Actions.applyListFormat(editor, nodeName, value);
      }
    }
  }];
};

const addControl = (editor: Editor, id: string, text: string, nodeName: ListType, styles: string[]): void => {
  const icon = nodeName === ListType.OrderedList ? 'ordered-list' : 'unordered-list';

  // Mirrors Buttons.ts: a single style (or none) gets a plain toggle instead of a list of styles
  if (styles.length > 1) {
    editor.ui.registry.addNestedMenuItem(id, {
      text,
      icon,
      getSubmenuItems: () => getSubmenuItems(editor, nodeName, styles),
      onSetup: setupEnabledHandler(editor)
    });
  } else {
    const styleValue = ListStyles.normalizeStyleValue(styles[0]);
    editor.ui.registry.addToggleMenuItem(id, {
      text,
      icon,
      onAction: () => Actions.toggleListFormat(editor, nodeName, styleValue),
      onSetup: setupToggleHandler(editor, (parents) => ListUtils.inList(editor, parents, nodeName))
    });
  }
};

const register = (editor: Editor): void => {
  addControl(editor, 'numlist', 'Numbered list', ListType.OrderedList, Options.getNumberStyles(editor));
  addControl(editor, 'bullist', 'Bullet list', ListType.UnorderedList, Options.getBulletStyles(editor));
};

export {
  register
};

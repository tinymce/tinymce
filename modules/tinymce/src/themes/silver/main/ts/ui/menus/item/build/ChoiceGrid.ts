import { Menu as AlloyMenu, type ItemTypes, ItemWidget, type MenuTypes } from '@ephox/alloy';
import type { Menu } from '@ephox/bridge';
import { Arr, Fun, Id } from '@ephox/katamari';

import type { UiFactoryBackstage } from 'tinymce/themes/silver/backstage/Backstage';

import { createPartialChoiceMenu } from '../../menu/MenuChoice';
import { deriveMenuMovement } from '../../menu/MenuMovement';
import * as MenuParts from '../../menu/MenuParts';
import ItemResponse from '../ItemResponse';

// Renders the choice items as a grid of large icons, the same as the menu of a `listpreview` split button
const renderChoiceGrid = (spec: Menu.ChoiceGridMenuItem, backstage: UiFactoryBackstage): ItemTypes.WidgetItemSpec => {
  const presets = 'listpreview';
  // A non positive or non integer number of columns would make the rows chunking loop forever
  const columns = Number.isFinite(spec.initData.columns) ? Math.max(1, Math.floor(spec.initData.columns)) : 1;
  // Only choice items are supported, the menu would otherwise also render image items
  const items = Arr.filter(spec.initData.items, (item) => item.type === 'choiceitem');
  const menuSpec = createPartialChoiceMenu(
    Id.generate('menu-value'),
    items,
    (value) => {
      spec.onAction({ value });
    },
    columns,
    presets,
    ItemResponse.CLOSE_ON_EXECUTE,
    spec.select.getOr(Fun.never),
    backstage.shared.providers
  );

  const widgetSpec: MenuTypes.MenuSpec = {
    ...menuSpec,
    markers: MenuParts.markers(presets),
    movement: deriveMenuMovement(columns, presets),
    // Avoid duplication of ARIA role="menu" in the accessibility tree, the same as the other fancy menu items
    showMenuRole: false
  };

  return {
    type: 'widget',
    data: { value: Id.generate('widget-id') },
    dom: {
      tag: 'div',
      classes: [ 'tox-fancymenuitem' ]
    },
    autofocus: true,
    components: [
      ItemWidget.parts.widget(AlloyMenu.sketch(widgetSpec))
    ]
  };
};

export { renderChoiceGrid };

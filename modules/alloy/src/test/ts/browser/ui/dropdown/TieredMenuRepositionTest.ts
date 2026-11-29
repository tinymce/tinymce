import { context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';

import * as GuiFactory from 'ephox/alloy/api/component/GuiFactory';
import { tieredMenu as TieredMenu } from 'ephox/alloy/api/ui/TieredMenu';
import type { TestItem } from 'ephox/alloy/test/dropdown/TestDropdownMenu';
import * as TestDropdownMenu from 'ephox/alloy/test/dropdown/TestDropdownMenu';
import * as GuiSetup from 'ephox/alloy/test/GuiSetup';
import { HighlightOnOpen } from 'ephox/alloy/ui/types/TieredMenuTypes';

const menuName = 'listbox-menu';
const repositionMenuCall = 'onRepositionMenu';

const items: TestItem[] = [
  { type: 'item', data: { value: 'alpha', meta: { text: 'Alpha' }}},
  { type: 'item', data: { value: 'beta', meta: { text: 'Beta' }}}
];

describe('browser.alloy.ui.dropdown.TieredMenuRepositionTest', () => {
  context('role: listbox, HighlightNone', () => {
    const hook = GuiSetup.bddSetup((store) => GuiFactory.build(
      TieredMenu.sketch({
        dom: {
          tag: 'div'
        },
        components: [ ],
        highlightOnOpen: HighlightOnOpen.HighlightNone,
        data: TieredMenu.singleData(menuName, {
          ...TestDropdownMenu.renderMenu({ value: menuName, items: Arr.map(items, TestDropdownMenu.renderItem) }),
          role: 'listbox'
        }),
        onExecute: store.adderH('onExecute'),
        onEscape: store.adderH('onEscape'),
        onOpenMenu: store.adder('onOpenMenu'),
        onOpenSubmenu: store.adder('onOpenSubmenu'),
        onRepositionMenu: store.adder(repositionMenuCall),
        markers: TestDropdownMenu.markers()
      })
    ));

    it('TINYMCE-15100: repositionMenus calls onRepositionMenu', () => {
      const store = hook.store();
      store.clear();
      TieredMenu.repositionMenus(hook.component());
      store.assertEq('onRepositionMenu should be called', [ repositionMenuCall ]);
    });
  });
});

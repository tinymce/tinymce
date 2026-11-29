import { Keyboard, Keys, Mouse, type TestStore, UiFinder } from '@ephox/agar';
import { afterEach, context, describe, it } from '@ephox/bedrock-client';
import { Arr, Future, Optional, Result } from '@ephox/katamari';
import { Attribute, SelectorFind, SugarDocument, type SugarElement } from '@ephox/sugar';
import { assert } from 'chai';

import { Focusing } from 'ephox/alloy/api/behaviour/Focusing';
import type { AlloyComponent } from 'ephox/alloy/api/component/ComponentApi';
import * as GuiFactory from 'ephox/alloy/api/component/GuiFactory';
import { tieredMenu as TieredMenu } from 'ephox/alloy/api/ui/TieredMenu';
import { Typeahead } from 'ephox/alloy/api/ui/Typeahead';
import * as TestDropdownMenu from 'ephox/alloy/test/dropdown/TestDropdownMenu';
import type { TestItem } from 'ephox/alloy/test/dropdown/TestDropdownMenu';
import * as GuiSetup from 'ephox/alloy/test/GuiSetup';
import * as Sinks from 'ephox/alloy/test/Sinks';

const typeaheadClass = 'test-typeahead';
const typeaheadSelector = `.${typeaheadClass}`;
const menuValue = 'test-menu';
const menuClassSelector = '.menu';
const itemSelector = '.item';
const thirdItemSelector = '.item:nth-child(3)';

const makeTypeaheadContainer = (store: TestStore, listRole: Optional<string>): AlloyComponent => {
  const sink = Sinks.relativeSink();
  return GuiFactory.build({
    dom: {
      tag: 'div'
    },
    components: [
      GuiFactory.premade(sink),
      Typeahead.sketch({
        ...listRole.map((role) => ({ listRole: role })).getOr({}),
        inputClasses: [ typeaheadClass ],
        fetch: () => {
          const items = Arr.range(3, (i): TestItem => ({
            type: 'item',
            data: { value: `item-${i}`, meta: { text: `Item ${i}` }}
          }));
          const menu = TestDropdownMenu.renderMenu({
            value: menuValue,
            items: Arr.map(items, TestDropdownMenu.renderItem)
          });
          return Future.pure(Optional.some(TieredMenu.singleData(menuValue, menu)));
        },
        lazySink: () => Result.value(sink),
        parts: {
          menu: TestDropdownMenu.part(store)
        },
        markers: {
          openClass: 'test-typeahead-open'
        }
      })
    ]
  });
};

describe('browser.alloy.ui.typeahead.TypeaheadListRoleTest', () => {
  const getInput = (container: AlloyComponent): AlloyComponent =>
    container.getSystem().getByDom(
      SelectorFind.descendant(container.element, typeaheadSelector).getOrDie('Could not find the input')
    ).getOrDie();

  const pOpenMenu = async (container: AlloyComponent): Promise<SugarElement<Element>> => {
    Focusing.focus(getInput(container));
    Keyboard.activeKeydown(SugarDocument.getDocument(), Keys.down());
    await UiFinder.pWaitFor('Waiting for the menu items', container.element, itemSelector);
    return container.element;
  };

  const getInputAriaHaspopup = (container: AlloyComponent): string | undefined =>
    Attribute.get(getInput(container).element, 'aria-haspopup');

  const getMenuRole = (container: SugarElement<Element>): string | undefined =>
    Attribute.get(UiFinder.findIn(container, menuClassSelector).getOrDie(), 'role');

  const getItemAttributes = (container: SugarElement<Element>, name: string): Array<string | undefined> =>
    Arr.map(UiFinder.findAllIn(container, itemSelector), (item) => Attribute.get(item, name));

  const getItemRoles = (container: SugarElement<Element>) => getItemAttributes(container, 'role');

  const getItemAriaSelected = (container: SugarElement<Element>) => getItemAttributes(container, 'aria-selected');

  afterEach(() => {
    Keyboard.activeKeystroke(SugarDocument.getDocument(), Keys.escape());
  });

  context('listRole: listbox', () => {
    const listRole = Optional.some('listbox');
    const hook = GuiSetup.bddSetup((store) => makeTypeaheadContainer(store, listRole));

    it('TINYMCE-15100: input aria-haspopup is listbox', () => {
      assert.equal(getInputAriaHaspopup(hook.component()), 'listbox');
    });

    it('TINYMCE-15100: menu role is listbox', async () => {
      const container = await pOpenMenu(hook.component());
      assert.equal(getMenuRole(container), 'listbox');
    });

    it('TINYMCE-15100: item role is option', async () => {
      const container = await pOpenMenu(hook.component());
      assert.deepEqual(getItemRoles(container), [ 'option', 'option', 'option' ]);
    });

    it('TINYMCE-15100: item aria-selected follows Down and Up', async () => {
      const container = await pOpenMenu(hook.component());
      assert.deepEqual(getItemAriaSelected(container), [ 'true', 'false', 'false' ], 'After opening with Down');

      Keyboard.activeKeydown(SugarDocument.getDocument(), Keys.down());
      assert.deepEqual(getItemAriaSelected(container), [ 'false', 'true', 'false' ], 'After Down');

      Keyboard.activeKeydown(SugarDocument.getDocument(), Keys.up());
      assert.deepEqual(getItemAriaSelected(container), [ 'true', 'false', 'false' ], 'After Up');
    });

    it('TINYMCE-15100: item aria-selected follows hover', async () => {
      const container = await pOpenMenu(hook.component());
      Mouse.hoverOn(container, thirdItemSelector);
      assert.deepEqual(getItemAriaSelected(container), [ 'false', 'false', 'true' ]);
    });
  });

  context('listRole: none', () => {
    const listRole = Optional.none<string>();
    const hook = GuiSetup.bddSetup((store) => makeTypeaheadContainer(store, listRole));

    it('TINYMCE-15100: input aria-haspopup is true', () => {
      assert.equal(getInputAriaHaspopup(hook.component()), 'true');
    });

    it('TINYMCE-15100: menu role is menu', async () => {
      const container = await pOpenMenu(hook.component());
      assert.equal(getMenuRole(container), 'menu');
    });

    it('TINYMCE-15100: item role is menuitem', async () => {
      const container = await pOpenMenu(hook.component());
      assert.deepEqual(getItemRoles(container), [ 'menuitem', 'menuitem', 'menuitem' ]);
    });

    it('TINYMCE-15100: item aria-selected is undefined', async () => {
      const container = await pOpenMenu(hook.component());
      assert.deepEqual(getItemAriaSelected(container), [ undefined, undefined, undefined ]);
    });
  });
});

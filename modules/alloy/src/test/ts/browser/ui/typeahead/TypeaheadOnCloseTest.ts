import { Keyboard, Keys, type TestStore, UiControls, UiFinder, Waiter } from '@ephox/agar';
import { afterEach, describe, it } from '@ephox/bedrock-client';
import { Arr, Future, Optional, Result } from '@ephox/katamari';
import { SelectorFind, SugarDocument, Value } from '@ephox/sugar';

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
const menuSelector = '.menu';
const itemSelector = '.item';
const noDataValue = 'no-data';
const otherValue = 'other';
const otherItemSelector = `.item[data-value="${otherValue}-0"]`;

const makeTypeaheadContainer = (store: TestStore): AlloyComponent => {
  const sink = Sinks.relativeSink();
  return GuiFactory.build({
    dom: {
      tag: 'div'
    },
    components: [
      GuiFactory.premade(sink),
      Typeahead.sketch({
        inputClasses: [ typeaheadClass ],
        minChars: 0,
        responseTime: 0,
        fetch: (input) => {
          store.add('fetch');
          const value = Value.get(input.element);
          if (value === noDataValue) {
            return Future.pure(Optional.none());
          }
          const items = Arr.range(3, (i): TestItem => ({
            type: 'item',
            data: { value: `${value}-${i}`, meta: { text: `Item ${value} ${i}` }}
          }));
          const menu = TestDropdownMenu.renderMenu({
            value: menuValue,
            items: Arr.map(items, TestDropdownMenu.renderItem)
          });
          return Future.pure(Optional.some(TieredMenu.singleData(menuValue, menu)));
        },
        onClose: store.adder('onClose'),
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

describe('browser.alloy.ui.typeahead.TypeaheadOnCloseTest', () => {
  const hook = GuiSetup.bddSetup(makeTypeaheadContainer);

  const getInput = (): AlloyComponent =>
    hook.component().getSystem().getByDom(
      SelectorFind.descendant(hook.component().element, typeaheadSelector).getOrDie('Could not find the input')
    ).getOrDie();

  const typeValue = (value: string) =>
    UiControls.setValue(getInput().element, value, 'input');

  const pOpenWithDown = async () => {
    const input = getInput();
    UiControls.setValue(input.element, '');
    Focusing.focus(input);
    Keyboard.activeKeydown(SugarDocument.getDocument(), Keys.down());
    await UiFinder.pWaitFor('Waiting for the menu items', hook.component().element, itemSelector);
    hook.store().clear();
  };

  afterEach(() => {
    Keyboard.activeKeystroke(SugarDocument.getDocument(), Keys.escape());
    hook.store().clear();
  });

  it('TINYMCE-10975: onClose runs once on Escape', async () => {
    await pOpenWithDown();
    Keyboard.activeKeystroke(SugarDocument.getDocument(), Keys.escape());
    UiFinder.notExists(hook.component().element, menuSelector);
    hook.store().assertEq('onClose after Escape', [ 'onClose' ]);
  });

  it('TINYMCE-10975: onClose runs once on item execute with Enter', async () => {
    await pOpenWithDown();
    Keyboard.activeKeydown(SugarDocument.getDocument(), Keys.enter());
    UiFinder.notExists(hook.component().element, menuSelector);
    hook.store().assertEq('onClose after item execute', [ 'onClose' ]);
  });

  it('TINYMCE-10975: onClose runs once when a fetch with the menu open has no data', async () => {
    await pOpenWithDown();
    typeValue(noDataValue);
    await UiFinder.pWaitForNotExists('Waiting for the menu to close', hook.component().element, menuSelector);
    hook.store().assertEq('onClose after a fetch with no data', [ 'fetch', 'onClose' ]);
  });

  it('TINYMCE-10975: onClose does not run when a fetch with the menu open has data', async () => {
    await pOpenWithDown();
    typeValue(otherValue);
    await UiFinder.pWaitFor('Waiting for the new menu items', hook.component().element, otherItemSelector);
    hook.store().assertEq('No onClose after a fetch with data', [ 'fetch' ]);
  });

  it('TINYMCE-10975: onClose does not run when a fetch with the menu closed has no data', async () => {
    Focusing.focus(getInput());
    typeValue(noDataValue);
    await Waiter.pTryUntil('Waiting for the fetch with no data', () => hook.store().assertEq('Fetch with no data', [ 'fetch' ]));
    typeValue(otherValue);
    await UiFinder.pWaitFor('Waiting for the menu items', hook.component().element, otherItemSelector);
    hook.store().assertEq('No onClose after a fetch with no data', [ 'fetch', 'fetch' ]);
  });
});

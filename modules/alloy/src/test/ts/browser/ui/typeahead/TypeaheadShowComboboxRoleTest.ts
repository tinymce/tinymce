import type { TestStore } from '@ephox/agar';
import { context, describe, it } from '@ephox/bedrock-client';
import { Future, Optional, Result } from '@ephox/katamari';
import { Attribute, SelectorFind } from '@ephox/sugar';
import { assert } from 'chai';

import type { AlloyComponent } from 'ephox/alloy/api/component/ComponentApi';
import * as GuiFactory from 'ephox/alloy/api/component/GuiFactory';
import { Typeahead } from 'ephox/alloy/api/ui/Typeahead';
import * as TestDropdownMenu from 'ephox/alloy/test/dropdown/TestDropdownMenu';
import * as GuiSetup from 'ephox/alloy/test/GuiSetup';
import * as Sinks from 'ephox/alloy/test/Sinks';

interface ComboboxAttributes {
  readonly 'role': string | undefined;
  readonly 'aria-autocomplete': string | undefined;
  readonly 'aria-haspopup': string | undefined;
  readonly 'aria-expanded': string | undefined;
}

const typeaheadClass = 'test-typeahead';
const typeaheadSelector = `.${typeaheadClass}`;

const makeTypeaheadContainer = (showComboboxRole: Optional<boolean>) => (store: TestStore): AlloyComponent => {
  const sink = Sinks.relativeSink();
  return GuiFactory.build({
    dom: {
      tag: 'div'
    },
    components: [
      GuiFactory.premade(sink),
      Typeahead.sketch({
        ...showComboboxRole.map((show) => ({ showComboboxRole: show })).getOr({}),
        inputClasses: [ typeaheadClass ],
        fetch: () => Future.pure(Optional.none()),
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

describe('browser.alloy.ui.typeahead.TypeaheadShowComboboxRoleTest', () => {
  const getComboboxAttributes = (container: AlloyComponent): ComboboxAttributes => {
    const input = SelectorFind.descendant(container.element, typeaheadSelector).getOrDie('Could not find the input');
    return {
      'role': Attribute.get(input, 'role'),
      'aria-autocomplete': Attribute.get(input, 'aria-autocomplete'),
      'aria-haspopup': Attribute.get(input, 'aria-haspopup'),
      'aria-expanded': Attribute.get(input, 'aria-expanded')
    };
  };

  context('showComboboxRole: false', () => {
    const hook = GuiSetup.bddSetup(makeTypeaheadContainer(Optional.some(false)));

    it('TINYMCE-10975: input has no role, aria-autocomplete, aria-haspopup, or aria-expanded', () => {
      assert.deepEqual(getComboboxAttributes(hook.component()), {
        'role': undefined,
        'aria-autocomplete': undefined,
        'aria-haspopup': undefined,
        'aria-expanded': undefined
      });
    });
  });

  context('showComboboxRole: default', () => {
    const defaultShowComboboxRole = Optional.none<boolean>();
    const hook = GuiSetup.bddSetup(makeTypeaheadContainer(defaultShowComboboxRole));

    it('TINYMCE-10975: input has role combobox, aria-autocomplete list, aria-haspopup true, and aria-expanded false', () => {
      assert.deepEqual(getComboboxAttributes(hook.component()), {
        'role': 'combobox',
        'aria-autocomplete': 'list',
        'aria-haspopup': 'true',
        'aria-expanded': 'false'
      });
    });
  });
});

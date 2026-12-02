import { ApproxStructure, Assertions, Keyboard, Keys, Mouse, type TestStore, UiControls, UiFinder, Waiter } from '@ephox/agar';
import { type AlloyComponent, Container, Disabling, Focusing, GuiFactory, Representing } from '@ephox/alloy';
import { beforeEach, describe, it } from '@ephox/bedrock-client';
import { Arr, Future, Optional } from '@ephox/katamari';
import { Attribute, SelectorFind, SugarDocument, type SugarElement, Value } from '@ephox/sugar';
import { assert } from 'chai';

import type { ApiUrlData } from 'tinymce/themes/silver/backstage/UrlInputBackstage';
import type { LinkTargetType } from 'tinymce/themes/silver/ui/core/LinkTargets';
import { renderUrlInput } from 'tinymce/themes/silver/ui/dialog/UrlInput';

import * as GuiSetup from '../../../module/GuiSetup';
import * as TestExtras from '../../../module/TestExtras';

const listboxSelector = '[role="listbox"]';
const menuSelector = '[role="menu"]';
const menuItemSelector = '[role="menuitem"]';
const suggestionItemSelector = '.tox-menu .tox-collection__item';
const selectedSecondItemSelector = '.tox-collection__item:nth-child(2)[aria-selected="true"]';
const inputLabel = 'UrlInput label';
const pickerText = 'UrlInput picker text';

describe('headless.tinymce.themes.silver.components.urlinput.UrlInputTest', () => {
  const extrasHook = TestExtras.bddSetup();

  const renderUrlInputWithPickerText = (store: TestStore<string>, pickerText?: string, label: Optional<string> = Optional.some(inputLabel)) =>
    renderUrlInput({
      context: 'any',
      label,
      picker_text: Optional.from(pickerText),
      name: 'col1',
      filetype: 'file',
      enabled: true
    }, extrasHook.access().extras.backstages.popup, {
      getHistory: (_fileType) => [],
      addToHistory: (_url, _filetype) => store.adder('addToHistory')(),
      getLinkInformation: () => Optional.some({
        targets: [
          {
            type: 'header' as LinkTargetType,
            title: 'Header1',
            url: '#header',
            level: 0,
            attach: store.adder('header1.attach')
          },
          {
            type: 'header' as LinkTargetType,
            title: 'Header2',
            url: '#header2',
            level: 0,
            attach: store.adder('header2.attach')
          }
        ],
        anchorTop: '#anchor-top',
        anchorBottom: undefined
      }),
      getValidationHandler: () => Optional.none(),
      getUrlPicker: (_filetype) => Optional.some((entry: ApiUrlData) => {
        store.adder('urlpicker')();
        return Future.pure({ value: 'http://tiny.cloud', meta: { before: entry.value }, fieldname: 'test' });
      })
    }, Optional.none());

  const hook = GuiSetup.bddSetup((store, _doc, _body) => GuiFactory.build(
    Container.sketch({
      dom: {
        tag: 'div'
      },
      components: [
        renderUrlInputWithPickerText(store, pickerText),
        renderUrlInputWithPickerText(store),
        renderUrlInputWithPickerText(store, undefined, Optional.none())
      ]
    })
  ), () => extrasHook.access().getPopupMothership());

  GuiSetup.bddAddStyles(SugarDocument.getDocument(), [
    '.tox-menu { background: white; }',
    '.tox-collection__item--active { background: #cadbee }'
  ]);

  const getFirstComponent = () =>
    hook.component().components()[0];

  const getInputIn = (component: AlloyComponent) =>
    component.getSystem().getByDom(
      SelectorFind.descendant(component.element, 'input').getOrDie('Could not find input')
    ).getOrDie();

  const getInput = () => getInputIn(getFirstComponent());

  const getUnlabelledInput = () => getInputIn(hook.component().components()[2]);

  const getPicker = (specificText: boolean) => {
    const component = hook.component().components()[specificText ? 0 : 1];
    return component.getSystem().getByDom(
      SelectorFind.descendant(component.element, 'button').getOrDie('Could not find picker button')
    ).getOrDie();
  };

  const pOpenSuggestions = async (input: AlloyComponent = getInput()) => {
    const sink = extrasHook.access().getPopupSink();
    Focusing.focus(input);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    await UiFinder.pWaitFor('Waiting for suggestions to appear', sink, suggestionItemSelector);
    return sink;
  };

  const pOpenMenu = async () => {
    const sink = await pOpenSuggestions();
    return UiFinder.findIn(sink, listboxSelector).getOrDie();
  };

  const pOpenSuggestionsForEmptyInput = (input: AlloyComponent = getInput()) => {
    Representing.setValue(input, { value: '' });
    return pOpenSuggestions(input);
  };

  const getSuggestionAriaSelected = (sink: SugarElement<Element>) =>
    Arr.map(UiFinder.findAllIn(sink, suggestionItemSelector), (item) => Attribute.get(item, 'aria-selected'));

  const getListboxAriaLabel = (sink: SugarElement<Element>) =>
    Attribute.get(UiFinder.findIn(sink, listboxSelector).getOrDie(), 'aria-label');

  const assertMenuIsClosed = () =>
    UiFinder.notExists(hook.body(), '.tox-menu');

  const closeMenu = () => {
    const doc = hook.root();
    // Close the menu and verify it did actually close
    Keyboard.activeKeystroke(doc, Keys.escape());
    assertMenuIsClosed();
  };

  beforeEach(() => {
    hook.store().clear();
  });

  it('Disabling state', () => {
    const component = getFirstComponent();
    assert.isFalse(Disabling.isDisabled(component), 'Initial disabled state');
    Disabling.set(component, true);
    assert.isTrue(Disabling.isDisabled(component), 'enabled > disabled');
    Disabling.set(component, false);
    assert.isFalse(Disabling.isDisabled(component), 'disabled > enabled');
  });

  it('Check structure of the autocompletion menu', async () => {
    const menu = await pOpenMenu();
    Assertions.assertStructure(
      'Checking structure of menu (especially text)',
      ApproxStructure.build((s, str, arr) => s.element('div', {
        classes: [ arr.has('tox-menu'), arr.has('tox-collection--list'), arr.has('tox-collection') ],
        children: [
          s.element('div', {
            classes: [ arr.has('tox-collection__group') ],
            children: [
              s.element('div', {
                classes: [ arr.has('tox-collection__item') ],
                children: [
                  s.element('div', { html: str.is('Header1') })
                ]
              }),
              s.element('div', {
                classes: [ arr.has('tox-collection__item') ],
                children: [
                  s.element('div', { html: str.is('Header2') })
                ]
              })
            ]
          }),
          s.element('div', {
            classes: [ arr.has('tox-collection__group') ],
            children: [
              s.element('div', {
                children: [
                  s.element('div', { html: str.is('&lt;top&gt;') })
                ]
              })
            ]
          })
        ]
      })),
      menu
    );

    closeMenu();
  });

  it('Type "He", select an item and assert input state is updated', async () => {
    const sink = extrasHook.access().getPopupSink();
    const store = hook.store();
    const doc = hook.root();
    const input = getInput();

    await pOpenMenu();
    UiControls.setValue(input.element, 'He', 'input');
    await Waiter.pTryUntil(
      'Waiting for the menu to update',
      () => {
        const menuItems = UiFinder.findAllIn(sink, '.tox-collection__item');
        assert.isAtMost(menuItems.length, 2, `Menu hasn't been updated yet`);
      }
    );

    const menu = UiFinder.findIn(sink, listboxSelector).getOrDie();
    Assertions.assertStructure(
      'Checking the menu shows items that match the input string',
      ApproxStructure.build((s, str, arr) => s.element('div', {
        classes: [ arr.has('tox-menu'), arr.has('tox-collection--list'), arr.has('tox-collection') ],
        children: [
          s.element('div', {
            classes: [ arr.has('tox-collection__group') ],
            children: [
              s.element('div', {
                classes: [ arr.has('tox-collection__item'), arr.has('tox-collection__item--active') ],
                children: [
                  s.element('div', { html: str.is('Header1') })
                ]
              }),
              s.element('div', {
                classes: [ arr.has('tox-collection__item') ],
                children: [
                  s.element('div', { html: str.is('Header2') })
                ]
              })
            ]
          })
        ]
      })),
      menu
    );

    store.assertEq('nothing in store ... before selecting item', []);
    Keyboard.activeKeydown(doc, Keys.enter());
    assert.equal(Value.get(input.element), '#header', 'Checking Value.get');
    assertMenuIsClosed();
    const repValue = Representing.getValue(input);
    assert.deepEqual(
      {
        value: repValue.value,
        meta: { text: repValue.meta.text },
        fieldname: 'test'
      },
      {
        value: '#header',
        meta: { text: 'Header1' },
        fieldname: 'test'
      },
      'Checking Rep.getValue'
    );

    store.assertEq('addToHistory called ... before firing attach', [ 'addToHistory' ]);
    // Check that attach fires
    repValue.meta.attach();
    store.assertEq('Attach should be in store ... after firing attach', [ 'addToHistory', 'header1.attach' ]);
  });

  it('Click urlpicker and assert input state is updated', async () => {
    const component = getFirstComponent();
    const store = hook.store();
    const input = getInput();

    // Set the initial state of the input
    Representing.setValue(input, {
      value: '#header',
      meta: { text: 'Header1' },
      fieldname: 'test'
    });

    Mouse.clickOn(component.element, 'button');
    store.assertEq(
      'URL picker should have been opened ... after clicking button',
      [ 'urlpicker' ]
    );

    await Waiter.pTryUntil('Checking Value.get', () => {
      assert.equal(Value.get(input.element), 'http://tiny.cloud');
    });

    const repValue = Representing.getValue(input);
    assert.deepEqual(repValue, {
      value: 'http://tiny.cloud',
      meta: { before: '#header' },
      fieldname: 'test'
    }, 'Checking Rep.getValue');
  });

  it('TINY-8997: Should not populate the input value when highlighting a dropdown item', async () => {
    const input = getInput();

    UiControls.setValue(input.element, '');
    const menu = await pOpenMenu();

    Mouse.hoverOn(menu, '.tox-collection__item:contains(Header2)');
    assert.equal(UiControls.getValue(input.element), '');

    Mouse.clickOn(menu, '.tox-collection__item:contains(Header1)');
    assert.equal(Value.get(input.element), '#header', 'Checking Value.get');
    assertMenuIsClosed();

    const repValue = Representing.getValue(input);
    assert.deepEqual(
      {
        value: repValue.value,
        meta: { text: repValue.meta.text }
      },
      {
        value: '#header',
        meta: { text: 'Header1' }
      },
      'Checking Rep.getValue'
    );
  });

  it('TINY-9717: it should open dropdown after the input value was reset to an empty string', async () => {
    const component = getFirstComponent();
    Representing.setValue(component, { value: '' });
    await pOpenMenu();
    closeMenu();
  });

  it('TINYMCE-15100: suggestions are a listbox with no menu or menuitem', async () => {
    const sink = await pOpenSuggestionsForEmptyInput();
    UiFinder.findIn(sink, listboxSelector).getOrDie();
    UiFinder.notExists(sink, menuSelector);
    UiFinder.notExists(sink, menuItemSelector);
    closeMenu();
  });

  it('TINYMCE-15100: input aria-haspopup is listbox', () => {
    assert.equal(Attribute.get(getInput().element, 'aria-haspopup'), 'listbox');
  });

  it('TINYMCE-15100: suggestion role is option', async () => {
    const sink = await pOpenSuggestionsForEmptyInput();
    const roles = Arr.map(UiFinder.findAllIn(sink, suggestionItemSelector), (item) => Attribute.get(item, 'role'));
    assert.deepEqual(roles, [ 'option', 'option', 'option' ]);
    closeMenu();
  });

  it('TINYMCE-15100: aria-selected is true only on the first suggestion when the suggestions open', async () => {
    const sink = await pOpenSuggestionsForEmptyInput();
    assert.deepEqual(getSuggestionAriaSelected(sink), [ 'true', 'false', 'false' ], 'Only the first suggestion should be aria-selected');
    closeMenu();
  });

  it('TINYMCE-15100: aria-selected moves to the second suggestion after Down', async () => {
    const sink = await pOpenSuggestionsForEmptyInput();
    Keyboard.activeKeydown(hook.root(), Keys.down());
    await UiFinder.pWaitFor('Waiting for the second suggestion to be aria-selected', sink, selectedSecondItemSelector);
    assert.deepEqual(getSuggestionAriaSelected(sink), [ 'false', 'true', 'false' ], 'Only the second suggestion should be aria-selected');
    closeMenu();
  });

  it('TINYMCE-15100: listbox aria-label is the input label', async () => {
    const sink = await pOpenSuggestionsForEmptyInput(getInput());
    assert.equal(getListboxAriaLabel(sink), inputLabel);
    closeMenu();
  });

  it('TINYMCE-15100: listbox has no aria-label when the input has no label', async () => {
    const sink = await pOpenSuggestionsForEmptyInput(getUnlabelledInput());
    assert.isUndefined(getListboxAriaLabel(sink));
    closeMenu();
  });

  it('TINYMCE-15099: should render a text input that still requests the URL keyboard and no text correction', () => {
    const input = getInput().element;
    assert.equal(Attribute.get(input, 'type'), 'text');
    assert.equal(Attribute.get(input, 'inputmode'), 'url');
    assert.equal(Attribute.get(input, 'autocapitalize'), 'none');
    assert.equal(Attribute.get(input, 'autocorrect'), 'off');
    assert.equal(Attribute.get(input, 'spellcheck'), 'false');
  });

  it('TINYMCE-15099: should not mark values the dialog accepts as invalid', () => {
    const input: SugarElement<HTMLInputElement> = getInput().element;
    Arr.each([ 'a', '#a', '/page', 'www', '' ], (value) => {
      UiControls.setValue(input, value);
      assert.isTrue(input.dom.validity.valid, `"${value}" should be natively valid`);
    });
  });

  it('TINYMCE-15099: should trim values set by code', () => {
    const input = getInput();

    Representing.setValue(input, { value: '  http://tiny.cloud/a  ', meta: {}});
    assert.equal(Value.get(input.element), 'http://tiny.cloud/a', 'Value set on the input');
    assert.equal(Representing.getValue(input).value, 'http://tiny.cloud/a', 'Value set on the input');

    Representing.setValue(getFirstComponent(), { value: '\thttp://tiny.cloud/b \n', meta: {}});
    assert.equal(Value.get(input.element), 'http://tiny.cloud/b', 'Value set on the form field');
    assert.equal(Representing.getValue(input).value, 'http://tiny.cloud/b', 'Value set on the form field');
  });

  // TINY-10465 - Address tests below, these are using custom tooltips so querying for title attributes are no longer relevant
  it.skip('TINY-10155: Title attribute of picker button should be specified by picker_text property', () =>
    assert.equal(Attribute.get(getPicker(true).element, 'title'), pickerText));

  it.skip('TINY-10155: Title attribute of picker button should fall back to label when picker_text property is not specified', () =>
    assert.equal(Attribute.get(getPicker(false).element, 'title'), inputLabel));
});

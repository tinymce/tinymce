import { ApproxStructure, Assertions, Keyboard, Keys, Mouse, type TestStore, UiControls, UiFinder, Waiter } from '@ephox/agar';
import { type AlloyComponent, Attachment, Container, Disabling, Focusing, GuiFactory, Representing } from '@ephox/alloy';
import { afterEach, beforeEach, describe, it } from '@ephox/bedrock-client';
import type { Dialog } from '@ephox/bridge';
import { Arr, Fun, Future, Optional } from '@ephox/katamari';
import { Attribute, Compare, Focus, type SugarElement, SelectorFind, SugarDocument, TextContent, Traverse, Value } from '@ephox/sugar';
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
const statusRoleSelector = '[role="status"]';
// Bem is not a dependency of the tinymce package
const statusRegionSelector = `.tox-control-wrap > ${statusRoleSelector}`;
const openInputSelector = 'input.tox-textfield--popup-open';
const blurTargetClass = 'test-blur-target';
const blurTargetSelector = `.${blurTargetClass}`;
const inputLabel = 'UrlInput label';
const pickerText = 'UrlInput picker text';
const mainIndex = 0;
const witnessIndex = 1;
const prefilledIndex = 2;
const typeaheadUrlsOffIndex = 4;
const prefilledUrl = 'http://example.com';
const threeMatchValue = 'H';
const twoMatchValue = 'He';
const twoMatchLongerValue = 'Hea';
const oneMatchValue = 'top';
const noMatchValue = 'no-match';
const noSuggestionsText = 'No suggestions';
const oneSuggestionText = '1 suggestion is available';
const twoSuggestionsText = '2 suggestions are available';
const threeSuggestionsText = '3 suggestions are available';
const typeaheadUrlsOffFetch = 'typeaheadUrlsOff.fetch';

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
      useTypeaheadUrls: Fun.always,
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

describe('headless.tinymce.themes.silver.components.urlinput.UrlInputTest status region', () => {
  const extrasHook = TestExtras.bddSetup();

  const renderUrlInputWithSuggestions = (initialData: Optional<Dialog.UrlInputData>) =>
    renderUrlInput({
      context: 'any',
      label: Optional.some(inputLabel),
      picker_text: Optional.none(),
      name: 'col1',
      filetype: 'file',
      enabled: true
    }, extrasHook.access().extras.backstages.popup, {
      getHistory: (_fileType) => [],
      addToHistory: Fun.noop,
      getLinkInformation: () => Optional.some({
        targets: [
          {
            type: 'header' as LinkTargetType,
            title: 'Header1',
            url: '#header',
            level: 0,
            attach: Fun.noop
          },
          {
            type: 'header' as LinkTargetType,
            title: 'Header2',
            url: '#header2',
            level: 0,
            attach: Fun.noop
          }
        ],
        anchorTop: '#anchor-top',
        anchorBottom: undefined
      }),
      useTypeaheadUrls: Fun.always,
      getValidationHandler: () => Optional.none(),
      getUrlPicker: (_filetype) => Optional.none()
    }, initialData);

  const renderUrlInputWithTypeaheadUrlsOff = (store: TestStore<string>) =>
    renderUrlInput({
      context: 'any',
      label: Optional.some(inputLabel),
      picker_text: Optional.none(),
      name: 'col1',
      filetype: 'file',
      enabled: true
    }, extrasHook.access().extras.backstages.popup, {
      getHistory: (_fileType) => [],
      addToHistory: Fun.noop,
      getLinkInformation: () => {
        store.adder(typeaheadUrlsOffFetch)();
        return Optional.none();
      },
      useTypeaheadUrls: Fun.never,
      getValidationHandler: () => Optional.none(),
      getUrlPicker: (_filetype) => Optional.none()
    }, Optional.none());

  const hook = GuiSetup.bddSetup((store, _doc, _body) => GuiFactory.build(
    Container.sketch({
      dom: {
        tag: 'div'
      },
      components: [
        renderUrlInputWithSuggestions(Optional.none()),
        renderUrlInputWithSuggestions(Optional.none()),
        renderUrlInputWithSuggestions(Optional.some({ value: prefilledUrl, meta: {}})),
        {
          dom: {
            tag: 'button',
            classes: [ blurTargetClass ],
            innerHtml: 'Blur target'
          }
        },
        renderUrlInputWithTypeaheadUrlsOff(store)
      ]
    })
  ), () => extrasHook.access().getPopupMothership());

  const getField = (index: number) => hook.component().components()[index];

  const getInputIn = (field: AlloyComponent) =>
    field.getSystem().getByDom(
      SelectorFind.descendant(field.element, 'input').getOrDie('Could not find input')
    ).getOrDie();

  const getInputAt = (index: number) => getInputIn(getField(index));

  const getStatusRegionIn = (field: AlloyComponent) =>
    UiFinder.findIn(field.element, statusRegionSelector).getOrDie();

  const getStatusRegion = (index: number) => getStatusRegionIn(getField(index));

  const getStatusText = (index: number) => Optional.from(TextContent.get(getStatusRegion(index))).getOr('');

  const pWaitForStatusText = (index: number, expected: string) =>
    Waiter.pTryUntil(`Waiting for the status region text "${expected}"`, () => {
      assert.equal(getStatusText(index), expected);
    });

  const typeValue = (input: AlloyComponent, value: string) =>
    UiControls.setValue(input.element, value, 'input');

  const focusBlurTarget = () =>
    Focus.focus(UiFinder.findIn<HTMLElement>(hook.component().element, blurTargetSelector).getOrDie());

  const pOpenWithDown = async (input: AlloyComponent) => {
    Representing.setValue(input, { value: '' });
    Focusing.focus(input);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    await UiFinder.pWaitFor('Waiting for suggestions to appear', extrasHook.access().getPopupSink(), suggestionItemSelector);
  };

  // Opens the suggestions first, so that their close proves the blur was handled
  const pBlurMainInput = async () => {
    await pOpenWithDown(getInputAt(mainIndex));
    focusBlurTarget();
    await UiFinder.pWaitForNotExists('Waiting for the suggestions to close on blur', getField(mainIndex).element, openInputSelector);
  };

  // A typed witness fetch runs after each fetch that was in flight before it
  const pWaitForWitnessFetch = () => {
    const witness = getInputAt(witnessIndex);
    Focusing.focus(witness);
    typeValue(witness, oneMatchValue);
    return pWaitForStatusText(witnessIndex, oneSuggestionText);
  };

  afterEach(() => {
    Arr.each([ mainIndex, witnessIndex ], (index) => Keyboard.keystroke(Keys.escape(), {}, getInputAt(index).element));
  });

  it('TINYMCE-10975: status region text is empty after render', () => {
    assert.equal(getStatusText(mainIndex), '', 'Status region text after render');
  });

  it('TINYMCE-10975: status region has role status, aria-live polite, and aria-atomic true', () => {
    const statusRegion = getStatusRegion(mainIndex);
    assert.deepEqual({
      'role': Attribute.get(statusRegion, 'role'),
      'aria-live': Attribute.get(statusRegion, 'aria-live'),
      'aria-atomic': Attribute.get(statusRegion, 'aria-atomic')
    }, {
      'role': 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true'
    });
  });

  it('TINYMCE-10975: status region has the tox-control-wrap parent of the input and is not in the popup sink', () => {
    const controlWrap = Traverse.parent(getInputAt(mainIndex).element).getOrDie('Could not find the tox-control-wrap');
    const statusRegion = getStatusRegion(mainIndex);
    assert.isTrue(Traverse.parent(statusRegion).exists((parent) => Compare.eq(parent, controlWrap)), 'Status region parent should be the tox-control-wrap of the input');
    UiFinder.notExists(extrasHook.access().getPopupSink(), statusRoleSelector);
  });

  it('TINYMCE-10975: status region text is "3 suggestions are available" after Down', async () => {
    await pOpenWithDown(getInputAt(mainIndex));
    await pWaitForStatusText(mainIndex, threeSuggestionsText);
  });

  it('TINYMCE-10975: status region text is "1 suggestion is available" after typing a value with one match', async () => {
    const input = getInputAt(mainIndex);
    Focusing.focus(input);
    typeValue(input, oneMatchValue);
    await pWaitForStatusText(mainIndex, oneSuggestionText);
  });

  it('TINYMCE-10975: status region text is "No suggestions" after typing a value with no match', async () => {
    UiFinder.notExists(extrasHook.access().getPopupSink(), listboxSelector);
    const input = getInputAt(mainIndex);
    Focusing.focus(input);
    typeValue(input, noMatchValue);
    await pWaitForStatusText(mainIndex, noSuggestionsText);
  });

  it('TINYMCE-10975: status region text is "No suggestions" after Down and then typing a value with no match', async () => {
    const input = getInputAt(mainIndex);
    await pOpenWithDown(input);
    typeValue(input, noMatchValue);
    await UiFinder.pWaitForNotExists('Waiting for the listbox to close', extrasHook.access().getPopupSink(), listboxSelector);
    await pWaitForStatusText(mainIndex, noSuggestionsText);
  });

  it('TINYMCE-10975: status region gets "3 suggestions are available" and then "2 suggestions are available" after typing a value with three matches and then a value with two matches', async () => {
    const input = getInputAt(mainIndex);
    const texts: string[] = [];
    const observer = new MutationObserver(() => {
      const text = getStatusText(mainIndex);
      if (text !== '') {
        texts.push(text);
      }
    });
    observer.observe(getStatusRegion(mainIndex).dom, { childList: true, characterData: true, subtree: true });
    try {
      Focusing.focus(input);
      typeValue(input, threeMatchValue);
      await pWaitForStatusText(mainIndex, threeSuggestionsText);
      typeValue(input, twoMatchValue);
      await pWaitForStatusText(mainIndex, twoSuggestionsText);
    } finally {
      observer.disconnect();
    }
    assert.deepEqual(texts, [ threeSuggestionsText, twoSuggestionsText ]);
  });

  it('TINYMCE-10975: status region gets a new "2 suggestions are available" text node after typing a longer value with two matches', async () => {
    const input = getInputAt(mainIndex);
    const getTextNode = () => Traverse.firstChild(getStatusRegion(mainIndex)).getOrDie('Could not find the status region text node');
    Focusing.focus(input);
    typeValue(input, twoMatchValue);
    await pWaitForStatusText(mainIndex, twoSuggestionsText);
    const firstTextNode = getTextNode();
    typeValue(input, twoMatchLongerValue);
    await Waiter.pTryUntil('Waiting for a new status region text node', () => {
      assert.isFalse(Compare.eq(getTextNode(), firstTextNode), 'The status region should have a new text node');
    });
    assert.equal(getStatusText(mainIndex), twoSuggestionsText, 'Status region text after typing a longer value');
  });

  it('TINYMCE-10975: status region is empty after Down and Escape', async () => {
    await pOpenWithDown(getInputAt(mainIndex));
    assert.equal(getStatusText(mainIndex), threeSuggestionsText, 'Status region text after Down');
    Keyboard.activeKeystroke(hook.root(), Keys.escape());
    assert.equal(getStatusText(mainIndex), '', 'Status region text after Escape');
  });

  it('TINYMCE-10975: status region stays empty after Down on a value with no match that was set without typing', async () => {
    await pBlurMainInput();
    const input = getInputAt(mainIndex);
    Representing.setValue(input, { value: noMatchValue });
    Focusing.focus(input);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    assert.equal(getStatusText(mainIndex), '', 'Status region text after Down without typing');
  });

  it('TINYMCE-10975: status region of a prefilled input stays empty after focus', async () => {
    await pBlurMainInput();
    Focusing.focus(getInputAt(prefilledIndex));
    assert.equal(getStatusText(prefilledIndex), '', 'Prefilled status region text after focus');
  });

  it('TINYMCE-10975: status region stays empty after Down on a value with no match when focus left and came back after typing', async () => {
    await pBlurMainInput();
    const input = getInputAt(mainIndex);
    Focusing.focus(input);
    typeValue(input, noMatchValue);
    await pWaitForStatusText(mainIndex, noSuggestionsText);
    focusBlurTarget();
    await pWaitForStatusText(mainIndex, '');
    Focusing.focus(input);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    assert.equal(getStatusText(mainIndex), '', 'Status region text after Down when focus came back');
  });

  it('TINYMCE-10975: status region text is "No suggestions" again after focus left and the same value was typed again', async () => {
    await pBlurMainInput();
    const input = getInputAt(mainIndex);
    Focusing.focus(input);
    typeValue(input, noMatchValue);
    await pWaitForStatusText(mainIndex, noSuggestionsText);
    focusBlurTarget();
    await pWaitForStatusText(mainIndex, '');
    Focusing.focus(input);
    typeValue(input, noMatchValue);
    await pWaitForStatusText(mainIndex, noSuggestionsText);
  });

  it('TINYMCE-10975: input with typeahead URLs off has no role, aria-autocomplete, aria-haspopup, aria-expanded, aria-controls, or aria-activedescendant after typing and Down', () => {
    const input = getInputAt(typeaheadUrlsOffIndex);
    Focusing.focus(input);
    typeValue(input, oneMatchValue);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    assert.deepEqual({
      'role': Attribute.get(input.element, 'role'),
      'aria-autocomplete': Attribute.get(input.element, 'aria-autocomplete'),
      'aria-haspopup': Attribute.get(input.element, 'aria-haspopup'),
      'aria-expanded': Attribute.get(input.element, 'aria-expanded'),
      'aria-controls': Attribute.get(input.element, 'aria-controls'),
      'aria-activedescendant': Attribute.get(input.element, 'aria-activedescendant')
    }, {
      'role': undefined,
      'aria-autocomplete': undefined,
      'aria-haspopup': undefined,
      'aria-expanded': undefined,
      'aria-controls': undefined,
      'aria-activedescendant': undefined
    });
  });

  it('TINYMCE-10975: status region of the input with typeahead URLs off stays empty after Down and typing', async () => {
    const store = hook.store();
    const input = getInputAt(typeaheadUrlsOffIndex);
    Focusing.focus(input);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    typeValue(input, oneMatchValue);
    // Only the typed fetch is still to come
    store.clear();
    await Waiter.pTryUntil('Waiting for the typed fetch', () => {
      store.assertEq('Fetches after typing', [ typeaheadUrlsOffFetch ]);
    });
    assert.equal(getStatusText(typeaheadUrlsOffIndex), '', 'Status region text with typeahead URLs off');
  });

  it('TINYMCE-10975: status region is empty after typing a value with no match and then focusing another input before the fetch', async () => {
    const input = getInputAt(mainIndex);
    Focusing.focus(input);
    typeValue(input, oneMatchValue);
    await pWaitForStatusText(mainIndex, oneSuggestionText);
    typeValue(input, noMatchValue);
    await pWaitForWitnessFetch();
    assert.equal(getStatusText(mainIndex), '', 'Status region text after focusing another input');
  });

  it('TINYMCE-10975: status region text stays "No suggestions" after typing a value with one match and then detaching the field before the fetch', async () => {
    const field = GuiFactory.build(renderUrlInputWithSuggestions(Optional.none()));
    Attachment.attach(hook.component(), field);
    const input = getInputIn(field);
    const status = getStatusRegionIn(field);
    Focusing.focus(input);
    typeValue(input, noMatchValue);
    await Waiter.pTryUntil('Waiting for the status region text', () => {
      assert.equal(TextContent.get(status), noSuggestionsText);
    });
    typeValue(input, oneMatchValue);
    Attachment.detach(field);
    await pWaitForWitnessFetch();
    assert.equal(TextContent.get(status), noSuggestionsText, 'Status region text after detaching the field');
  });

  it('TINYMCE-10975: Down opens the suggestions and the status region stays empty after the status region is detached', async () => {
    const field = GuiFactory.build(renderUrlInputWithSuggestions(Optional.none()));
    Attachment.attach(hook.component(), field);
    const input = getInputIn(field);
    const status = getStatusRegionIn(field);
    Attachment.detach(field.getSystem().getByDom(status).getOrDie());
    Focusing.focus(input);
    Keyboard.activeKeydown(hook.root(), Keys.down());
    await UiFinder.pWaitFor('Waiting for suggestions to appear', extrasHook.access().getPopupSink(), suggestionItemSelector);
    assert.equal(TextContent.get(status), '', 'Status region text after the status region is detached');
    Keyboard.keystroke(Keys.escape(), {}, input.element);
    Attachment.detach(field);
  });
});

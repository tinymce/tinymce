import { Keyboard, Keys, UiControls, UiFinder, Waiter } from '@ephox/agar';
import { type AlloyComponent, GuiFactory } from '@ephox/alloy';
import { describe, it } from '@ephox/bedrock-client';
import { Arr, Optional } from '@ephox/katamari';
import { Attribute, Class, Focus, Remove, SugarDocument, type SugarElement, TextContent } from '@ephox/sugar';
import { assert } from 'chai';

import { announcementDelay } from 'tinymce/themes/silver/ui/colorpicker/components/RgbForm';
import { renderColorPicker } from 'tinymce/themes/silver/ui/dialog/ColorPicker';

import * as GuiSetup from '../../../module/GuiSetup';
import * as RepresentingUtils from '../../../module/RepresentingUtils';
import * as TestExtras from '../../../module/TestExtras';

describe('headless.tinymce.themes.silver.components.colorpicker.ColorPickerAriaTest', () => {
  // Focusing a field shows its tooltip, which needs a real sink
  const extrasHook = TestExtras.bddSetup();
  const getProviders = () => extrasHook.access().extras.backstages.dialog.shared.providers;

  const hook = GuiSetup.bddSetup((_store, _doc, _body) => GuiFactory.build(
    renderColorPicker({
      label: Optional.some('ColorPicker label'),
      name: 'col1'
    }, getProviders(), Optional.none())
  ));

  const getHueSpectrum = (component: AlloyComponent): SugarElement<Element> =>
    UiFinder.findIn<Element>(component.element, '.tox-hue-slider-spectrum').getOrDie();

  const getPaletteSpectrum = (component: AlloyComponent): SugarElement<Element> =>
    UiFinder.findIn<Element>(component.element, '.tox-sv-palette-spectrum').getOrDie();

  const getHexField = (component: AlloyComponent): SugarElement<HTMLInputElement> =>
    UiFinder.findTargetByLabel<HTMLInputElement>(component.element, '#').getOrDie();

  const getAnnouncementRegion = (component: AlloyComponent): SugarElement<Element> =>
    UiFinder.findIn<Element>(component.element, '.tox-rgb-announcement').getOrDie();

  const getAnnouncement = (component: AlloyComponent) => TextContent.get(getAnnouncementRegion(component));

  const pAssertValueTexts = (component: AlloyComponent, expectedHue: string, expectedPalette: string) =>
    Waiter.pTryUntil('Waiting for the sliders to describe the colour', () => {
      assert.equal(Attribute.get(getHueSpectrum(component), 'aria-valuetext'), expectedHue, 'Hue aria-valuetext');
      assert.equal(Attribute.get(getPaletteSpectrum(component), 'aria-valuetext'), expectedPalette, 'Palette aria-valuetext');
    });

  const assertHueValueNow = (component: AlloyComponent, expected: string) =>
    assert.equal(Attribute.get(getHueSpectrum(component), 'aria-valuenow'), expected, 'Hue aria-valuenow should be the hue in degrees');

  const assertHex = (component: AlloyComponent, expected: string) =>
    assert.equal(UiControls.getValue(getHexField(component)), expected, 'Hex field');

  const pressOn = (spectrum: SugarElement<Element>, key: number) => {
    Focus.focus(spectrum as SugarElement<HTMLElement>);
    Keyboard.activeKeydown(SugarDocument.getDocument(), key);
  };

  const getField = (component: AlloyComponent, label: string): SugarElement<HTMLInputElement> =>
    UiFinder.findTargetByLabel<HTMLInputElement>(component.element, label).getOrDie();

  // One key every 100 ms stays well within the announcement delay, and gives the field time to validate the last key
  const pTypeInto = async (input: SugarElement<HTMLInputElement>, value: string) => {
    Focus.focus(input);
    input.dom.select();
    await Keyboard.pTypeTextInElement(input, value, 100);
  };

  const pAssertAnnounced = (component: AlloyComponent, expected: string) =>
    Waiter.pTryUntil('Waiting for the colour to be announced', () => {
      assert.equal(getAnnouncement(component), expected, 'Live region text');
    });

  const pAssertNothingAnnounced = async (component: AlloyComponent) => {
    await Waiter.pWait(announcementDelay + 200);
    assert.equal(getAnnouncement(component), '', 'Nothing should be announced');
  };

  const pReset = async (component: AlloyComponent) => {
    Focus.active().each(Focus.blur);
    RepresentingUtils.setComposedValue(component, '#ffffff');
    await Waiter.pTryUntil('Waiting for the RGB fields to be white', () => {
      Arr.each([ 'R', 'G', 'B' ], (label) => assert.equal(UiControls.getValue(getField(component, label)), '255', `${label} field`));
    });
    Remove.empty(getAnnouncementRegion(component));
  };

  it('TINYMCE-15088: puts named slider semantics on the focusable parts and describes the initial colour', async () => {
    const component = hook.component();
    const hue = getHueSpectrum(component);
    const palette = getPaletteSpectrum(component);

    assert.equal(Attribute.get(hue, 'role'), 'slider', 'Hue role');
    assert.equal(Attribute.get(hue, 'aria-label'), 'Hue', 'Hue aria-label');
    assert.equal(Attribute.get(hue, 'aria-orientation'), 'vertical', 'Hue aria-orientation');
    assert.equal(Attribute.get(hue, 'aria-valuemin'), '0', 'Hue aria-valuemin');
    assert.equal(Attribute.get(hue, 'aria-valuemax'), '360', 'Hue aria-valuemax');
    assert.equal(Attribute.get(palette, 'role'), 'slider', 'Palette role');
    assert.equal(Attribute.get(palette, 'aria-label'), 'Saturation and brightness', 'Palette aria-label');

    const hueWrapper = UiFinder.findIn(component.element, '.tox-hue-slider').getOrDie();
    const paletteWrapper = UiFinder.findIn(component.element, '.tox-sv-palette').getOrDie();
    assert.equal(Attribute.get(hueWrapper, 'role'), 'presentation', 'Hue wrapper role');
    assert.equal(Attribute.get(paletteWrapper, 'role'), 'presentation', 'Palette wrapper role');

    assert.isFalse(Attribute.has(getHexField(component), 'aria-live'), 'The hex field should not pretend to be a live region');

    await pAssertValueTexts(component, '360 degrees, Color #FFFFFF', 'Saturation 0%, Brightness 100%, Color #FFFFFF');
    assertHueValueNow(component, '360');
  });

  it('TINYMCE-15088: has an empty polite live region inside the picker', () => {
    const component = hook.component();
    const region = getAnnouncementRegion(component);
    assert.equal(Attribute.get(region, 'aria-live'), 'polite', 'Live region aria-live');
    assert.equal(Attribute.get(region, 'aria-atomic'), 'true', 'Live region aria-atomic');
    assert.equal(getAnnouncement(component), '', 'Live region text');
  });

  it('TINYMCE-15088: describes a colour set through the fields', async () => {
    const component = hook.component();
    RepresentingUtils.setComposedValue(component, '#ccaa33');
    await pAssertValueTexts(component, '47 degrees, Color #CCAA33', 'Saturation 75%, Brightness 80%, Color #CCAA33');

    RepresentingUtils.setComposedValue(component, '#000000');
    await pAssertValueTexts(component, '0 degrees, Color #000000', 'Saturation 0%, Brightness 0%, Color #000000');
  });

  it('TINYMCE-15088: announces the resulting colour from both sliders when either one moves', async () => {
    const component = hook.component();
    RepresentingUtils.setComposedValue(component, '#ff0000');
    await pAssertValueTexts(component, '0 degrees, Color #FF0000', 'Saturation 100%, Brightness 100%, Color #FF0000');
    assertHueValueNow(component, '0');

    pressOn(getHueSpectrum(component), Keys.up());
    await pAssertValueTexts(component, '1 degrees, Color #FF0400', 'Saturation 100%, Brightness 100%, Color #FF0400');
    assertHueValueNow(component, '1');
    assertHex(component, 'FF0400');

    pressOn(getPaletteSpectrum(component), Keys.left());
    await pAssertValueTexts(component, '1 degrees, Color #FF0703', 'Saturation 99%, Brightness 100%, Color #FF0703');
    assertHex(component, 'FF0703');
  });

  it('TINYMCE-15088: announces the resulting colour once typing in an RGB field pauses', async () => {
    const component = hook.component();
    await pReset(component);

    await pTypeInto(getField(component, 'R'), '204');
    assert.equal(getAnnouncement(component), '', 'Nothing should be announced while typing');

    await pAssertAnnounced(component, 'Color #CCFFFF');
  });

  it('TINYMCE-15088: does not announce the colour for the hex field', async () => {
    const component = hook.component();
    await pReset(component);

    await pTypeInto(getHexField(component), 'ca3');
    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: does not announce the colour for the hue slider', async () => {
    const component = hook.component();
    await pReset(component);

    pressOn(getHueSpectrum(component), Keys.up());
    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: does not announce the colour for the saturation and brightness palette', async () => {
    const component = hook.component();
    await pReset(component);

    pressOn(getPaletteSpectrum(component), Keys.left());
    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: does not announce the colour when the RGB value becomes invalid', async () => {
    const component = hook.component();
    await pReset(component);

    await pTypeInto(getField(component, 'G'), '2x');
    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: does not announce the colour when a hex edit fixes an invalid RGB field', async () => {
    const component = hook.component();
    await pReset(component);

    const green = getField(component, 'G');
    await pTypeInto(green, '2x');
    await pTypeInto(getHexField(component), 'cc3355');
    await Waiter.pTryUntil('Waiting for the hex value to fix the G field', () => {
      assert.equal(UiControls.getValue(green), '51', 'G field');
      assert.isFalse(Class.has(green, 'tox-invalid'), 'The G field should be valid again');
    });

    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: drops a pending RGB announcement when a slider changes the colour', async () => {
    const component = hook.component();
    await pReset(component);

    await pTypeInto(getField(component, 'R'), '204');
    pressOn(getHueSpectrum(component), Keys.up());
    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: drops a pending RGB announcement when the hex field changes the colour', async () => {
    const component = hook.component();
    await pReset(component);

    await pTypeInto(getField(component, 'R'), '204');
    await pTypeInto(getHexField(component), 'cc3355');
    await pAssertNothingAnnounced(component);
  });

  it('TINYMCE-15088: drops a pending RGB announcement when the picker is removed', async () => {
    const component = hook.component();
    const gui = hook.gui();
    const picker = GuiFactory.build(renderColorPicker({ label: Optional.none(), name: 'col2' }, getProviders(), Optional.none()));
    gui.add(picker);
    await pReset(component);
    await pReset(picker);

    await pTypeInto(getField(picker, 'R'), '204');
    gui.remove(picker);
    await pTypeInto(getField(component, 'R'), '204');
    // The removed picker's timer started first, so it has run by the time the other picker announces.
    // Left running, it throws when it looks up the live region of the removed picker, which fails the test.
    await pAssertAnnounced(component, 'Color #CCFFFF');
  });
});

import { ApproxStructure, Assertions, UiFinder } from '@ephox/agar';
import { GuiFactory, Slider } from '@ephox/alloy';
import { describe, it } from '@ephox/bedrock-client';
import { Optional } from '@ephox/katamari';
import { Attribute, TextContent } from '@ephox/sugar';
import { assert } from 'chai';

import { renderSlider } from 'tinymce/themes/silver/ui/dialog/Slider';

import * as GuiSetup from '../../../module/GuiSetup';
import TestProviders from '../../../module/TestProviders';

describe('headless.tinymce.themes.silver.components.slider.SliderTest', () => {
  const hook = GuiSetup.bddSetup((_store, _doc, _body) => GuiFactory.build(
    renderSlider({
      name: 'some name',
      label: 'test label',
      min: 0,
      max: 100,
    }, TestProviders, Optional.none())
  ));

  it('TINY-8304: Check basic structure', () => {
    Assertions.assertStructure(
      'Checking initial structure',
      ApproxStructure.build((s, str, arr) => s.element('div', {
        classes: [ arr.has('tox-slider') ],
        children: [
          s.element('label', {
            classes: [ arr.has('tox-label') ],
            children: [
              s.text(str.is('test label'))
            ]
          }),
          s.element('div', {
            classes: [ arr.has('tox-slider__rail') ]
          }),
          s.element('div', {
            classes: [ arr.has('tox-slider__handle') ]
          }),
        ]
      })),
      hook.component().element
    );
  });

  it('TINYMCE-15088: the focusable rail is a slider named by the label', () => {
    const component = hook.component();
    const rail = UiFinder.findIn(component.element, '.tox-slider__rail').getOrDie();
    const label = UiFinder.findIn(component.element, '.tox-label').getOrDie();

    assert.equal(Attribute.get(rail, 'role'), 'slider');
    assert.equal(Attribute.get(rail, 'aria-orientation'), 'horizontal');
    assert.equal(Attribute.get(rail, 'aria-labelledby'), Attribute.get(label, 'id'));
    assert.equal(TextContent.get(label), 'test label');
    assert.equal(Attribute.get(rail, 'aria-valuemin'), '0');
    assert.equal(Attribute.get(rail, 'aria-valuemax'), '100');

    Slider.setValue(component, 30);
    assert.equal(Attribute.get(rail, 'aria-valuenow'), '30');
  });
});

import { FocusTools, Keyboard, Keys, UiFinder } from '@ephox/agar';
import { context, describe, it } from '@ephox/bedrock-client';
import { Fun } from '@ephox/katamari';
import { Attribute, SugarDocument, type SugarElement } from '@ephox/sugar';
import { assert } from 'chai';

import { Keying } from 'ephox/alloy/api/behaviour/Keying';
import type { AlloyComponent } from 'ephox/alloy/api/component/ComponentApi';
import * as GuiFactory from 'ephox/alloy/api/component/GuiFactory';
import type { AlloySpec } from 'ephox/alloy/api/component/SpecTypes';
import { Slider } from 'ephox/alloy/api/ui/Slider';
import * as GuiSetup from 'ephox/alloy/test/GuiSetup';
import type { SliderSpec } from 'ephox/alloy/ui/types/SliderTypes';

describe('browser.alloy.ui.slider.SliderAriaTest', () => {
  const buildSlider = (model: SliderSpec['model'], extraComponents: AlloySpec[] = [], spectrumAttributes: Record<string, string> = {}) => GuiFactory.build(
    Slider.sketch({
      dom: {
        tag: 'div',
        classes: [ 'slider-test' ]
      },
      model,
      components: [
        ...extraComponents,
        Slider.parts.spectrum({
          dom: {
            tag: 'div',
            classes: [ 'slider-test-spectrum' ],
            attributes: { role: 'presentation', ...spectrumAttributes },
            styles: { width: '100px', height: '100px' }
          }
        }),
        Slider.parts.thumb({
          dom: {
            tag: 'div',
            classes: [ 'slider-test-thumb' ],
            styles: { width: '10px', height: '10px' }
          }
        })
      ]
    })
  );

  const getSpectrum = (component: AlloyComponent): SugarElement<Element> =>
    UiFinder.findIn<Element>(component.element, '.slider-test-spectrum').getOrDie();

  const getLabel = (component: AlloyComponent): SugarElement<Element> =>
    UiFinder.findIn<Element>(component.element, '.slider-test-label').getOrDie();

  const buildLabelledSlider = (labelId: string, spectrumAttributes: Record<string, string> = {}) => buildSlider({
    mode: 'x',
    minX: 0,
    maxX: 10,
    getInitialValue: Fun.constant(4)
  }, [
    Slider.parts.label({
      dom: { tag: 'label', classes: [ 'slider-test-label' ], attributes: { id: labelId }},
      components: [ GuiFactory.text('Volume') ]
    })
  ], spectrumAttributes);

  const assertAriaValues = (component: AlloyComponent, expected: { min: string; max: string; now: string }) => {
    const spectrum = getSpectrum(component);
    assert.deepEqual({
      min: Attribute.get(spectrum, 'aria-valuemin'),
      max: Attribute.get(spectrum, 'aria-valuemax'),
      now: Attribute.get(spectrum, 'aria-valuenow')
    }, expected);
  };

  const pFocusAndPress = async (component: AlloyComponent, key: number) => {
    Keying.focusIn(component);
    const doc = SugarDocument.getDocument();
    await FocusTools.pTryOnSelector('Focus should be on the spectrum', doc, '.slider-test-spectrum');
    Keyboard.activeKeydown(doc, key);
  };

  context('Horizontal slider', () => {
    const hook = GuiSetup.bddSetup(() => buildSlider({
      mode: 'x',
      minX: 0,
      maxX: 10,
      getInitialValue: Fun.constant(4)
    }, [
      Slider.parts.label({
        dom: { tag: 'label', classes: [ 'slider-test-label' ] },
        components: [ GuiFactory.text('Volume') ]
      })
    ]));

    it('TINYMCE-15088: puts the slider semantics on the focusable spectrum, not on the wrapper', () => {
      const component = hook.component();
      const spectrum = getSpectrum(component);
      assert.equal(Attribute.get(spectrum, 'role'), 'slider');
      assert.equal(Attribute.get(spectrum, 'aria-orientation'), 'horizontal');
      assert.isFalse(Attribute.has(component.element, 'role'));
    });

    it('TINYMCE-15088: labels the spectrum with the label part', () => {
      const component = hook.component();
      const labelId = Attribute.get(getLabel(component), 'id');
      assert.isString(labelId);
      assert.equal(Attribute.get(getSpectrum(component), 'aria-labelledby'), labelId);
    });

    it('TINYMCE-15088: exposes the value and keeps it in sync with keyboard and programmatic changes', async () => {
      const component = hook.component();
      assertAriaValues(component, { min: '0', max: '10', now: '4' });

      await pFocusAndPress(component, Keys.right());
      assertAriaValues(component, { min: '0', max: '10', now: '5' });

      Slider.setValue(component, 9);
      assertAriaValues(component, { min: '0', max: '10', now: '9' });
    });

    it('TINYMCE-15088: keeps the value within the range when a key moves the slider past its end', async () => {
      const component = hook.component();
      Slider.setValue(component, 10);
      await pFocusAndPress(component, Keys.right());
      assertAriaValues(component, { min: '0', max: '10', now: '10' });

      Slider.setValue(component, 0);
      await pFocusAndPress(component, Keys.left());
      assertAriaValues(component, { min: '0', max: '10', now: '0' });
    });
  });

  context('Slider whose label already has an id', () => {
    const hook = GuiSetup.bddSetup(() => buildLabelledSlider('slider-test-own-label'));

    it('TINYMCE-15088: keeps the label id and labels the spectrum with it', () => {
      const component = hook.component();
      assert.equal(Attribute.get(getLabel(component), 'id'), 'slider-test-own-label');
      assert.equal(Attribute.get(getSpectrum(component), 'aria-labelledby'), 'slider-test-own-label');
    });
  });

  context('Slider whose label and spectrum already have ids', () => {
    const hook = GuiSetup.bddSetup(() => buildLabelledSlider('slider-test-shared-label', { id: 'slider-test-own-spectrum' }));

    it('TINYMCE-15088: labels the spectrum with the label, not with its own id', () => {
      const component = hook.component();
      assert.equal(Attribute.get(getLabel(component), 'id'), 'slider-test-shared-label');
      assert.equal(Attribute.get(getSpectrum(component), 'aria-labelledby'), 'slider-test-shared-label');
    });
  });

  context('Vertical slider', () => {
    const hook = GuiSetup.bddSetup(() => buildSlider({
      mode: 'y',
      minY: 0,
      maxY: 10,
      getInitialValue: Fun.constant(4)
    }));

    it('TINYMCE-15088: is a vertical slider whose value grows upwards', async () => {
      const component = hook.component();
      assert.equal(Attribute.get(getSpectrum(component), 'aria-orientation'), 'vertical');
      assertAriaValues(component, { min: '0', max: '10', now: '6' });

      await pFocusAndPress(component, Keys.up());
      assertAriaValues(component, { min: '0', max: '10', now: '7' });

      Slider.setValue(component, 8);
      assertAriaValues(component, { min: '0', max: '10', now: '2' });
    });

    it('TINYMCE-15088: keeps the value within the range when a key moves the slider past its end', async () => {
      const component = hook.component();
      Slider.setValue(component, 10);
      await pFocusAndPress(component, Keys.down());
      assertAriaValues(component, { min: '0', max: '10', now: '0' });

      Slider.setValue(component, 0);
      await pFocusAndPress(component, Keys.up());
      assertAriaValues(component, { min: '0', max: '10', now: '10' });
    });
  });

  context('Two dimensional slider', () => {
    const hook = GuiSetup.bddSetup(() => buildSlider({
      mode: 'xy',
      minX: 0,
      maxX: 10,
      minY: 0,
      maxY: 10,
      getInitialValue: Fun.constant({ x: 3, y: 7 })
    }));

    it('TINYMCE-15088: exposes the x axis as the value and has no orientation', () => {
      const component = hook.component();
      const spectrum = getSpectrum(component);
      assert.equal(Attribute.get(spectrum, 'role'), 'slider');
      assert.isFalse(Attribute.has(spectrum, 'aria-orientation'));
      assertAriaValues(component, { min: '0', max: '10', now: '3' });

      Slider.setValue(component, { x: 5, y: 1 });
      assertAriaValues(component, { min: '0', max: '10', now: '5' });
    });

    it('TINYMCE-15088: keeps the value within the range when a key moves the slider past its end', async () => {
      const component = hook.component();
      Slider.setValue(component, { x: 10, y: 5 });
      await pFocusAndPress(component, Keys.right());
      assertAriaValues(component, { min: '0', max: '10', now: '10' });

      Slider.setValue(component, { x: 0, y: 5 });
      await pFocusAndPress(component, Keys.left());
      assertAriaValues(component, { min: '0', max: '10', now: '0' });
    });
  });
});

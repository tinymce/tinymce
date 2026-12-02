import { type ColourTypes, HexColour, HsvColour, RgbaColour, Transformations } from '@ephox/acid';
import {
  AddEventsBehaviour, type AlloyComponent, AlloyEvents, Behaviour, Composing, Keying, Memento, type RawDomSchema,
  type SimulatedEvent, Sketcher, Slider
} from '@ephox/alloy';
import { FieldSchema } from '@ephox/boulder';
import { Arr, Cell, Fun } from '@ephox/katamari';
import { Attribute, SelectorFind } from '@ephox/sugar';

import * as ColourEvents from './ColourEvents';
import * as HueSlider from './components/HueSlider';
import * as RgbForm from './components/RgbForm';
import * as SaturationBrightnessPalette from './components/SaturationBrightnessPalette';
import type { Untranslated } from './I18n';

export interface ColourPickerDetail extends Sketcher.SingleSketchDetail {
  readonly dom: RawDomSchema;
  readonly onValidHex: (component: AlloyComponent) => void;
  readonly onInvalidHex: (component: AlloyComponent) => void;
}

export interface ColourPickerSpec extends Sketcher.SingleSketchSpec {
  readonly dom: RawDomSchema;
  readonly onValidHex?: (component: AlloyComponent) => void;
  readonly onInvalidHex?: (component: AlloyComponent) => void;
}

export interface ColourPickerSketcher extends Sketcher.SingleSketch<ColourPickerSpec> {
}

const makeFactory = (
  translate: (key: Untranslated) => string,
  getClass: (key: string) => string,
  tooltipConfig: RgbForm.RGBTooltipGetConfig,
  makeIcon: RgbForm.RgbIconCreation
): ColourPickerSketcher => {
  const factory = (detail: ColourPickerDetail) => {
    const rgbForm = RgbForm.rgbFormFactory(translate, getClass, detail.onValidHex, detail.onInvalidHex, tooltipConfig, makeIcon);
    const sbPalette = SaturationBrightnessPalette.paletteFactory(translate, getClass);

    const hueSliderToDegrees = (hue: number): number => 360 - hue;
    const hueDegreesToSlider = (hue: number): number => 360 - hue;

    const state = {
      paletteRgba: Cell(RgbaColour.red),
      paletteHue: Cell(0)
    };
    const ariaInitialised = Cell(false);

    const memSlider = Memento.record(
      HueSlider.sliderFactory(translate, getClass)
    );

    const memPalette = Memento.record(
      sbPalette.sketch({})
    );
    const memRgb = Memento.record(
      rgbForm.sketch({})
    );

    const updatePalette = (anyInSystem: AlloyComponent, _hex: ColourTypes.Hex, hue: number) => {
      memPalette.getOpt(anyInSystem).each((palette) => {
        sbPalette.setHue(palette, hue);
      });
    };

    const updateFields = (anyInSystem: AlloyComponent, hex: ColourTypes.Hex) => {
      memRgb.getOpt(anyInSystem).each((form) => {
        rgbForm.updateHex(form, hex);
      });
    };

    const updateSlider = (anyInSystem: AlloyComponent, _hex: ColourTypes.Hex, hue: number) => {
      memSlider.getOpt(anyInSystem).each((slider) => {
        Slider.setValue(slider, hueDegreesToSlider(hue));
      });
    };

    const updatePaletteThumb = (anyInSystem: AlloyComponent, hex: ColourTypes.Hex) => {
      memPalette.getOpt(anyInSystem).each((palette) => {
        sbPalette.setThumb(palette, hex);
      });
    };

    const updateState = (hex: ColourTypes.Hex, hue: number) => {
      const rgba = RgbaColour.fromHex(hex);
      state.paletteRgba.set(rgba);
      state.paletteHue.set(hue);
    };

    const setAriaValueText = (slider: AlloyComponent, text: string) => {
      SelectorFind.child(slider.element, '[role="slider"]').each((spectrum) => {
        Attribute.set(spectrum, 'aria-valuetext', text);
      });
    };

    const updateAria = (anyInSystem: AlloyComponent, hex: ColourTypes.Hex, hsv: ColourTypes.Hsv) => {
      ariaInitialised.set(true);
      const colour = '#' + HexColour.fromRgba(RgbaColour.fromHex(hex)).value;
      memSlider.getOpt(anyInSystem).each((slider) => {
        setAriaValueText(slider, translate([ '{0} degrees, Color {1}', Math.round(hsv.hue), colour ]));
      });
      memPalette.getOpt(anyInSystem).each((palette) => {
        setAriaValueText(palette, translate([ 'Saturation {0}%, Brightness {1}%, Color {2}', Math.round(hsv.saturation), Math.round(hsv.value), colour ]));
      });
    };

    const runUpdates = (anyInSystem: AlloyComponent, hex: ColourTypes.Hex, hsv: ColourTypes.Hsv, updates: ((anyInSystem: AlloyComponent, hex: ColourTypes.Hex, hue: number) => void)[]) => {
      updateState(hex, hsv.hue);
      Arr.each(updates, (update) => {
        update(anyInSystem, hex, hsv.hue);
      });
      updateAria(anyInSystem, hex, hsv);
    };

    const onPaletteUpdate = () => {
      const updates = [ updateFields ];
      return (form: AlloyComponent, simulatedEvent: SimulatedEvent<ColourEvents.PaletteUpdateEvent>) => {
        const value = simulatedEvent.event.value;
        const oldHue = state.paletteHue.get();
        const newHsv = HsvColour.hsvColour(oldHue, value.x, (100 - value.y));
        const newHex = Transformations.hsvToHex(newHsv);

        runUpdates(form, newHex, newHsv, updates);
      };
    };

    const onSliderUpdate = () => {
      const updates = [ updatePalette, updateFields ];
      return (form: AlloyComponent, simulatedEvent: SimulatedEvent<ColourEvents.SliderUpdateEvent>) => {
        const hue = hueSliderToDegrees(simulatedEvent.event.value);
        const oldRgb = state.paletteRgba.get();
        const oldHsv = HsvColour.fromRgb(oldRgb);
        const newHsv = HsvColour.hsvColour(hue, oldHsv.saturation, oldHsv.value);
        const newHex = Transformations.hsvToHex(newHsv);

        runUpdates(form, newHex, newHsv, updates);
      };
    };

    const onFieldsUpdate = () => {
      const updates = [ updatePalette, updateSlider, updatePaletteThumb ];
      return (form: AlloyComponent, simulatedEvent: SimulatedEvent<ColourEvents.FieldsUpdateEvent>) => {
        const hex = simulatedEvent.event.hex;
        const hsv = Transformations.hexToHsv(hex);

        runUpdates(form, hex, hsv, updates);
      };
    };

    return {
      uid: detail.uid,
      dom: detail.dom,
      components: [
        memPalette.asSpec(),
        memSlider.asSpec(),
        memRgb.asSpec()
      ],

      behaviours: Behaviour.derive([
        AddEventsBehaviour.config('colour-picker-events', [
          AlloyEvents.runOnAttached((comp) => {
            if (!ariaInitialised.get()) {
              const initialHsv = HsvColour.hsvColour(hueSliderToDegrees(0), 0, 100);
              updateAria(comp, Transformations.hsvToHex(initialHsv), initialHsv);
            }
          }),
          AlloyEvents.run(ColourEvents.fieldsUpdate, onFieldsUpdate()),
          AlloyEvents.run(ColourEvents.paletteUpdate, onPaletteUpdate()),
          AlloyEvents.run(ColourEvents.sliderUpdate, onSliderUpdate())
        ]),
        Composing.config({
          find: (comp) => memRgb.getOpt(comp)
        }),
        Keying.config({
          mode: 'acyclic'
        })
      ])
    };
  };

  const colourPickerSketcher = Sketcher.single({
    name: 'ColourPicker',
    configFields: [
      FieldSchema.required('dom'),
      FieldSchema.defaulted('onValidHex', Fun.noop),
      FieldSchema.defaulted('onInvalidHex', Fun.noop)
    ],
    factory
  }) as ColourPickerSketcher;

  return colourPickerSketcher;
};

export {
  makeFactory
};

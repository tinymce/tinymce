import { type AlloyComponent, AlloyTriggers, Behaviour, Focusing, type SketchSpec, Slider } from '@ephox/alloy';
import { Fun } from '@ephox/katamari';

import { sliderUpdate } from '../ColourEvents';

const sliderFactory = (translate: (key: string) => string, getClass: (key: string) => string): SketchSpec => {
  const spectrum = Slider.parts.spectrum({
    dom: {
      tag: 'div',
      classes: [ getClass('hue-slider-spectrum') ],
      attributes: {
        'aria-label': translate('aria.color.hue')
      }
    }
  });

  const thumb = Slider.parts.thumb({
    dom: {
      tag: 'div',
      classes: [ getClass('hue-slider-thumb') ],
      attributes: {
        role: 'presentation'
      }
    }
  });

  return Slider.sketch({
    dom: {
      tag: 'div',
      classes: [ getClass('hue-slider') ],
      attributes: {
        role: 'presentation'
      }
    },
    rounded: false,
    model: {
      mode: 'y',
      minY: 0,
      maxY: 360,
      getInitialValue: Fun.constant(0)
    },
    components: [
      spectrum,
      thumb
    ],
    sliderBehaviours: Behaviour.derive([
      Focusing.config({ })
    ]),

    onChange: (slider: AlloyComponent, _thumb: any, value: any) => {
      AlloyTriggers.emitWith(slider, sliderUpdate, {
        value
      });
    }
  });
};

export {
  sliderFactory
};

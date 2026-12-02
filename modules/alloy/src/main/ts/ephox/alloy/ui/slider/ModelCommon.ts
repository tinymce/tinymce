import { Fun, Num, Optional } from '@ephox/katamari';
import { SugarPosition } from '@ephox/sugar';

import type { NativeSimulatedEvent } from '../../events/SimulatedEvent';
import type { SliderAriaValues } from '../types/SliderTypes';

const _sliderChangeEvent = 'slider.change.value';
const sliderChangeEvent = Fun.constant(_sliderChangeEvent);

const isTouchEvent = (evt: MouseEvent | TouchEvent): evt is TouchEvent => evt.type.indexOf('touch') !== -1;

const getEventSource = (simulatedEvent: NativeSimulatedEvent<MouseEvent | TouchEvent>): Optional<SugarPosition> => {
  const evt = simulatedEvent.event.raw;
  if (isTouchEvent(evt)) {
    const touchEvent = evt;
    return touchEvent.touches !== undefined && touchEvent.touches.length === 1 ?
      Optional.some(touchEvent.touches[0]).map((t: Touch) => SugarPosition(t.clientX, t.clientY)) : Optional.none();
  } else {
    const mouseEvent = evt;
    return mouseEvent.clientX !== undefined ? Optional.some(mouseEvent).map((me) => SugarPosition(me.clientX, me.clientY)) : Optional.none();
  }
};

const getAriaValues = (min: number, max: number, value: number): SliderAriaValues => ({
  min,
  max,
  now: Num.clamp(value, min, max)
});

export {
  sliderChangeEvent,
  getEventSource,
  getAriaValues
};

import { Optional } from '@ephox/katamari';
import type { SugarElement } from '@ephox/sugar';

import * as FocusManagers from './FocusManagers';
import { FocusInsideModes, type GeneralKeyingConfig } from './KeyingModeTypes';
import * as KeyMatch from './KeyMatch';
import * as KeyRules from './KeyRules';
import * as Keys from './Keys';
import * as TooltipClosing from './TooltipClosing';

type GetRulesFunc<C> = (component: SugarElement<HTMLElement>, event: KeyboardEvent, keyingConfig: C) => Array<KeyRules.KeyRule<C>>;

export interface KeyingType {
  readonly handleKeyup: (component: SugarElement<HTMLElement>, event: KeyboardEvent) => void;
  readonly handleKeydown: (component: SugarElement<HTMLElement>, event: KeyboardEvent) => void;
  readonly handleFocus: (component: SugarElement<HTMLElement>, event: FocusEvent) => void;
}

export interface Handlers {
  readonly keydown: (event: KeyboardEvent) => void;
  readonly keyup: (event: KeyboardEvent) => void;
  readonly focus: (event: FocusEvent) => void;
}

const typical = <C extends GeneralKeyingConfig>(
  config: any,
  getKeydownRules: (comp: SugarElement<HTMLElement>, se: KeyboardEvent, keyingConfig: C) => Array<KeyRules.KeyRule<C>>,
  getKeyupRules: (comp: SugarElement<HTMLElement>, se: KeyboardEvent, keyingConfig: C) => Array<KeyRules.KeyRule<C>>,
  optFocusIn: (keyingConfig: C) => Optional<(comp: SugarElement<HTMLElement>, keyingConfig: C) => void>): KeyingType => {

  const keyingConfig: C = {
    ...config,
    focusManager: FocusManagers.dom(),
    focusInside: FocusInsideModes.OnFocusMode,
    focusIn: optFocusIn
  };

  const processKey = (component: SugarElement<HTMLElement>, event: KeyboardEvent, getRules: GetRulesFunc<C>): Optional<boolean> => {
    const rules = getRules(component, event, keyingConfig);
    return KeyRules.choose(rules, event).bind((rule) => rule(component, event, keyingConfig));
  };

  // Escape is handled on keydown only. Whoever already handled it (a keying listener that closed a tooltip or
  // navigated, or any other handler, e.g. a Radix layer that dismissed itself) calls preventDefault, so the keying
  // listeners that see it afterwards skip it. They leave its propagation to the handler that prevented it.
  const handleEscape = (component: SugarElement<HTMLElement>, event: KeyboardEvent): Optional<boolean> => {
    if (event.defaultPrevented) {
      return Optional.none();
    } else if (event.repeat || TooltipClosing.closeAllTooltips()) {
      return Optional.some(true);
    } else {
      return processKey(component, event, getKeydownRules);
    }
  };

  const handleKeydown = (component: SugarElement<HTMLElement>, event: KeyboardEvent) =>
    (KeyMatch.inSet(Keys.ESCAPE)(event) ? handleEscape(component, event) : processKey(component, event, getKeydownRules)).each(
      (_) => {
        // Prevent the browser's default handler when the event is already handled
        event.preventDefault();
        event.stopPropagation();
      }
    );

  const handleKeyup = (component: SugarElement<HTMLElement>, event: KeyboardEvent) =>
    processKey(component, event, getKeyupRules).each(() => {
      // Prevent the browser's default handler when the event is already handled
      event.preventDefault();
      event.stopPropagation();
    });

  const handleFocus = (component: SugarElement<HTMLElement>, event: FocusEvent) => {
    optFocusIn(keyingConfig).each((focusIn) => {
      focusIn(component, keyingConfig);
      event.preventDefault();
      event.stopPropagation();
    });
  };

  return {
    handleKeydown,
    handleKeyup,
    handleFocus
  };
};

export {
  typical
};

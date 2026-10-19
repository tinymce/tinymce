import { AddEventsBehaviour, type AlloyComponent, AlloyEvents, type Behaviour, NativeEvents } from '@ephox/alloy';
import { Cell, Obj, Optional, Singleton, Num } from '@ephox/katamari';
import { Class, Compare, Css, type EventArgs, SelectorExists, type SugarElement, WindowVisualViewport } from '@ephox/sugar';

import * as Calculations from './Calculations';
import * as Styles from './Styles';
import type { Boundaries, CssPosition, Position, Shift, SidebarDraggingConfig } from './Types';

const DRAGGING_CLASS = 'tox-floating-sidebar--dragging';

const setupSidebarDragging = (config: SidebarDraggingConfig): Behaviour.NamedConfiguredBehaviour<any, any> => {
  const shift = Cell<Shift>({ x: 0, y: 0 });
  const position = Cell<CssPosition | Position>(config.initialPosition);
  const isDragging = Cell<boolean>(false);
  const dragStartElement = Singleton.value<SugarElement<HTMLElement>>();
  const lastMousePosition = Cell<Position>({ x: 0, y: 0 });
  const boundaries = Cell<Boundaries>({ x: { min: 0, max: 0 }, y: { min: 0, max: 0 }});
  const appliedStyles = Cell<Record<string, string>>({});

  const getViewport = config.getViewport ?? WindowVisualViewport.getBounds;

  const applyStyles = (component: AlloyComponent): void => {
    const styles = Styles.getPositioningStyles(shift.get(), position.get(), config.origin, config.allowedOverflow, isDragging.get(), Optional.from(config.declaredSize));
    const cleared = Obj.map(appliedStyles.get(), () => Optional.none<string>());
    const applied = Obj.map(styles, (value) => Optional.some(value));
    Css.setOptions(component.element, { ...cleared, ...applied });
    isDragging.get() ? Class.add(component.element, DRAGGING_CLASS) : Class.remove(component.element, DRAGGING_CLASS);
    appliedStyles.set(styles);
  };

  const stopDragging = (component: AlloyComponent): void => {
    isDragging.set(false);
    config.onDragEnd?.();
    shift.set({ x: 0, y: 0 });
    const rect = component.element.dom.getBoundingClientRect();
    const viewport = getViewport();
    position.set(Calculations.position(rect, viewport, config.origin));
    applyStyles(component);
  };

  return AddEventsBehaviour.config('floating-sidebar-drag', [
    AlloyEvents.runOnAttached((component) => applyStyles(component)),

    AlloyEvents.run<EventArgs<PointerEvent, HTMLElement>>(NativeEvents.pointerdown(), (component, simulatedEvent) => {
      const event = simulatedEvent.event;
      const isComponentRoot = (element: SugarElement<Node>) => Compare.eq(element, component.element);
      if (!SelectorExists.closest(event.target, config.handleSelector, isComponentRoot)) {
        return;
      }
      isDragging.set(true);
      config.onDragStart?.();
      dragStartElement.set(event.target);
      event.target.dom.setPointerCapture(event.raw.pointerId);
      const mousePosition = { x: Math.round(event.raw.clientX), y: Math.round(event.raw.clientY) };
      lastMousePosition.set(mousePosition);
      const draggableRect = component.element.dom.getBoundingClientRect();
      const allowedOverflowPixels = {
        horizontal: Math.round(draggableRect.width * config.allowedOverflow.horizontal),
        vertical: Math.round(draggableRect.height * config.allowedOverflow.vertical)
      };
      const viewport = getViewport();
      const constraints = {
        upperLeftCorner: { x: 0, y: 0 },
        bottomRightCorner: { x: viewport.width, y: viewport.height }
      };
      boundaries.set(Calculations.boundaries(draggableRect, mousePosition, constraints, allowedOverflowPixels));
      applyStyles(component);
    }),

    AlloyEvents.run<EventArgs<PointerEvent>>(NativeEvents.pointermove(), (component, simulatedEvent) => {
      if (isDragging.get()) {
        simulatedEvent.event.prevent(); // Prevents text selection while dragging on Safari
        const raw = simulatedEvent.event.raw;
        const currentPointerPosition = {
          x: Num.clamp(Math.round(raw.clientX), boundaries.get().x.min, boundaries.get().x.max),
          y: Num.clamp(Math.round(raw.clientY), boundaries.get().y.min, boundaries.get().y.max)
        };
        const { deltaX, deltaY } = Calculations.delta(lastMousePosition.get(), currentPointerPosition);
        lastMousePosition.set(currentPointerPosition);
        const { x, y } = shift.get();
        shift.set({ x: x + deltaX, y: y + deltaY });
        applyStyles(component);
      }
    }),

    AlloyEvents.run<EventArgs<PointerEvent, HTMLElement>>(NativeEvents.pointerup(), (component, simulatedEvent) => {
      if (isDragging.get()) {
        dragStartElement.get().each((element) => element.dom.releasePointerCapture(simulatedEvent.event.raw.pointerId));
        stopDragging(component);
      }
    }),

    /*
      This is a workaround for a chromium bug where lostpointercapture is fired without a preceding pointerup
      See: https://issues.chromium.org/issues/489633223
    */
    AlloyEvents.run<EventArgs<PointerEvent>>(NativeEvents.lostpointercapture(), (component) => {
      if (isDragging.get()) {
        stopDragging(component);
      }
    })
  ]);
};

export { setupSidebarDragging };

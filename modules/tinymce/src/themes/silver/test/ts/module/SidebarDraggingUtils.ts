import { UiFinder } from '@ephox/agar';
import { type AlloySpec, Attachment, Behaviour, Gui, GuiFactory } from '@ephox/alloy';
import { SugarBody, type SugarElement } from '@ephox/sugar';
import { expect } from 'chai';

import { setupSidebarDragging } from 'tinymce/themes/silver/ui/sidebar/dragging/SidebarDragging';
import type { SidebarDraggingConfig, Size } from 'tinymce/themes/silver/ui/sidebar/dragging/Types';

const handleAttribute = 'data-mce-floating-sidebar-handle';
const contentAttribute = 'data-test-draggable-content';

const handleHeight = 50;

const defaultConfig: SidebarDraggingConfig = {
  initialPosition: { x: '0px', y: '0px' },
  origin: 'top-left',
  allowedOverflow: { horizontal: 0, vertical: 0 },
  handleSelector: `[${handleAttribute}]`
};

interface DraggableParts {
  readonly draggableElement: SugarElement<HTMLElement>;
  readonly handle: SugarElement<HTMLElement>;
  readonly content: SugarElement<HTMLElement>;
}

const draggableSpec = (config: SidebarDraggingConfig, size: Size): AlloySpec => ({
  dom: {
    tag: 'div',
    styles: { position: 'fixed', width: `${size.width}px`, height: `${size.height}px` }
  },
  components: [
    {
      dom: {
        tag: 'div',
        styles: { 'width': '100%', 'height': `${handleHeight}px`, 'background-color': '#e8d96f' },
        attributes: { [handleAttribute]: 'true' }
      }
    },
    {
      dom: {
        tag: 'div',
        styles: { 'width': '100%', 'height': `${size.height - handleHeight}px`, 'background-color': '#fef68a' },
        attributes: { [contentAttribute]: 'true' }
      }
    }
  ],
  behaviours: Behaviour.derive([ setupSidebarDragging(config) ])
});

const pWithDraggable = async <T>(
  size: Size,
  props: Partial<SidebarDraggingConfig>,
  f: (parts: DraggableParts) => T | Promise<T>
): Promise<T> => {
  const config = { ...defaultConfig, ...props };

  const gui = Gui.create();
  Attachment.attachSystem(SugarBody.body(), gui);
  const component = GuiFactory.build(draggableSpec(config, size));
  gui.add(component);

  const find = (selector: string) => UiFinder.findIn<HTMLElement>(component.element, selector).getOrDie();

  try {
    return await f({
      draggableElement: component.element,
      handle: find(`[${handleAttribute}]`),
      content: find(`[${contentAttribute}]`)
    });
  } finally {
    gui.remove(component);
    Attachment.detachSystem(gui);
  }
};

const assertMinViewport = (minWidth: number, minHeight: number): void => {
  const { innerWidth, innerHeight } = window;
  const message = `This test needs a browser window of at least ${minWidth}x${minHeight}px, but got ${innerWidth}x${innerHeight}px. Resize the runner window and try again.`;
  expect(innerWidth, message).to.be.at.least(minWidth);
  expect(innerHeight, message).to.be.at.least(minHeight);
};

const assertPosition = (element: SugarElement<HTMLElement>, position: { top: number; left: number }): void => {
  const rect = element.dom.getBoundingClientRect();
  expect(rect.top).to.equal(position.top);
  expect(rect.left).to.equal(position.left);
};

export {
  assertPosition,
  assertMinViewport,
  pWithDraggable
};

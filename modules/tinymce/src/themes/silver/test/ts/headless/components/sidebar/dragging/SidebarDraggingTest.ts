import { Pointer, UiFinder } from '@ephox/agar';
import { Behaviour, GuiFactory } from '@ephox/alloy';
import { context, describe, it } from '@ephox/bedrock-client';
import { Arr, Fun } from '@ephox/katamari';
import { Css, type SugarElement } from '@ephox/sugar';
import { expect } from 'chai';

import { setupSidebarDragging } from 'tinymce/themes/silver/ui/sidebar/dragging/SidebarDragging';

import * as GuiSetup from '../../../../module/GuiSetup';
import { assertPosition, assertMinViewport, pWithDraggable } from '../../../../module/SidebarDraggingUtils';

describe('headless.tinymce.themes.silver.components.sidebar.dragging.SidebarDraggingTest', () => {
  const dragTo = async (element: SugarElement<HTMLElement>, where: { top: number; left: number }): Promise<void> => {
    const rect = element.dom.getBoundingClientRect();
    await Pointer.pWithMockPointerCapture(element, {}, () => {
      Pointer.pointerDown(element);
      Pointer.pointerMoveBy(element, where.left - rect.left, where.top - rect.top);
      Pointer.pointerUp(element);
    });
  };

  const pTestDraggableByHandle = async (origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right') => {
    assertMinViewport(500, 500);
    await pWithDraggable({ width: 250, height: 300 }, { origin }, async ({ handle, draggableElement }) => {
      await dragTo(handle, { top: 50, left: 50 });
      assertPosition(draggableElement, { top: 50, left: 50 });
    });
  };

  it('TINY-12875: Should be draggable by handle, origin top-left', async () => {
    await pTestDraggableByHandle('top-left');
  });

  it('TINY-12875: Should be draggable by handle, origin top-right', async () => {
    await pTestDraggableByHandle('top-right');
  });

  it('TINY-12875: Should be draggable by handle, origin bottom-left', async () => {
    await pTestDraggableByHandle('bottom-left');
  });

  it('TINY-12875: Should be draggable by handle, origin bottom-right', async () => {
    await pTestDraggableByHandle('bottom-right');
  });

  it('TINY-12875: Should only be draggable by handle', async () => {
    assertMinViewport(500, 500);
    await pWithDraggable({ width: 250, height: 300 }, {}, async ({ content, draggableElement }) => {
      await dragTo(content, { top: 50, left: 50 });
      assertPosition(draggableElement, { top: 0, left: 0 });
    });
  });

  it('TINY-12875: Should not exceed boundaries', async () => {
    const viewportWidth = 900;
    const viewportHeight = 700;
    const elementWidth = 300;
    const elementHeight = 250;
    const getViewport = Fun.constant({ width: viewportWidth, height: viewportHeight });

    assertMinViewport(viewportWidth, viewportHeight);
    await pWithDraggable({ width: elementWidth, height: elementHeight }, { getViewport }, async ({ handle, draggableElement }) => {
      // Left boundary
      await dragTo(handle, { top: 0, left: -100 });
      assertPosition(draggableElement, { top: 0, left: 0 });

      // Right boundary
      await dragTo(handle, { top: 0, left: viewportWidth + 100 });
      assertPosition(draggableElement, { top: 0, left: viewportWidth - elementWidth });

      // Top boundary
      await dragTo(handle, { top: -100, left: 0 });
      assertPosition(draggableElement, { top: 0, left: 0 });

      // Bottom boundary
      await dragTo(handle, { top: viewportHeight + 100, left: 0 });
      assertPosition(draggableElement, { top: viewportHeight - elementHeight, left: 0 });
    });
  });

  it('TINY-13520: Should exceed boundaries by allowed overflow amount', async () => {
    const viewportWidth = 900;
    const viewportHeight = 700;
    const elementWidth = 300;
    const elementHeight = 250;
    const allowedOverflow = { horizontal: 0.25, vertical: 0.2 };
    const getViewport = Fun.constant({ width: viewportWidth, height: viewportHeight });

    assertMinViewport(viewportWidth, viewportHeight);
    await pWithDraggable({ width: elementWidth, height: elementHeight }, { getViewport, allowedOverflow }, async ({ handle, draggableElement }) => {
      // Left boundary
      await dragTo(handle, { top: 0, left: -100 });
      assertPosition(draggableElement, { top: 0, left: -1 * allowedOverflow.horizontal * elementWidth });
      await dragTo(handle, { top: 0, left: 0 }); // Reset position

      // Right boundary
      await dragTo(handle, { top: 0, left: viewportWidth + 100 });
      assertPosition(draggableElement, { top: 0, left: viewportWidth - elementWidth + (allowedOverflow.horizontal * elementWidth) });
      await dragTo(handle, { top: 0, left: 0 }); // Reset position

      // Bottom boundary
      await dragTo(handle, { top: viewportHeight + 100, left: 0 });
      assertPosition(draggableElement, { top: viewportHeight - elementHeight + (allowedOverflow.vertical * elementHeight), left: 0 });
      await dragTo(handle, { top: 0, left: 0 }); // Reset position

      // Top boundary
      await dragTo(handle, { top: -100, left: 0 });
      assertPosition(draggableElement, { top: -1 * allowedOverflow.vertical * elementHeight, left: 0 });
    });
  });

  it('TINY-12875: Should not exceed boundaries while dragging', async () => {
    const viewportWidth = 900;
    const viewportHeight = 700;
    const elementWidth = 300;
    const elementHeight = 250;
    const getViewport = Fun.constant({ width: viewportWidth, height: viewportHeight });

    assertMinViewport(viewportWidth, viewportHeight);
    await pWithDraggable({ width: elementWidth, height: elementHeight }, { getViewport }, async ({ handle, draggableElement }) => {
      await Pointer.pWithMockPointerCapture(handle, {}, async () => {
        // Start dragging
        Pointer.pointerDown(handle);

        // Left boundary
        Pointer.pointerMoveBy(handle, -100, 0);
        assertPosition(draggableElement, { top: 0, left: 0 });

        // Right boundary
        Pointer.pointerMoveBy(handle, viewportWidth + 100, 0);
        assertPosition(draggableElement, { top: 0, left: viewportWidth - elementWidth });
        Pointer.pointerMoveBy(handle, -1 * (viewportWidth - elementWidth), 0); // Reset position

        // Top boundary
        Pointer.pointerMoveBy(handle, 0, -100);
        assertPosition(draggableElement, { top: 0, left: 0 });

        // Bottom boundary
        Pointer.pointerMoveBy(handle, 0, viewportHeight + 100);
        assertPosition(draggableElement, { top: viewportHeight - elementHeight, left: 0 });
      });
    });
  });

  it('TINY-13520: Should exceed boundaries by allowed overflow amount while dragging', async () => {
    const viewportWidth = 900;
    const viewportHeight = 700;
    const elementWidth = 300;
    const elementHeight = 250;
    const allowedOverflow = { horizontal: 0.25, vertical: 0.2 };
    const getViewport = Fun.constant({ width: viewportWidth, height: viewportHeight });

    assertMinViewport(viewportWidth, viewportHeight);
    await pWithDraggable({ width: elementWidth, height: elementHeight }, { getViewport, allowedOverflow }, async ({ handle, draggableElement }) => {
      await Pointer.pWithMockPointerCapture(handle, {}, async () => {
        // Start dragging
        Pointer.pointerDown(handle);

        // Left boundary
        Pointer.pointerMoveBy(handle, -100, 0);
        assertPosition(draggableElement, { top: 0, left: -1 * allowedOverflow.horizontal * elementWidth });
        Pointer.pointerMoveBy(handle, allowedOverflow.horizontal * elementWidth, 0); // Reset position

        // Right boundary
        Pointer.pointerMoveBy(handle, viewportWidth + 100, 0);
        assertPosition(draggableElement, { top: 0, left: viewportWidth - elementWidth + (allowedOverflow.horizontal * elementWidth) });
        Pointer.pointerMoveBy(handle, -1 * (viewportWidth - elementWidth + (allowedOverflow.horizontal * elementWidth)), 0); // Reset position

        // Top boundary
        Pointer.pointerMoveBy(handle, 0, -100);
        assertPosition(draggableElement, { top: -1 * allowedOverflow.vertical * elementHeight, left: 0 });
        Pointer.pointerMoveBy(handle, 0, allowedOverflow.vertical * elementHeight); // Reset position

        // Bottom boundary
        Pointer.pointerMoveBy(handle, 0, viewportHeight + 100);
        assertPosition(draggableElement, { top: viewportHeight - elementHeight + (allowedOverflow.vertical * elementHeight), left: 0 });
      });
    });
  });

  const testCssPositionFormula = async (params: {
    origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    formula: { top?: string; right?: string; bottom?: string; left?: string };
    allowedOverflow?: { vertical: number; horizontal: number };
  }) => {
    const elementWidth = 200;
    const elementHeight = 250;
    const declaredSize = { width: `var(--draggable-width)`, height: `var(--draggable-height)` };
    const initialPosition = { x: '50px', y: '100px' };
    const allowedOverflow = params.allowedOverflow ?? { vertical: 0, horizontal: 0 };
    const normalize = (value: string | undefined) => value?.replace(/\s/g, '');

    await pWithDraggable({ width: elementWidth, height: elementHeight }, { origin: params.origin, declaredSize, initialPosition, allowedOverflow }, async ({ draggableElement }) => {
      Arr.each([ 'top', 'right', 'bottom', 'left' ] as const, (property) => {
        const actual = normalize(Css.getRaw(draggableElement, property).getOrUndefined());
        expect(actual, property).to.equal(normalize(params.formula[property]));
      });
    });
  };

  it('TINY-13109: Should stay within the viewport on window resize, origin top-left', async () => {
    await testCssPositionFormula({
      origin: 'top-left',
      formula: {
        top: 'min( 100px, calc( 100% - var(--draggable-height) ) )',
        left: 'min( 50px, calc( 100% - var(--draggable-width) ) )'
      }
    });
  });

  it('TINY-13109: Should stay within the viewport on window resize, origin top-right', async () => {
    await testCssPositionFormula({
      origin: 'top-right',
      formula: {
        top: 'min( 100px, calc( 100% - var(--draggable-height) ) )',
        right: 'min( 50px, calc( 100% - var(--draggable-width) ) )'
      }
    });
  });

  it('TINY-13109: Should stay within the viewport on window resize, origin bottom-left', async () => {
    await testCssPositionFormula({
      origin: 'bottom-left',
      formula: {
        bottom: 'min( 100px, calc( 100% - var(--draggable-height) ) )',
        left: 'min( 50px, calc( 100% - var(--draggable-width) ) )'
      }
    });
  });

  it('TINY-13109: Should stay within the viewport on window resize, origin bottom-right', async () => {
    await testCssPositionFormula({
      origin: 'bottom-right',
      formula: {
        bottom: 'min( 100px, calc( 100% - var(--draggable-height) ) )',
        right: 'min( 50px, calc( 100% - var(--draggable-width) ) )'
      }
    });
  });

  it('TINY-13520: Should stay within the viewport on window resize with allowed overflow, origin top-left', async () => {
    await testCssPositionFormula({
      origin: 'top-left',
      allowedOverflow: { horizontal: 0.25, vertical: 0.2 },
      formula: {
        top: 'min( 100px, calc( 100% - var(--draggable-height) * 0.80 ) )',
        left: 'min( 50px, calc( 100% - var(--draggable-width) * 0.75 ) )'
      }
    });
  });

  it('TINY-13520: Should stay within the viewport on window resize with allowed overflow, origin top-right', async () => {
    await testCssPositionFormula({
      origin: 'top-right',
      allowedOverflow: { horizontal: 0.25, vertical: 0.2 },
      formula: {
        top: 'min( 100px, calc( 100% - var(--draggable-height) * 0.80 ) )',
        right: 'min( 50px, calc( 100% - var(--draggable-width) * 0.75 ) )'
      }
    });
  });

  it('TINY-13520: Should stay within the viewport on window resize with allowed overflow, origin bottom-left', async () => {
    await testCssPositionFormula({
      origin: 'bottom-left',
      allowedOverflow: { horizontal: 0.25, vertical: 0.2 },
      formula: {
        bottom: 'min( 100px, calc( 100% - var(--draggable-height) * 0.80 ) )',
        left: 'min( 50px, calc( 100% - var(--draggable-width) * 0.75 ) )'
      }
    });
  });

  it('TINY-13520: Should stay within the viewport on window resize with allowed overflow, origin bottom-right', async () => {
    await testCssPositionFormula({
      origin: 'bottom-right',
      allowedOverflow: { horizontal: 0.25, vertical: 0.2 },
      formula: {
        bottom: 'min( 100px, calc( 100% - var(--draggable-height) * 0.80 ) )',
        right: 'min( 50px, calc( 100% - var(--draggable-width) * 0.75 ) )'
      }
    });
  });

  it('TINY-12875: Should clamp mouse position outside of viewport in x axis', async () => {
    assertMinViewport(500, 500);
    const elementWidth = 300;
    const elementHeight = 250;

    await pWithDraggable({ width: elementWidth, height: elementHeight }, {}, async ({ handle, draggableElement }) => {
      await Pointer.pWithMockPointerCapture(handle, {}, async () => {
        // Start dragging
        Pointer.pointerDown(handle, { dx: 30, dy: 30 });

        Pointer.pointerMove(handle, { dx: -50, dy: -50 });
        // We should be on the top left boundary now
        assertPosition(draggableElement, { top: 0, left: 0 });

        // Move to the starting point in x axis
        Pointer.pointerMove(handle, { dx: 30, dy: -50 });
        assertPosition(draggableElement, { top: 0, left: 0 }); // Still on the left boundary

        // Move further than the start dragging point
        Pointer.pointerMove(handle, { dx: 100, dy: -50 });
        assertPosition(draggableElement, { top: 0, left: 70 }); // We should move 70px to the right now
      });
    });
  });

  it('TINY-12875: Should clamp mouse position outside of viewport in y axis', async () => {
    assertMinViewport(500, 500);
    const elementWidth = 300;
    const elementHeight = 250;

    await pWithDraggable({ width: elementWidth, height: elementHeight }, {}, async ({ handle, draggableElement }) => {
      await Pointer.pWithMockPointerCapture(handle, {}, async () => {
        // Start dragging
        Pointer.pointerDown(handle, { dx: 30, dy: 30 });

        Pointer.pointerMove(handle, { dx: -50, dy: -50 });
        // We should be on the top left boundary now
        assertPosition(draggableElement, { top: 0, left: 0 });

        // Move to the starting point in y axis
        Pointer.pointerMove(handle, { dx: -50, dy: 30 });
        assertPosition(draggableElement, { top: 0, left: 0 }); // Still on the top left boundary

        // Move further than the start dragging point
        Pointer.pointerMove(handle, { dx: -50, dy: 100 });
        assertPosition(draggableElement, { top: 70, left: 0 }); // We should move 70px down now
      });
    });
  });

  context('TINY-13102: Should allow button inside draggable element to be clicked', () => {
    const buttonAttribute = 'data-test-draggable-button';
    const handleAttribute = 'data-mce-dragging-handle';

    const hook = GuiSetup.bddSetup(() => GuiFactory.build({
      dom: {
        tag: 'div',
        styles: { position: 'fixed', width: '300px', height: '250px' }
      },
      components: [
        {
          dom: {
            tag: 'div',
            styles: { width: '100%', height: '50px' },
            attributes: { [handleAttribute]: 'true' }
          },
          components: [
            {
              dom: {
                tag: 'button',
                innerHtml: 'Button',
                attributes: { [buttonAttribute]: 'true' }
              }
            }
          ]
        }
      ],
      behaviours: Behaviour.derive([
        setupSidebarDragging({
          initialPosition: { x: '0px', y: '0px' },
          origin: 'top-left',
          allowedOverflow: { horizontal: 0, vertical: 0 },
          handleSelector: `[${handleAttribute}]`
        })
      ])
    }));

    it('TINY-13102: Should allow button inside draggable element to be clicked', async () => {
      // A captured pointer retargets the following click to the capturing element, so a button inside the handle would
      // never see its own click if we captured on the handle. Capture happens on the actual pointerdown target instead,
      // so a capture request on the button is how we assert the button stays clickable.
      const button = UiFinder.findIn<HTMLElement>(hook.component().element, `[${buttonAttribute}]`).getOrDie();
      let captured = false;

      await Pointer.pWithMockPointerCapture(button, { setPointerCapture: () => {
        captured = true;
      } }, () => {
        Pointer.pointerDown(button);
        Pointer.pointerUp(button);
      });

      expect(captured, 'Pointer capture should be requested on the button that received the pointerdown').to.equal(true);
    });
  });

  context('TINY-13548: Initial position', () => {
    const elementWidth = 250;
    const elementHeight = 300;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const testInitialPosition = async (params: {
      origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
      expectedPosition: { top: number; left: number };
    }) => {
      assertMinViewport(500, 500);
      await pWithDraggable({ width: elementWidth, height: elementHeight }, { origin: params.origin, initialPosition: { x: '50px', y: '50px' }}, ({ draggableElement }) => {
        assertPosition(draggableElement, params.expectedPosition);
      });
    };

    it('TINY-13548: Should have correct initial position, origin top-left', async () => {
      await testInitialPosition({
        origin: 'top-left',
        expectedPosition: { top: 50, left: 50 }
      });
    });

    it('TINY-13548: Should have correct initial position, origin top-right', async () => {
      await testInitialPosition({
        origin: 'top-right',
        expectedPosition: { top: 50, left: viewportWidth - 50 - elementWidth }
      });
    });

    it('TINY-13548: Should have correct initial position, origin bottom-left', async () => {
      await testInitialPosition({
        origin: 'bottom-left',
        expectedPosition: { top: viewportHeight - 50 - elementHeight, left: 50 }
      });
    });

    it('TINY-13548: Should have correct initial position, origin bottom-right', async () => {
      await testInitialPosition({
        origin: 'bottom-right',
        expectedPosition: { top: viewportHeight - 50 - elementHeight, left: viewportWidth - 50 - elementWidth }
      });
    });
  });

  describe('Drag state callbacks', () => {
    const size = { width: 250, height: 300 };

    it('TINY-13553: onDragStart callback is called when dragging begins', async () => {
      let dragStartCount = 0;

      await pWithDraggable(size, { onDragStart: () => dragStartCount++ }, async ({ handle }) => {
        await Pointer.pWithMockPointerCapture(handle, {}, () => {
          Pointer.pointerDown(handle);
          expect(dragStartCount).to.equal(1);
          Pointer.pointerUp(handle);
        });
      });
    });

    it('TINY-13553: onDragEnd callback is called when dragging ends via pointer up', async () => {
      let dragEndCount = 0;

      await pWithDraggable(size, { onDragEnd: () => dragEndCount++ }, async ({ handle }) => {
        await Pointer.pWithMockPointerCapture(handle, {}, () => {
          Pointer.pointerDown(handle);
          Pointer.pointerMoveBy(handle, 50, 50);
          Pointer.pointerUp(handle);
        });

        expect(dragEndCount).to.equal(1);
      });
    });

    it('TINY-13553: Both callbacks are called in a complete drag sequence', async () => {
      let dragStartCount = 0;
      let dragEndCount = 0;
      const props = { onDragStart: () => dragStartCount++, onDragEnd: () => dragEndCount++ };

      await pWithDraggable(size, props, async ({ handle }) => {
        await Pointer.pWithMockPointerCapture(handle, {}, () => {
          Pointer.pointerDown(handle);

          expect(dragStartCount).to.equal(1);
          expect(dragEndCount).to.equal(0);

          Pointer.pointerMoveBy(handle, 50, 50);
          Pointer.pointerUp(handle);
        });

        expect(dragStartCount).to.equal(1);
        expect(dragEndCount).to.equal(1);
      });
    });
  });
});

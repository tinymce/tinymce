import { type AlloyComponent, type Behaviour, Boxes, Channels, Docking, type DockingTypes, Focusing, Receiving } from '@ephox/alloy';
import { Arr, Optional, type Result, Singleton } from '@ephox/katamari';
import { Class, Classes, Compare, Css, Focus, Height, Scroll, SugarElement, SugarLocation, SugarNode, Traverse, Visibility, Width } from '@ephox/sugar';

import type Editor from 'tinymce/core/api/Editor';
import type { ScrollIntoViewEvent } from 'tinymce/core/api/EventTypes';
import Delay from 'tinymce/core/api/util/Delay';
import VK from 'tinymce/core/api/util/VK';

import * as Options from '../../api/Options';
import type { UiFactoryBackstageShared } from '../../backstage/Backstage';
import * as EditorChannels from '../../Channels';
import * as ScrollingContext from '../../modes/ScrollingContext';

const visibility = {
  fadeInClass: 'tox-editor-dock-fadein',
  fadeOutClass: 'tox-editor-dock-fadeout',
  transitionClass: 'tox-editor-dock-transition'
};

const editorStickyOnClass = 'tox-tinymce--toolbar-sticky-on';
const editorStickyOffClass = 'tox-tinymce--toolbar-sticky-off';
const navigationKeys = [ VK.UP, VK.DOWN, VK.LEFT, VK.RIGHT, VK.HOME, VK.END, VK.PAGE_UP, VK.PAGE_DOWN ];

const getCaretTop = (editor: Editor, range: Range, movedBack: boolean): Optional<number> => {
  // At a soft wrap the preceding character is on the previous line. When moving back
  // to the start of a line, measure the character we just crossed instead.
  const container = SugarElement.fromDom(range.startContainer);
  if (movedBack && SugarNode.isText(container) && range.startOffset < container.dom.length) {
    const next = range.cloneRange();
    next.setEnd(container.dom, range.startOffset + 1);
    const rect = next.getBoundingClientRect();
    if (rect.height > 0) {
      return Optional.some(rect.top);
    }
  }
  return Optional.from(editor.selection.getBoundingClientRect()).map((rect) => rect.top);
};

const revealCaret = (editor: Editor, header: SugarElement<HTMLElement>, range: Range, movedBack: boolean): void => {
  getCaretTop(editor, range, movedBack).each((top) => {
    // The caret is relative to the iframe viewport, while the header is in the host document.
    const caretTop = editor.getContentAreaContainer().getBoundingClientRect().top + top;
    const overlap = Math.ceil(header.dom.getBoundingClientRect().bottom - caretTop);
    if (overlap > 0) {
      ScrollingContext.detectWhenSplitUiMode(editor, header).fold(
        () => Scroll.by(0, -overlap, Traverse.owner(header)),
        ({ element }) => {
          element.dom.scrollTop -= overlap;
        }
      );
    }
  });
};

const scrollFromBehindHeader = (e: ScrollIntoViewEvent, containerHeader: SugarElement<HTMLElement>) => {
  const doc = Traverse.owner(containerHeader);
  const win = Traverse.defaultView(containerHeader);
  const viewHeight = win.dom.innerHeight;
  const scrollPos = Scroll.get(doc);

  const markerElement = SugarElement.fromDom(e.elm);
  const markerPos = Boxes.absolute(markerElement);
  const markerHeight = Height.get(markerElement);
  const markerTop = markerPos.y;
  const markerBottom = markerTop + markerHeight;

  const editorHeaderPos = SugarLocation.absolute(containerHeader);
  const editorHeaderHeight = Height.get(containerHeader);
  const editorHeaderTop = editorHeaderPos.top;
  const editorHeaderBottom = editorHeaderTop + editorHeaderHeight;

  // Check to see if the header is docked to the top/bottom of the page (eg is floating)
  const editorHeaderDockedAtTop = Math.abs(editorHeaderTop - scrollPos.top) < 2;
  const editorHeaderDockedAtBottom = Math.abs(editorHeaderBottom - (scrollPos.top + viewHeight)) < 2;

  // If the element is behind the header at the top of the page, then
  // scroll the element down by the header height
  if (editorHeaderDockedAtTop && markerTop < editorHeaderBottom) {
    Scroll.to(scrollPos.left, markerTop - editorHeaderHeight, doc);
    // If the element is behind the header at the bottom of the page, then
    // scroll the element up by the header height
  } else if (editorHeaderDockedAtBottom && markerBottom > editorHeaderTop) {
    const y = (markerTop - viewHeight) + markerHeight + editorHeaderHeight;
    Scroll.to(scrollPos.left, y, doc);
  }
};

const isDockedMode = (header: AlloyComponent, mode: 'top' | 'bottom') => Arr.contains(Docking.getModes(header), mode);

const getTopOffset = (editor: Editor, header: AlloyComponent): number =>
  isDockedMode(header, 'top') && !ScrollingContext.isFullscreen(editor) ? Options.getStickyToolbarOffset(editor) : 0;

const updateIframeContentFlow = (editor: Editor, header: AlloyComponent): void => {
  const getOccupiedHeight = (elm: SugarElement<HTMLElement>) => Height.getOuter(elm) +
      (parseInt(Css.get(elm, 'margin-top'), 10) || 0) +
      (parseInt(Css.get(elm, 'margin-bottom'), 10) || 0);

  const elm = header.element;
  Traverse.parentElement(elm).each((parentElem) => {
    const padding = 'padding-' + Docking.getModes(header)[0];

    if (Docking.isDocked(header)) {
      const parentWidth = Width.get(parentElem);
      Css.set(elm, 'width', parentWidth + 'px');
      // When the editor starts above the sticky offset, scrolling to the top of the page
      // cannot uncover the first line. Reserve the part of the offset that overlaps the editor.
      const offset = getTopOffset(editor, header);
      const gap = offset > 0 && ScrollingContext.detectWhenSplitUiMode(editor, elm).isNone()
        ? Math.max(0, offset - SugarLocation.absolute(parentElem).top)
        : 0;
      Css.set(parentElem, padding, (getOccupiedHeight(elm) + gap) + 'px');
    } else {
      Css.remove(elm, 'width');
      Css.remove(parentElem, padding);
    }
  });
};

const updateSinkVisibility = (sinkElem: SugarElement<HTMLElement>, visible: boolean): void => {
  if (visible) {
    Class.remove(sinkElem, visibility.fadeOutClass);
    Classes.add(sinkElem, [ visibility.transitionClass, visibility.fadeInClass ]);
  } else {
    Class.remove(sinkElem, visibility.fadeInClass);
    Classes.add(sinkElem, [ visibility.fadeOutClass, visibility.transitionClass ]);
  }
};

const updateEditorClasses = (editor: Editor, docked: boolean) => {
  const editorContainer = SugarElement.fromDom(editor.getContainer());
  if (docked) {
    Class.add(editorContainer, editorStickyOnClass);
    Class.remove(editorContainer, editorStickyOffClass);
  } else {
    Class.add(editorContainer, editorStickyOffClass);
    Class.remove(editorContainer, editorStickyOnClass);
  }
};

const restoreFocus = (headerElem: SugarElement, focusedElem: SugarElement) => {
  // When the header is hidden, then the element that was focused will be lost
  // so we need to restore it if nothing else has already been focused (eg anything other than the body)
  const ownerDoc = Traverse.owner(focusedElem);
  Focus.active(ownerDoc).filter((activeElm) =>
    // Don't try to refocus the same element
    !Compare.eq(focusedElem, activeElm)
  ).filter((activeElm) =>
    // Only attempt to refocus if the current focus is the body or is in the header element
    Compare.eq(activeElm, SugarElement.fromDom(ownerDoc.dom.body)) || Compare.contains(headerElem, activeElm)
  ).each(() => Focus.focus(focusedElem));
};

const findFocusedElem = (rootElm: SugarElement, lazySink: () => Result<AlloyComponent, Error>): Optional<SugarElement> =>
  // Check to see if an element is focused inside the header or inside the sink
  // and if so store the element so we can restore it later
  Focus.search(rootElm).orThunk(() => lazySink().toOptional().bind((sink) => Focus.search(sink.element)));

const setupCaretNavigation = (editor: Editor, lazyHeader: () => Optional<AlloyComponent>): void => {
  editor.on('keydown', (e) => {
    if (e.isDefaultPrevented() || !Arr.contains(navigationKeys, e.keyCode) || !isDocked(lazyHeader)) {
      return;
    }

    // Let the browser move the caret on each keydown, including key repeats.
    const previous = editor.selection.getRng().cloneRange();
    Delay.setEditorTimeout(editor, () => {
      const range = editor.selection.getRng();
      // Comparing the ends also recognizes a selection collapsing to its start.
      const movement = range.compareBoundaryPoints(range.END_TO_END, previous);
      if (!range.collapsed || (previous.collapsed && movement === 0)) {
        return;
      }

      lazyHeader().each((header) => {
        if (Docking.isDocked(header) && Visibility.isVisible(header.element)) {
          revealCaret(editor, header.element, range, movement < 0);
        }
      });
    });
  });
};

const setup = (editor: Editor, sharedBackstage: UiFactoryBackstageShared, lazyHeader: () => Optional<AlloyComponent>): void => {
  if (!editor.inline) {
    if (sharedBackstage.header.isPositionedAtTop()) {
      setupCaretNavigation(editor, lazyHeader);
    } else {
      // Reset docking when resizing moves the original bottom toolbar position.
      editor.on('ResizeEditor', () => {
        lazyHeader().each(Docking.reset);
      });
    }

    // No need to update the content flow in inline mode as the header always floats
    editor.on('ResizeWindow ResizeEditor', () => {
      lazyHeader().each((header) => updateIframeContentFlow(editor, header));
    });

    // Need to reset the docking position on skin loaded as the original position will have
    // changed due the skins styles being applied.
    // Note: Inline handles it's own skin loading, as it needs to do other initial positioning
    editor.on('SkinLoaded', () => {
      lazyHeader().each((comp) => {
        Docking.isDocked(comp) ? Docking.reset(comp) : Docking.refresh(comp);
      });
    });

    // Need to reset when we go fullscreen so that if the header is docked,
    // then it'll undock and viceversa
    editor.on('FullscreenStateChanged', () => {
      lazyHeader().each(Docking.reset);
    });
  }

  // If inline or sticky toolbars is enabled, then when scrolling into view we may still be
  // behind the editor header so we need to adjust the scroll position to account for that
  editor.on('AfterScrollIntoView', (e) => {
    lazyHeader().each((header) => {
      // We need to make sure the header docking has refreshed, otherwise if a large scroll occurred
      // the header may have gone off page and need to be docked before doing calculations
      Docking.refresh(header);

      // If the header element is still visible, then adjust the scroll position if required
      const headerElem = header.element;
      if (Visibility.isVisible(headerElem)) {
        scrollFromBehindHeader(e, headerElem);
      }
    });
  });

  // Update the editor classes once initial rendering has completed
  editor.on('PostRender', () => {
    updateEditorClasses(editor, false);
  });
};

const isDocked = (lazyHeader: () => Optional<AlloyComponent>): boolean => lazyHeader().map(Docking.isDocked).getOr(false);

const getIframeBehaviours = (editor: Editor) => [
  Receiving.config({
    channels: {
      [EditorChannels.toolbarHeightChange()]: {
        onReceive: (header) => updateIframeContentFlow(editor, header)
      }
    }
  })
];

const getBehaviours = (editor: Editor, sharedBackstage: UiFactoryBackstageShared): Behaviour.NamedConfiguredBehaviour<any, any, any>[] => {
  const focusedElm = Singleton.value<SugarElement>();
  const lazySink = sharedBackstage.getSink;

  const runOnSinkElement = (f: (sink: SugarElement) => void) => {
    lazySink().each((sink) => f(sink.element));
  };

  const onDockingSwitch = (comp: AlloyComponent) => {
    if (!editor.inline) {
      updateIframeContentFlow(editor, comp);
    }
    updateEditorClasses(editor, Docking.isDocked(comp));

    // TINY-9223: This will only reposition the popups in the same mothership as the StickyHeader
    // and its sink. If we need to reposition the popups in all motherships (in the two sink
    // model) then we'll need a reference to all motherships here.
    comp.getSystem().broadcastOn( [ Channels.repositionPopups() ], { });
    lazySink().each(
      (sink) => sink.getSystem().broadcastOn( [ Channels.repositionPopups() ], { })
    );
  };

  const additionalBehaviours = editor.inline ? [ ] : getIframeBehaviours(editor);

  return [
    Focusing.config({ }),
    Docking.config({
      contextual: {
        lazyContext: (comp) => {
          const headerHeight = Height.getOuter(comp.element);
          const container = editor.inline ? editor.getContentAreaContainer() : editor.getContainer();

          return Optional.from(container).map((c) => {
            const box = Boxes.box(SugarElement.fromDom(c));
            const optScrollingContext = ScrollingContext.detectWhenSplitUiMode(editor, comp.element);
            return optScrollingContext.fold(
              () => {
                // Force the header to hide before it overflows outside the container
                const boxHeight = box.height - headerHeight;
                const topBound = box.y + (isDockedMode(comp, 'top') ? 0 : headerHeight);
                return Boxes.bounds(box.x, topBound, box.width, boxHeight);
              },
              (scrollEnv) => {
                const constrainedBounds = Boxes.constrain(
                  box,
                  ScrollingContext.getBoundsFrom(scrollEnv)
                );

                // When the toolbar location is set to the top, y is the top of the container and height is the available container height minus the header height, as the toolbar will be placed at the top of the container
                // This is so that as you scroll the scrollable container/the page, it will dock at the top and when there's insufficient height/space (that's the reason of deducting the headerHeight for the available height), it will be hidden.
                // When the toolbar location is set to the bottom, y is the top of the container plus the header height, as the toolbar will be placed at the bottom of the container, beyond the container, so that's why we need to add the headerHeight
                // When there's insufficient height/space, it will be hidden, and when you scroll past the editor, it will be hidden
                const constrainedBoundsY = isDockedMode(comp, 'top')
                  ? constrainedBounds.y
                  : constrainedBounds.y + headerHeight;

                return Boxes.bounds(
                  constrainedBounds.x,
                  // ASSUMPTION: The constrainedBounds removes the need for us to set this to 0px
                  // for docked mode. Also, docking in a scrolling environment will often be
                  // at the scroller top, not the window top
                  constrainedBoundsY,
                  constrainedBounds.width,
                  constrainedBounds.height - headerHeight
                );
              }
            );
          });
        },
        onShow: () => {
          runOnSinkElement((elem) => updateSinkVisibility(elem, true));
        },
        onShown: (comp) => {
          runOnSinkElement((elem) => Classes.remove(elem, [ visibility.transitionClass, visibility.fadeInClass ]));
          // Restore focus and reset the stored focused element
          focusedElm.get().each((elem) => {
            restoreFocus(comp.element, elem);
            focusedElm.clear();
          });
        },
        onHide: (comp) => {
          findFocusedElem(comp.element, lazySink).fold(focusedElm.clear, focusedElm.set);
          runOnSinkElement((elem) => updateSinkVisibility(elem, false));
        },
        onHidden: () => {
          runOnSinkElement((elem) => Classes.remove(elem, [ visibility.transitionClass ]));
        },
        ...visibility
      },
      lazyViewport: (comp) => {
        const optScrollingContext = ScrollingContext.detectWhenSplitUiMode(editor, comp.element);
        return optScrollingContext.fold<DockingTypes.DockingViewport>(
          () => {
            const boundsWithoutOffset = Boxes.win();
            const top = boundsWithoutOffset.y + getTopOffset(editor, comp);
            const height = boundsWithoutOffset.height - (isDockedMode(comp, 'bottom') ? Options.getStickyToolbarOffset(editor) : 0);
            // No scrolling context, so just window
            return {
              bounds: Boxes.bounds(boundsWithoutOffset.x, top, boundsWithoutOffset.width, height),
              optScrollEnv: Optional.none()
            };
          },
          (sc) => {
            // TINY-9411: Implement sticky toolbar offsets in scrollable containers
            const combinedBounds = ScrollingContext.getBoundsFrom(sc);
            return {
              bounds: combinedBounds,
              optScrollEnv: Optional.some({
                currentScrollTop: sc.element.dom.scrollTop,
                scrollElmTop: SugarLocation.absolute(sc.element).top
              })
            };
          }
        );
      },
      modes: [ sharedBackstage.header.getDockingMode() ],
      onDocked: onDockingSwitch,
      onUndocked: onDockingSwitch
    }),

    ...additionalBehaviours
  ];
};

export {
  setup,
  isDocked,
  getBehaviours
};

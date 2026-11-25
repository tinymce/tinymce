import { Arr, Fun, Optional, Singleton } from '@ephox/katamari';
import {
  Compare, DomEvent, Focus, SelectorExists, SelectorFilter, SelectorFind, SugarBody, SugarElement, SugarNode, type EventArgs, type EventUnbinder
} from '@ephox/sugar';

import type Editor from 'tinymce/core/api/Editor';
import VK from 'tinymce/core/api/util/VK';

/*
 * A view that keeps the toolbar is rendered outside the editor body, so key presses inside it never reach the
 * editor's shortcut handling, and Escape from the toolbar focuses the hidden editor. This passes the focus toolbar
 * (Alt+F10) and help (Alt+0) shortcuts to the editor, and sends Escape from the toolbar back to the view.
 */

export interface ViewKeyboard {
  readonly destroy: () => void;
}

// Key codes, matched the same way as the editor's shortcut handling matches them
const F10 = 121;
const Zero = 48;

const toolbarSelector = '.tox-toolbar-overlord, .tox-toolbar';
const dialogSelector = '.tox-dialog';
const nestedEscapeSelector = '.tox-toolbar__overflow, input';
const paneSelector = '.tox-view__pane';
const fallbackSelector = [
  'a[href]:not([tabindex="-1"])',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(', ');

const hasNoOtherModifier = (event: KeyboardEvent): boolean =>
  !event.ctrlKey && !event.metaKey && !event.shiftKey;

const isPassedShortcut = (event: KeyboardEvent): boolean =>
  event.altKey && hasNoOtherModifier(event) && (event.keyCode === F10 || event.keyCode === Zero);

const isPlainEscape = (event: KeyboardEvent): boolean =>
  event.keyCode === VK.ESC && !event.altKey && hasNoOtherModifier(event);

const hasFrame = (node: Node): boolean => {
  const elm = SugarElement.fromDom(node);
  return SugarNode.isTag('iframe')(elm) || (SugarNode.isElement(elm) && SelectorExists.descendant(elm, 'iframe'));
};

// Most changes in a view don't add or remove a frame, so skip looking for frames after those
const isFrameMutation = (record: MutationRecord): boolean =>
  Arr.exists(Arr.from(record.addedNodes), hasFrame) || Arr.exists(Arr.from(record.removedNodes), hasFrame);

// A cross-origin frame has no readable document, so its key presses stay inside it
const getFrameDoc = (frame: SugarElement<HTMLIFrameElement>): Optional<Document> =>
  Optional.from(frame.dom.contentDocument);

const setup = (editor: Editor, view: SugarElement<HTMLElement>): ViewKeyboard => {
  const editorContainer = SugarElement.fromDom(editor.getContainer());
  const returnTarget = Singleton.value<SugarElement<HTMLElement>>();
  const frameBindings = new Map<HTMLIFrameElement, EventUnbinder>();
  const dialogCloseTimer = Singleton.value<number>();

  const bindKeys = (scope: SugarElement<Node>, getTarget: (event: EventArgs) => SugarElement<Node>): EventUnbinder => {
    const remember = (event: EventArgs) => {
      const target = getTarget(event);
      if (SugarNode.isHTMLElement(target)) {
        returnTarget.set(target);
      }
    };

    const focusIn = DomEvent.bind(scope, 'focusin', remember);
    const keyDown = DomEvent.bind(scope, 'keydown', (event) => {
      if (isPassedShortcut(event.raw)) {
        remember(event);
        editor.dispatch('keydown', event.raw);
      }
    });

    return {
      unbind: () => {
        focusIn.unbind();
        keyDown.unbind();
      }
    };
  };

  // Key presses inside a frame stay in the frame's document. The frame can load a new document while the view
  // is open, so listen in its document again each time it loads.
  const bindFrame = (frame: SugarElement<HTMLIFrameElement>): EventUnbinder => {
    const keys = Singleton.unbindable<EventUnbinder>();
    const bindDoc = () => {
      keys.clear();
      getFrameDoc(frame).each((doc) => keys.set(bindKeys(SugarElement.fromDom(doc), Fun.constant(frame))));
    };
    bindDoc();
    const load = DomEvent.bind(frame, 'load', bindDoc);

    return {
      unbind: () => {
        load.unbind();
        keys.clear();
      }
    };
  };

  // Moving focus into a frame fires no focus event on the frame element, and only blurs the window when focus came
  // from the page itself. So rather than wait for focus, listen in every frame while it's in the view.
  const syncFrames = () => {
    const frames = SelectorFilter.descendants<HTMLIFrameElement>(view, 'iframe');
    frameBindings.forEach((unbinder, frame) => {
      if (!Arr.exists(frames, (current) => current.dom === frame)) {
        unbinder.unbind();
        frameBindings.delete(frame);
      }
    });
    Arr.each(frames, (frame) => {
      if (!frameBindings.has(frame.dom)) {
        frameBindings.set(frame.dom, bindFrame(frame));
      }
    });
  };

  const isEditorContainer = (elm: SugarElement<Node>) => Compare.eq(elm, editorContainer);

  // Escape inside the sliding drawer or a number input is handled by the toolbar first: the drawer closes, and the input steps out
  const isInToolbar = (target: SugarElement<Node>): boolean =>
    !Compare.contains(view, target)
    && !SelectorExists.closest(target, nestedEscapeSelector, isEditorContainer)
    && SelectorExists.closest(target, toolbarSelector, isEditorContainer);

  const tryFocus = (target: SugarElement<HTMLElement>): boolean => {
    Focus.focus(target);
    return Focus.hasFocus(target);
  };

  // Prefer the view's own content over its header buttons when nothing in the view has been focused yet.
  // Some matches can't take focus (hidden, or a tabindex on a disabled control), so try each in turn.
  const focusFirst = (): boolean => {
    const paneCandidates = SelectorFind.descendant<HTMLElement>(view, paneSelector)
      .map((pane) => SelectorFilter.descendants<HTMLElement>(pane, fallbackSelector))
      .getOr([]);
    return Arr.exists(paneCandidates, tryFocus) || Arr.exists(SelectorFilter.descendants<HTMLElement>(view, fallbackSelector), tryFocus);
  };

  const focusView = (): boolean =>
    returnTarget.get().filter(SugarBody.inBody).exists(tryFocus)
    || focusFirst();

  const viewBindings = bindKeys(view, (event) => event.target);

  syncFrames();
  const frameObserver = new MutationObserver((records) => {
    if (Arr.exists(records, isFrameMutation)) {
      syncFrames();
    }
  });
  frameObserver.observe(view.dom, { childList: true, subtree: true });

  // Capture runs before the toolbar's own Escape handling, which would focus the hidden editor.
  // If nothing in the view can take focus, the toolbar handles Escape as it normally does.
  const escapeBinding = DomEvent.capture(editorContainer, 'keydown', (event) => {
    if (isPlainEscape(event.raw) && isInToolbar(event.target) && focusView()) {
      event.kill();
    }
  });

  const clearDialogCloseTimer = () => {
    dialogCloseTimer.on(clearTimeout);
    dialogCloseTimer.clear();
  };

  // Closing the last dialog focuses the editor, which is hidden while the view is open, so focus is lost.
  // Wait for that to happen, then return focus to the view unless it's already there or in another dialog.
  const onCloseWindow = () => {
    clearDialogCloseTimer();
    dialogCloseTimer.set(window.setTimeout(() => {
      dialogCloseTimer.clear();
      const isFocusKept = Focus.search(view).isSome()
        || Focus.active().exists((active) => SelectorExists.closest(active, dialogSelector));
      if (!isFocusKept) {
        focusView();
      }
    }, 0));
  };
  editor.on('CloseWindow', onCloseWindow);

  const destroy = () => {
    viewBindings.unbind();
    frameObserver.disconnect();
    frameBindings.forEach((unbinder) => unbinder.unbind());
    frameBindings.clear();
    escapeBinding.unbind();
    editor.off('CloseWindow', onCloseWindow);
    clearDialogCloseTimer();
    returnTarget.clear();
  };

  return {
    destroy
  };
};

export {
  setup
};

import { FocusTools, Keyboard, Keys, TestStore, UiFinder, Waiter } from '@ephox/agar';
import { afterEach, Assert, context, describe, it } from '@ephox/bedrock-client';
import { Fun, Optional, Type } from '@ephox/katamari';
import { Focus, Insert, Remove, SugarBody, SugarDocument, SugarElement } from '@ephox/sugar';
import { TinyDom, TinyHooks, TinyUiActions } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import Env from 'tinymce/core/api/Env';
import HelpPlugin from 'tinymce/plugins/help/Plugin';

describe('browser.tinymce.themes.silver.view.ViewKeyboardTest', () => {
  const F10 = 121;
  const Zero = 48;
  const toolbarButtonSelector = '.tox-editor-header .tox-tbtn';
  const store = TestStore();

  const hook = TinyHooks.bddSetup<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    plugins: 'help',
    toolbar: 'bold italic | help',
    setup: (editor: Editor) => {
      editor.mode.register('viewreadonly', {
        activate: Fun.noop,
        deactivate: Fun.noop,
        editorReadOnly: true
      });

      editor.ui.registry.addView('toolbarview', {
        keepToolbar: true,
        buttons: [
          { type: 'button', text: 'Header button', onAction: Fun.noop }
        ],
        onShow: (api) => {
          api.getContainer().innerHTML = '<button class="first">First</button><button class="second">Second</button>';
        },
        onHide: Fun.noop
      });

      editor.ui.registry.addView('frameview', {
        keepToolbar: true,
        onShow: (api) => {
          api.getContainer().innerHTML = '<iframe class="frame" title="Frame"></iframe>';
          const frameDoc = api.getContainer().querySelector('iframe')?.contentDocument;
          if (frameDoc) {
            frameDoc.body.innerHTML = '<button class="in-frame">In frame</button>';
          }
        },
        onHide: Fun.noop
      });

      editor.ui.registry.addView('srcdocview', {
        keepToolbar: true,
        onShow: (api) => {
          const frame = document.createElement('iframe');
          frame.className = 'frame';
          frame.title = 'Frame';
          frame.srcdoc = '<!DOCTYPE html><html><body><button class="in-frame">In frame</button></body></html>';
          api.getContainer().appendChild(frame);
        },
        onHide: Fun.noop
      });

      editor.ui.registry.addView('inputview', {
        keepToolbar: true,
        onShow: (api) => {
          api.getContainer().innerHTML = '<input type="text" class="text-input" aria-label="Text input">';
        },
        onHide: Fun.noop
      });

      editor.ui.registry.addView('linkview', {
        keepToolbar: true,
        onShow: (api) => {
          api.getContainer().innerHTML = '<a href="#" class="link">Link</a>';
        },
        onHide: Fun.noop
      });

      editor.ui.registry.addView('plainview', {
        onShow: (api) => {
          api.getContainer().innerHTML = '<button class="plain">Plain</button>';
        },
        onHide: Fun.noop
      });

      editor.on('ExecCommand', (e) => {
        const command = e.command.toLowerCase();
        if (command !== 'toggleview') {
          store.add(command);
        }
      });
    }
  }, [ HelpPlugin ]);

  const doc = SugarDocument.getDocument();

  const pressActive = (keyCode: number, modifiers: Keyboard.KeyModifiers = {}) => {
    Keyboard.activeKeydown(doc, keyCode, modifiers);
    Keyboard.activeKeyup(doc, keyCode, modifiers);
  };

  const pressOn = (target: SugarElement<Node>, keyCode: number, modifiers: Keyboard.KeyModifiers = {}) => {
    Keyboard.keydown(keyCode, modifiers, target);
    Keyboard.keyup(keyCode, modifiers, target);
  };

  const pressEscape = () => pressActive(Keys.escape());

  const toggleView = (name: string) => hook.editor().execCommand('ToggleView', false, name);

  // Hidden views keep their content, so only look in the one that's showing
  const paneSelector = '.tox-view:not([aria-hidden="true"]) .tox-view__pane';

  const focusInView = (selector: string) => FocusTools.setFocus(doc, `${paneSelector} ${selector}`);

  const pAssertFocusInView = (label: string, selector: string) =>
    FocusTools.pTryOnSelector(label, doc, `${paneSelector} ${selector}`);

  const pAssertToolbarFocused = () =>
    FocusTools.pTryOnSelector('Focus should move to a toolbar button', doc, toolbarButtonSelector);

  const pOpenHelp = async (editor: Editor) => {
    pressActive(Zero, { alt: true });
    await TinyUiActions.pWaitForDialogByTitle(editor, 'Help');
  };

  const pWaitForDialogClosed = () =>
    UiFinder.pWaitForNotExists('Wait for the dialog to close', SugarBody.body(), '.tox-dialog');

  const getFrame = () => UiFinder.findIn<HTMLIFrameElement>(SugarBody.body(), `${paneSelector} iframe.frame`).getOrDie();

  const getFrameButton = () =>
    Optional.from(getFrame().dom.contentDocument)
      .bind((frameDoc) => Optional.from(frameDoc.querySelector('button')))
      .map(SugarElement.fromDom)
      .getOrDie('The frame should have a button');

  const pFocusInFrame = async () => {
    Focus.focus(getFrameButton());
    await pAssertFocusInView('Focus should be on the frame', 'iframe.frame');
  };

  afterEach(() => {
    const editor = hook.editor();
    // A test that fails with Help open would leave the dialog over the next test
    if (UiFinder.findIn(SugarBody.body(), '.tox-dialog').isValue()) {
      TinyUiActions.closeDialog(editor);
    }
    const view = editor.queryCommandValue('ToggleView');
    if (view !== '') {
      toggleView(view);
    }
    editor.mode.set('design');
    store.clear();
  });

  context('keepToolbar view', () => {
    it('TINYMCE-15321: Alt+F10 from the view focuses the toolbar', async () => {
      toggleView('toolbarview');
      focusInView('.first');

      pressActive(F10, { alt: true });
      await pAssertToolbarFocused();
    });

    it('TINYMCE-15321: Escape from the toolbar returns focus to the control that was focused in the view', async () => {
      toggleView('toolbarview');
      focusInView('.second');

      pressActive(F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await pAssertFocusInView('Focus should return to the second button', '.second');
      Assert.eq('The view should stay open', 'toolbarview', hook.editor().queryCommandValue('ToggleView'));
    });

    it('TINYMCE-15321: Escape from the toolbar focuses the first control in the view when nothing in it was focused', async () => {
      toggleView('toolbarview');
      FocusTools.setFocus(doc, toolbarButtonSelector);

      pressEscape();
      await pAssertFocusInView('Focus should move to the first button in the view', '.first');
    });

    it('TINYMCE-15321: Escape from the toolbar focuses a text input when the view has only form controls', async () => {
      const editor = hook.editor();
      toggleView('inputview');

      // Nothing in the view has been focused, so press Alt+F10 in the editor to reach the toolbar
      Keyboard.activeKeydown(TinyDom.document(editor), F10, { alt: true });
      Keyboard.activeKeyup(TinyDom.document(editor), F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await pAssertFocusInView('Focus should move to the text input in the view', 'input.text-input');
    });

    it('TINYMCE-15321: Escape from the toolbar focuses a link when the view has only a link', async () => {
      const editor = hook.editor();
      toggleView('linkview');

      // Nothing in the view has been focused, so press Alt+F10 in the editor to reach the toolbar
      Keyboard.activeKeydown(TinyDom.document(editor), F10, { alt: true });
      Keyboard.activeKeyup(TinyDom.document(editor), F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await pAssertFocusInView('Focus should move to the link in the view', 'a.link');
    });

    it('TINYMCE-15321: Alt+0 from the view opens Help, and closing it returns focus to the view so Alt+0 works again', async () => {
      const editor = hook.editor();
      toggleView('toolbarview');
      focusInView('.second');

      await pOpenHelp(editor);
      pressEscape();
      await pWaitForDialogClosed();
      await pAssertFocusInView('Focus should return to the second button', '.second');

      await pOpenHelp(editor);
      TinyUiActions.closeDialogByTitle(editor, 'Help');
      await pWaitForDialogClosed();
      await pAssertFocusInView('Focus should return to the second button again', '.second');
    });

    it('TINYMCE-15321: Alt+Shift+F10 and editing shortcuts from the view do not reach the editor', async () => {
      toggleView('toolbarview');
      focusInView('.first');

      pressActive(F10, { alt: true, shift: true });
      pressActive('B'.charCodeAt(0), Env.os.isMacOS() ? { meta: true } : { ctrl: true });
      pressActive('Z'.charCodeAt(0), Env.os.isMacOS() ? { meta: true } : { ctrl: true });
      await Waiter.pWait(50);

      await pAssertFocusInView('Focus should stay on the first button', '.first');
      store.assertEq('No editor command should run', []);
    });

    it('TINYMCE-15321: Alt+F10 from a view header button focuses the toolbar, and Escape returns to it', async () => {
      toggleView('toolbarview');
      FocusTools.setFocus(doc, '.tox-view__header button');

      pressActive(F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await FocusTools.pTryOnSelector('Focus should return to the header button', doc, '.tox-view__header button');
    });

    it('TINYMCE-15321: Once the view is closed, its controls stop passing shortcuts and Escape from the toolbar focuses the editor', async () => {
      const editor = hook.editor();
      toggleView('toolbarview');
      focusInView('.first');
      const viewButton = UiFinder.findIn(SugarBody.body(), '.tox-view__pane .first').getOrDie();
      toggleView('toolbarview');

      editor.focus();
      pressOn(viewButton, F10, { alt: true });
      await Waiter.pWait(50);
      Assert.eq('A shortcut from the closed view should not move focus', true, editor.hasFocus());

      Keyboard.activeKeydown(TinyDom.document(editor), F10, { alt: true });
      Keyboard.activeKeyup(TinyDom.document(editor), F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      Assert.eq('Escape from the toolbar should focus the editor', true, editor.hasFocus());
    });

    it('TINYMCE-15321: Switching straight to another keepToolbar view returns Escape to the new view', async () => {
      toggleView('toolbarview');
      focusInView('.second');
      toggleView('frameview');
      await pFocusInFrame();

      pressOn(getFrameButton(), F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await pAssertFocusInView('Focus should return to the frame in the new view', 'iframe.frame');
    });
  });

  context('iframe in a keepToolbar view', () => {
    it('TINYMCE-15321: Alt+F10 from inside the frame focuses the toolbar, and Escape returns focus to the frame', async () => {
      toggleView('frameview');
      await pFocusInFrame();

      pressOn(getFrameButton(), F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await pAssertFocusInView('Focus should return to the frame', 'iframe.frame');
    });

    it('TINYMCE-15321: Alt+F10 from inside the frame focuses the toolbar when focus came from another frame', async () => {
      const outsideFrame = SugarElement.fromTag('iframe');
      Insert.append(SugarBody.body(), outsideFrame);
      try {
        const outsideDoc = Optional.from((outsideFrame.dom as HTMLIFrameElement).contentDocument).getOrDie('The outside frame should have a document');
        outsideDoc.body.innerHTML = '<button>outside</button>';
        Focus.focus(SugarElement.fromDom(outsideDoc.querySelector('button') as HTMLElement));

        toggleView('frameview');
        await pFocusInFrame();

        pressOn(getFrameButton(), F10, { alt: true });
        await pAssertToolbarFocused();
      } finally {
        Remove.remove(outsideFrame);
      }
    });

    it('TINYMCE-15321: Alt+F10 from inside a frame that loads its document from srcdoc focuses the toolbar', async () => {
      toggleView('srcdocview');
      // The frame has loaded once its document is complete, as the load event fires in the same task
      await Waiter.pTryUntil('Wait for the frame document to load', () => {
        const frameDoc = getFrame().dom.contentDocument;
        Assert.eq('The frame should have its content', true, Type.isNonNullable(frameDoc?.querySelector('.in-frame')));
        Assert.eq('The frame should have loaded', 'complete', frameDoc?.readyState);
      });

      pressOn(getFrameButton(), F10, { alt: true });
      await pAssertToolbarFocused();
    });

    it('TINYMCE-15321: Alt+0 from inside the frame opens Help', async () => {
      const editor = hook.editor();
      toggleView('frameview');
      await pFocusInFrame();

      pressOn(getFrameButton(), Zero, { alt: true });
      await TinyUiActions.pWaitForDialogByTitle(editor, 'Help');
      TinyUiActions.closeDialogByTitle(editor, 'Help');
      await pWaitForDialogClosed();
      await pAssertFocusInView('Focus should return to the frame', 'iframe.frame');
    });
  });

  context('readonly mode', () => {
    it('TINYMCE-15321: Alt+F10, Escape and Alt+0 work while the editor is in a readonly mode', async () => {
      const editor = hook.editor();
      editor.mode.set('viewreadonly');
      toggleView('toolbarview');
      focusInView('.second');

      pressActive(F10, { alt: true });
      await pAssertToolbarFocused();
      pressEscape();
      await pAssertFocusInView('Focus should return to the second button', '.second');

      await pOpenHelp(editor);
      TinyUiActions.closeDialogByTitle(editor, 'Help');
      await pWaitForDialogClosed();
      await pAssertFocusInView('Focus should return to the second button after Help closes', '.second');
    });
  });

  context('view without keepToolbar', () => {
    it('TINYMCE-15321: Alt+F10 and Alt+0 from the view are not passed to the editor', async () => {
      toggleView('plainview');
      focusInView('.plain');

      pressActive(F10, { alt: true });
      pressActive(Zero, { alt: true });
      await Waiter.pWait(50);

      await pAssertFocusInView('Focus should stay on the view button', '.plain');
      UiFinder.notExists(SugarBody.body(), '.tox-dialog');
      store.assertEq('No editor command should run', []);
    });

    it('TINYMCE-15321: switching from a keepToolbar view to a plain view stops passing the shortcuts', async () => {
      toggleView('toolbarview');
      toggleView('plainview');
      focusInView('.plain');

      pressActive(F10, { alt: true });
      await Waiter.pWait(50);

      await pAssertFocusInView('Focus should stay on the view button', '.plain');
    });
  });
});

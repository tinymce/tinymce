import { FocusTools, RealMouse, RealKeys, Waiter } from '@ephox/agar';
import { after, before, beforeEach, context, describe, it } from '@ephox/bedrock-client';
import { Arr, Optional } from '@ephox/katamari';
import { Attribute, Insert, Remove, SugarDocument, SugarElement } from '@ephox/sugar';
import { McEditor, TinyDom, TinyHooks } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import * as NativeFullscreen from 'tinymce/plugins/fullscreen/core/NativeFullscreen';

import FullscreenPlugin from '../../../main/ts/Plugin';

describe('webdriver.tinymce.plugins.fullscreen.FullscreenTrapFocusTest', () => {
  const pDoShiftTab = async (selector: string = 'iframe => body'): Promise<void> => {
    await RealKeys.pSendKeysOn(selector, [ RealKeys.combo({ shift: true }, 'tab') ]);
  };

  const pDoTab = async (selector: string = 'iframe => body'): Promise<void> => {
    await RealKeys.pSendKeysOn(selector, [ RealKeys.text('tab') ]);
  };

  const setupInput = (insert: (marker: SugarElement<Node>, element: SugarElement<Node>) => void, editor: Editor) => {
    const input = SugarElement.fromTag('input');
    insert(TinyDom.container(editor), input);
    return input;
  };

  const setupInputBefore = (editor: Editor) => setupInput(Insert.before, editor);
  const setupInputAfter = (editor: Editor) => setupInput(Insert.after, editor);

  // The plugin does not keep the requestFullscreen promise, so track each request here to report its state
  const fullscreenRequests: string[] = [];
  const requestFullscreen = window.Element.prototype.requestFullscreen;

  before(() => {
    window.Element.prototype.requestFullscreen = function (this: Element, options?: FullscreenOptions) {
      const index = fullscreenRequests.push('pending') - 1;
      const request = requestFullscreen.call(this, options);
      request.then(
        () => {
          fullscreenRequests[index] = 'resolved';
        },
        (e: unknown) => {
          fullscreenRequests[index] = 'rejected: ' + String(e);
        }
      );
      return request;
    };
  });

  beforeEach(() => {
    fullscreenRequests.length = 0;
  });

  after(() => {
    window.Element.prototype.requestFullscreen = requestFullscreen;
  });

  const describeFullscreenState = () => {
    const element = NativeFullscreen.getFullscreenElement(document);
    return `fullscreen element: ${element === null ? 'none' : element.tagName}, ` +
      `requests: ${fullscreenRequests.length === 0 ? 'none' : fullscreenRequests.join('; ')}, ` +
      `document focused: ${document.hasFocus()}, visibility: ${document.visibilityState}`;
  };

  const pIsFullscreen = (fullscreen: boolean) => Waiter.pTryUntil('Waiting for fullscreen mode to ' + (fullscreen ? 'start' : 'end'), () => {
    const expected = fullscreen ? document.body : null;
    if (NativeFullscreen.getFullscreenElement(document) !== expected) {
      throw new Error(describeFullscreenState());
    }
  }, 50, 10000);

  const pToggleFullscreen = async (nativeMode: boolean, fullscreen: boolean) => {
    await RealMouse.pClickOn('button[data-mce-name="fullscreen"]');
    if (nativeMode) {
      await pIsFullscreen(fullscreen);
      // Wait to allow animations to complete
      // The delay is arbitary and may need to be adjusted
      await Waiter.pWait(300);
    }
  };

  Arr.each([
    { label: 'Iframe Editor (native fullscreen)', setup: TinyHooks.bddSetup, native: true },
    { label: 'Iframe Editor (non-native fullscreen)', setup: TinyHooks.bddSetup, native: false },
  ], (scenario) => {
    context(`${scenario.label} - Trap focus`, () => {
      const hook = scenario.setup<Editor>({
        toolbar: 'fullscreen',
        plugins: 'fullscreen',
        base_url: '/project/tinymce/js/tinymce',
        fullscreen_native: scenario.native
      }, [ FullscreenPlugin ], true);

      it('TINY-10597: Focus should not go out of the editor on fullscreen mode, when tabbing/shift tabbing', async () => {
        const editor = hook.editor();
        const beforeInput = setupInputBefore(editor);
        const afterInput = setupInputAfter(editor);

        await pToggleFullscreen(scenario.native, true);

        await pDoShiftTab();
        await FocusTools.pTryOnSelector('Focus should still be in the iframe when focus is going out - shift tabbing', SugarDocument.getDocument(), '.tox-edit-area__iframe');

        await pDoShiftTab();
        await FocusTools.pTryOnSelector('Focus should still be in the iframe when focus is going out 2 - shift tabbing', SugarDocument.getDocument(), '.tox-edit-area__iframe');

        await pDoTab();
        await FocusTools.pTryOnSelector('Focus should still be in the iframe when focus is going out - tabbing', SugarDocument.getDocument(), '.tox-edit-area__iframe');

        await pDoTab();
        await FocusTools.pTryOnSelector('Focus should still be in the iframe when focus is going out 2 - tabbing', SugarDocument.getDocument(), '.tox-edit-area__iframe');

        await pToggleFullscreen(scenario.native, false);

        Remove.remove(beforeInput);
        Remove.remove(afterInput);
      });
    });
  });

  context('Multiple editors', () => {
    it('TINY-10597: Trap focus multiple editors', async () => {
      const settings = {
        toolbar: 'fullscreen',
        plugins: 'fullscreen',
        base_url: '/project/tinymce/js/tinymce',
      };
      const editorOne = await McEditor.pFromSettings<Editor>(settings);
      const editorTwo = await McEditor.pFromSettings<Editor>(settings);

      editorOne.focus();
      editorOne.execCommand('mceFullScreen');
      await pDoTab();
      assert.isTrue(editorOne.hasFocus(), 'Focus should be in editor 1');
      await pDoTab();
      assert.isTrue(editorOne.hasFocus(), 'Focus should be in editor 1');
      editorOne.execCommand('mceFullScreen');

      editorTwo.focus();
      editorTwo.execCommand('mceFullScreen');
      const bodyId = Optional.from(editorTwo.iframeElement).map(SugarElement.fromDom).map((elm) => `#${Attribute.get(elm, 'id')} => body`).getOr('');
      await pDoShiftTab(bodyId);
      assert.isTrue(editorTwo.hasFocus(), 'Focus should be in editor 2');
      await pDoShiftTab(bodyId);
      assert.isTrue(editorTwo.hasFocus(), 'Focus should be in editor 2');
      editorTwo.execCommand('mceFullScreen');

      McEditor.remove(editorOne);
      McEditor.remove(editorTwo);
    });

  });
});

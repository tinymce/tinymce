import { RealMouse, Waiter } from '@ephox/agar';
import { before, describe, it } from '@ephox/bedrock-client';
import { TinyHooks } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import { getFullscreenElement } from 'tinymce/plugins/fullscreen/core/NativeFullscreen';
import Plugin from 'tinymce/plugins/fullscreen/Plugin';

describe('webdriver.tinymce.plugins.fullscreen.FullScreenPluginNativeModeTest', () => {
  before(function () {
    if (/HeadlessChrome/.test(window.navigator.userAgent)) {
      this.skip();
    }
  });

  TinyHooks.bddSetup<Editor>({
    plugins: 'fullscreen',
    toolbar: 'fullscreen',
    base_url: '/project/tinymce/js/tinymce',
    fullscreen_native: true
  }, [ Plugin ]);

  const pIsFullscreen = (fullscreen: boolean) => Waiter.pTryUntil('Waiting for fullscreen mode to ' + (fullscreen ? 'start' : 'end'), () => {
    const element = getFullscreenElement(document);
    if (element !== (fullscreen ? document.body : null)) {
      throw new Error(`fullscreen element: ${element === null ? 'none' : element.tagName}, document focused: ${document.hasFocus()}`);
    }
  }, 50, 10000);

  const pToggleFullscreen = async (fullscreen: boolean) => {
    await RealMouse.pClickOn('button[data-mce-name="fullscreen"]');
    await pIsFullscreen(fullscreen);
  };

  it('TBA: Toggle fullscreen on with real click, check document.fullscreenElement, toggle fullscreen off, check document.fullscreenElement', async () => {
    await pIsFullscreen(false);
    await pToggleFullscreen(true);
    await pToggleFullscreen(false);
  });
});

import { FocusTools, Keys, UiFinder, Waiter } from '@ephox/agar';
import { after, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { Attribute, SugarBody, SugarDocument, SugarElement } from '@ephox/sugar';
import { TinyAssertions, TinyHooks, TinyUiActions } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import Resource from 'tinymce/core/api/Resource';
import type { TinyMCE } from 'tinymce/core/api/Tinymce';
import Plugin from 'tinymce/plugins/emoticons/Plugin';

declare let tinymce: TinyMCE;

describe('browser.tinymce.plugins.emoticons.ImageEmojiTest', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    plugins: 'emoticons',
    toolbar: 'emoticons',
    base_url: '/project/tinymce/js/tinymce',
    emoticons_database_url: '/project/tinymce/src/plugins/emoticons/main/js/emojiimages.js',
    setup: () => {
      Resource.unload('tinymce.plugins.emoticons');
    }
  }, [ Plugin ], true);

  after(() => {
    tinymce.Resource.unload('tinymce.plugins.emoticons');
  });

  it('TBA: Open dialog, Search for "dog", Dog should be first option', async () => {
    const editor = hook.editor();
    const doc = SugarDocument.getDocument();

    // The dialog gives up on a database that has not loaded within about 1.6 seconds of opening, and the database can take longer through the CI tunnel
    await tinymce.Resource.load('tinymce.plugins.emoticons', editor.options.get('emoticons_database_url'));
    TinyUiActions.clickOnToolbar(editor, 'button');
    await TinyUiActions.pWaitForDialog(editor);
    await FocusTools.pTryOnSelector('Focus should start on input', doc, 'input');
    FocusTools.setActiveValue(doc, 'dog');
    await Waiter.pTryUntil(
      'Wait until dog is the first choice (search should filter)',
      () => {
        const item = Arr.head(UiFinder.findAllIn(SugarBody.body(), '.tox-collection__item')).getOrDie('No emoji items found');
        const attr = Attribute.get(item, 'data-collection-item-value') as string;
        const img = SugarElement.fromHtml<HTMLImageElement>(attr);
        const src = Attribute.get(img, 'src');
        assert.equal(src, 'https://cdnjs.cloudflare.com/ajax/libs/twemoji/15.1.0/72x72/1f436.png', 'Search should show a dog');
      }
    );
    TinyUiActions.keydown(editor, Keys.tab());
    await FocusTools.pTryOnSelector('Focus should have moved to collection', doc, '.tox-collection__item');
    TinyUiActions.keydown(editor, Keys.enter());
    await Waiter.pTryUntil(
      'Waiting for content update',
      () => TinyAssertions.assertContentPresence(editor, {
        'img[data-emoticon]': 1,
        'img[data-mce-resize="false"]': 1,
        'img[data-mce-placeholder="1"]': 1,
        'img[alt="\ud83d\udc36"]': 1,
        'img[src="https://cdnjs.cloudflare.com/ajax/libs/twemoji/15.1.0/72x72/1f436.png"]': 1
      })
    );
  });
});

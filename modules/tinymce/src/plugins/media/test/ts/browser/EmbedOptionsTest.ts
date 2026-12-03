import { context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { TinyAssertions, TinyHooks } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import Plugin from 'tinymce/plugins/media/Plugin';

describe('browser.tinymce.plugins.media.EmbedOptionsTest', () => {
  const setupEditor = (sandbox: boolean, convert: boolean) => TinyHooks.bddSetupLight<Editor>({
    plugins: 'media',
    base_url: '/project/tinymce/js/tinymce',
    sandbox_iframes: sandbox,
    sandbox_iframes_exclusions: [ 'tiny.cloud' ],
    convert_unsafe_embeds: convert
  }, [ Plugin ]);

  const placeholder = (name: string, attrs: string, innerHtml?: string): string => {
    const htmlAttr = innerHtml === undefined ? '' : ` data-mce-html="${escape(innerHtml)}"`;
    return `<p><span data-mce-object="${name}" ${attrs}${htmlAttr}>x</span></p>`;
  };

  const assertIframesInBody = (editor: Editor, expectedCount: number, expectSandboxed: boolean) => {
    const iframes = editor.getBody().querySelectorAll('iframe');
    assert.lengthOf(iframes, expectedCount, 'number of iframes in the editor body');
    Arr.each(iframes, (iframe) => {
      assert.equal(iframe.hasAttribute('sandbox'), expectSandboxed, 'iframe in the editor body should have the sandbox attribute only when sandbox_iframes is enabled');
      if (expectSandboxed) {
        assert.equal(iframe.getAttribute('sandbox'), '', 'sandbox attribute should be empty');
      }
    });
  };

  const assertSetContent = (editor: Editor, inputHtml: string, expectedHtml: string) => {
    editor.setContent(inputHtml);
    TinyAssertions.assertContent(editor, expectedHtml);
  };

  const assertIframeContent = (editor: Editor, inputHtml: string, expectedIframes: number, expectSandboxed: boolean, expectedHtml: string) => {
    editor.setContent(inputHtml);
    assertIframesInBody(editor, expectedIframes, expectSandboxed);
    TinyAssertions.assertContent(editor, expectedHtml);
  };

  const assertPlaceholderContent = (editor: Editor, inputHtml: string, expectedHtml: string) => {
    editor.setContent(inputHtml);
    assert.lengthOf(editor.getBody().querySelectorAll('iframe,object,embed,video,audio'), 0, 'placeholder should not be an embed in the editor body');
    TinyAssertions.assertContent(editor, expectedHtml);
  };

  context('sandbox_iframes: true, convert_unsafe_embeds: true', () => {
    const hook = setupEditor(true, true);

    context('elements nested in video and audio', () => {
      it('TINYMCE-15349: iframe in video should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><iframe src="about:blank"></iframe></video>', 1, true,
          '<p><video controls="controls" width="300" height="150"><iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: iframe in audio should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<audio controls><iframe src="about:blank"></iframe></audio>', 1, true,
          '<p><audio controls="controls"><iframe src="about:blank" sandbox=""></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: iframe after other content in video should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><source src="about:blank" type="video/mp4">text<iframe src="about:blank"></iframe></video>', 1, true,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4">text<iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: object and embed in video should follow convert_unsafe_embeds in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><object data="about:blank"></object><embed src="about:blank"></video>', 2, true,
          '<p><video controls="controls" width="300" height="150"><iframe src="about:blank" sandbox=""></iframe><iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
        assert.lengthOf(editor.getBody().querySelectorAll('object,embed'), 0, 'number of object and embed elements in the editor body');
      });

      it('TINYMCE-15349: iframe for an excluded host in video should not be sandboxed in the content', () => {
        const editor = hook.editor();
        // Set as a placeholder so that the URL is not loaded by the test
        assertSetContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc"></iframe>'),
          '<p><video controls="controls"><iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc" sandbox=""></iframe></video></p>'
        );
      });
    });

    context('placeholders in content', () => {
      it('TINYMCE-15349: iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('iframe', 'data-mce-p-src="about:blank"'), '<p><iframe src="about:blank" sandbox=""></iframe></p>');
      });

      it('TINYMCE-15349: img iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          '<p><img data-mce-object="iframe" data-mce-p-src="about:blank"></p>',
          '<p><iframe src="about:blank" sandbox=""></iframe></p>'
        );
      });

      it('TINYMCE-15349: iframe placeholder for an excluded host should not be sandboxed', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://www.tiny.cloud/embed/abc"'),
          '<p><iframe src="https://www.tiny.cloud/embed/abc"></iframe></p>'
        );
      });

      it('TINYMCE-15349: iframe placeholder for a host that is not excluded should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://example.com/embed/abc"'),
          '<p><iframe src="https://example.com/embed/abc" sandbox=""></iframe></p>'
        );
      });

      it('TINYMCE-15349: object placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('object', 'data-mce-p-data="about:blank"'), '<p><iframe src="about:blank" sandbox=""></iframe></p>');
      });

      it('TINYMCE-15349: embed placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('embed', 'data-mce-p-src="about:blank"'), '<p><iframe src="about:blank" sandbox=""></iframe></p>');
      });

      it('TINYMCE-15349: object placeholder with a video type should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('object', 'data-mce-p-data="about:blank" data-mce-p-type="video/mp4"'),
          '<p><video src="about:blank" controls=""></video></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><video controls="controls"><iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: audio placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('audio', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><audio controls="controls"><iframe src="about:blank" sandbox=""></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an object in its content should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<object data="about:blank"></object>'),
          '<p><video controls="controls"><iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });
    });

    context('media elements that are not nested', () => {
      it('TINYMCE-15349: iframe should keep following sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<p><iframe src="about:blank" width="300" height="150"></iframe></p>', 1, true,
          '<p><iframe src="about:blank" width="300" height="150" sandbox=""></iframe></p>'
        );
      });

      it('TINYMCE-15349: video with sources should be unchanged', () => {
        const editor = hook.editor();
        assertSetContent(editor,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>',
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>'
        );
      });
    });
  });

  context('sandbox_iframes: true, convert_unsafe_embeds: false', () => {
    const hook = setupEditor(true, false);

    context('elements nested in video and audio', () => {
      it('TINYMCE-15349: iframe in video should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><iframe src="about:blank"></iframe></video>', 1, true,
          '<p><video controls="controls" width="300" height="150"><iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: iframe in audio should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<audio controls><iframe src="about:blank"></iframe></audio>', 1, true,
          '<p><audio controls="controls"><iframe src="about:blank" sandbox=""></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: iframe after other content in video should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><source src="about:blank" type="video/mp4">text<iframe src="about:blank"></iframe></video>', 1, true,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4">text<iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: object and embed in video should follow convert_unsafe_embeds in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><object data="about:blank"></object><embed src="about:blank"></video>', 0, true,
          '<p><video controls="controls" width="300" height="150"><object data="about:blank"></object><embed src="about:blank"></video></p>'
        );
        assert.lengthOf(editor.getBody().querySelectorAll('object,embed'), 2, 'number of object and embed elements in the editor body');
      });

      it('TINYMCE-15349: iframe for an excluded host in video should not be sandboxed in the content', () => {
        const editor = hook.editor();
        // Set as a placeholder so that the URL is not loaded by the test
        assertSetContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc"></iframe>'),
          '<p><video controls="controls"><iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc" sandbox=""></iframe></video></p>'
        );
      });
    });

    context('placeholders in content', () => {
      it('TINYMCE-15349: iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('iframe', 'data-mce-p-src="about:blank"'), '<p><iframe src="about:blank" sandbox=""></iframe></p>');
      });

      it('TINYMCE-15349: img iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          '<p><img data-mce-object="iframe" data-mce-p-src="about:blank"></p>',
          '<p><iframe src="about:blank" sandbox=""></iframe></p>'
        );
      });

      it('TINYMCE-15349: iframe placeholder for an excluded host should not be sandboxed', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://www.tiny.cloud/embed/abc"'),
          '<p><iframe src="https://www.tiny.cloud/embed/abc"></iframe></p>'
        );
      });

      it('TINYMCE-15349: iframe placeholder for a host that is not excluded should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://example.com/embed/abc"'),
          '<p><iframe src="https://example.com/embed/abc" sandbox=""></iframe></p>'
        );
      });

      it('TINYMCE-15349: object placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('object', 'data-mce-p-data="about:blank"'), '<p><object data="about:blank"></object></p>');
      });

      it('TINYMCE-15349: embed placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('embed', 'data-mce-p-src="about:blank"'), '<p><embed src="about:blank"></p>');
      });

      it('TINYMCE-15349: object placeholder with a video type should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('object', 'data-mce-p-data="about:blank" data-mce-p-type="video/mp4"'),
          '<p><object data="about:blank" type="video/mp4"></object></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><video controls="controls"><iframe src="about:blank" sandbox=""></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: audio placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('audio', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><audio controls="controls"><iframe src="about:blank" sandbox=""></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an object in its content should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<object data="about:blank"></object>'),
          '<p><video controls="controls"><object data="about:blank"></object></video></p>'
        );
      });
    });

    context('media elements that are not nested', () => {
      it('TINYMCE-15349: iframe should keep following sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<p><iframe src="about:blank" width="300" height="150"></iframe></p>', 1, true,
          '<p><iframe src="about:blank" width="300" height="150" sandbox=""></iframe></p>'
        );
      });

      it('TINYMCE-15349: video with sources should be unchanged', () => {
        const editor = hook.editor();
        assertSetContent(editor,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>',
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>'
        );
      });
    });
  });

  context('sandbox_iframes: false, convert_unsafe_embeds: true', () => {
    const hook = setupEditor(false, true);

    context('elements nested in video and audio', () => {
      it('TINYMCE-15349: iframe in video should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><iframe src="about:blank"></iframe></video>', 1, false,
          '<p><video controls="controls" width="300" height="150"><iframe src="about:blank"></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: iframe in audio should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<audio controls><iframe src="about:blank"></iframe></audio>', 1, false,
          '<p><audio controls="controls"><iframe src="about:blank"></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: iframe after other content in video should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><source src="about:blank" type="video/mp4">text<iframe src="about:blank"></iframe></video>', 1, false,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4">text<iframe src="about:blank"></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: object and embed in video should follow convert_unsafe_embeds in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><object data="about:blank"></object><embed src="about:blank"></video>', 2, false,
          '<p><video controls="controls" width="300" height="150"><iframe src="about:blank"></iframe><iframe src="about:blank"></iframe></video></p>'
        );
        assert.lengthOf(editor.getBody().querySelectorAll('object,embed'), 0, 'number of object and embed elements in the editor body');
      });

      it('TINYMCE-15349: iframe for an excluded host in video should not be sandboxed in the content', () => {
        const editor = hook.editor();
        // Set as a placeholder so that the URL is not loaded by the test
        assertSetContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc"></iframe>'),
          '<p><video controls="controls"><iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc"></iframe></video></p>'
        );
      });
    });

    context('placeholders in content', () => {
      it('TINYMCE-15349: iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('iframe', 'data-mce-p-src="about:blank"'), '<p><iframe src="about:blank"></iframe></p>');
      });

      it('TINYMCE-15349: img iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, '<p><img data-mce-object="iframe" data-mce-p-src="about:blank"></p>', '<p><iframe src="about:blank"></iframe></p>');
      });

      it('TINYMCE-15349: iframe placeholder for an excluded host should not be sandboxed', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://www.tiny.cloud/embed/abc"'),
          '<p><iframe src="https://www.tiny.cloud/embed/abc"></iframe></p>'
        );
      });

      it('TINYMCE-15349: iframe placeholder for a host that is not excluded should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://example.com/embed/abc"'),
          '<p><iframe src="https://example.com/embed/abc"></iframe></p>'
        );
      });

      it('TINYMCE-15349: object placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('object', 'data-mce-p-data="about:blank"'), '<p><iframe src="about:blank"></iframe></p>');
      });

      it('TINYMCE-15349: embed placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('embed', 'data-mce-p-src="about:blank"'), '<p><iframe src="about:blank"></iframe></p>');
      });

      it('TINYMCE-15349: object placeholder with a video type should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('object', 'data-mce-p-data="about:blank" data-mce-p-type="video/mp4"'),
          '<p><video src="about:blank" controls=""></video></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><video controls="controls"><iframe src="about:blank"></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: audio placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('audio', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><audio controls="controls"><iframe src="about:blank"></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an object in its content should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<object data="about:blank"></object>'),
          '<p><video controls="controls"><iframe src="about:blank"></iframe></video></p>'
        );
      });
    });

    context('media elements that are not nested', () => {
      it('TINYMCE-15349: iframe should keep following sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<p><iframe src="about:blank" width="300" height="150"></iframe></p>', 1, false,
          '<p><iframe src="about:blank" width="300" height="150"></iframe></p>'
        );
      });

      it('TINYMCE-15349: video with sources should be unchanged', () => {
        const editor = hook.editor();
        assertSetContent(editor,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>',
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>'
        );
      });
    });
  });

  context('sandbox_iframes: false, convert_unsafe_embeds: false', () => {
    const hook = setupEditor(false, false);

    context('elements nested in video and audio', () => {
      it('TINYMCE-15349: iframe in video should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><iframe src="about:blank"></iframe></video>', 1, false,
          '<p><video controls="controls" width="300" height="150"><iframe src="about:blank"></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: iframe in audio should follow sandbox_iframes in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<audio controls><iframe src="about:blank"></iframe></audio>', 1, false,
          '<p><audio controls="controls"><iframe src="about:blank"></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: iframe after other content in video should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><source src="about:blank" type="video/mp4">text<iframe src="about:blank"></iframe></video>', 1, false,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4">text<iframe src="about:blank"></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: object and embed in video should follow convert_unsafe_embeds in the editor and in the content', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<video controls><object data="about:blank"></object><embed src="about:blank"></video>', 0, false,
          '<p><video controls="controls" width="300" height="150"><object data="about:blank"></object><embed src="about:blank"></video></p>'
        );
        assert.lengthOf(editor.getBody().querySelectorAll('object,embed'), 2, 'number of object and embed elements in the editor body');
      });

      it('TINYMCE-15349: iframe for an excluded host in video should not be sandboxed in the content', () => {
        const editor = hook.editor();
        // Set as a placeholder so that the URL is not loaded by the test
        assertSetContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc"></iframe>'),
          '<p><video controls="controls"><iframe src="https://www.tiny.cloud/embed/abc"></iframe><iframe src="https://example.com/embed/abc"></iframe></video></p>'
        );
      });
    });

    context('placeholders in content', () => {
      it('TINYMCE-15349: iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('iframe', 'data-mce-p-src="about:blank"'), '<p><iframe src="about:blank"></iframe></p>');
      });

      it('TINYMCE-15349: img iframe placeholder should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, '<p><img data-mce-object="iframe" data-mce-p-src="about:blank"></p>', '<p><iframe src="about:blank"></iframe></p>');
      });

      it('TINYMCE-15349: iframe placeholder for an excluded host should not be sandboxed', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://www.tiny.cloud/embed/abc"'),
          '<p><iframe src="https://www.tiny.cloud/embed/abc"></iframe></p>'
        );
      });

      it('TINYMCE-15349: iframe placeholder for a host that is not excluded should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('iframe', 'data-mce-p-src="https://example.com/embed/abc"'),
          '<p><iframe src="https://example.com/embed/abc"></iframe></p>'
        );
      });

      it('TINYMCE-15349: object placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('object', 'data-mce-p-data="about:blank"'), '<p><object data="about:blank"></object></p>');
      });

      it('TINYMCE-15349: embed placeholder should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor, placeholder('embed', 'data-mce-p-src="about:blank"'), '<p><embed src="about:blank"></p>');
      });

      it('TINYMCE-15349: object placeholder with a video type should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('object', 'data-mce-p-data="about:blank" data-mce-p-type="video/mp4"'),
          '<p><object data="about:blank" type="video/mp4"></object></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><video controls="controls"><iframe src="about:blank"></iframe></video></p>'
        );
      });

      it('TINYMCE-15349: audio placeholder with an iframe in its content should follow sandbox_iframes', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('audio', 'data-mce-p-controls="controls"', '<iframe src="about:blank"></iframe>'),
          '<p><audio controls="controls"><iframe src="about:blank"></iframe></audio></p>'
        );
      });

      it('TINYMCE-15349: video placeholder with an object in its content should follow convert_unsafe_embeds', () => {
        const editor = hook.editor();
        assertPlaceholderContent(editor,
          placeholder('video', 'data-mce-p-controls="controls"', '<object data="about:blank"></object>'),
          '<p><video controls="controls"><object data="about:blank"></object></video></p>'
        );
      });
    });

    context('media elements that are not nested', () => {
      it('TINYMCE-15349: iframe should keep following sandbox_iframes', () => {
        const editor = hook.editor();
        assertIframeContent(editor,
          '<p><iframe src="about:blank" width="300" height="150"></iframe></p>', 1, false,
          '<p><iframe src="about:blank" width="300" height="150"></iframe></p>'
        );
      });

      it('TINYMCE-15349: video with sources should be unchanged', () => {
        const editor = hook.editor();
        assertSetContent(editor,
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>',
          '<p><video controls="controls" width="300" height="150"><source src="about:blank" type="video/mp4"></video></p>'
        );
      });
    });
  });
});

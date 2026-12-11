import type { Decorator, Preview } from '@storybook/react-vite';

import { applyStoryContext } from './Runtime';
import { GLOBALS } from './Shared';

const withCssProperties: Decorator = (Story, context) => {
  applyStoryContext(context);
  return Story();
};

const preview: Preview = {
  decorators: [ withCssProperties ],
  globalTypes: {
    [GLOBALS.customProperties]: {
      description: 'Use the skin compiled with @custom-properties-enabled, or the plain LESS build',
      toolbar: {
        title: 'Custom properties',
        icon: 'lightning',
        items: [
          { value: 'on', title: 'Custom properties: on' },
          { value: 'off', title: 'Custom properties: off (LESS build)' }
        ],
        dynamicTitle: true
      }
    },
    [GLOBALS.skin]: {
      description: 'Oxide skin',
      toolbar: {
        title: 'Skin',
        icon: 'paintbrush',
        items: [
          { value: 'default', title: 'skin: default' },
          { value: 'dark', title: 'skin: dark' }
        ],
        dynamicTitle: true
      }
    },
    // Only the Internal/Editor stories use it. Content CSS is sample document styling that
    // integrators replace with their own site's CSS, so it is plain CSS and won't get custom
    // properties: the Custom properties switch and the panel never change it.
    [GLOBALS.contentCss]: {
      description: 'TinyMCE `content_css`, for the editor stories. Plain CSS without custom properties: the Custom properties switch and the panel don\'t affect it.',
      toolbar: {
        title: 'Content CSS',
        icon: 'document',
        items: [
          { value: 'default', title: 'content_css: default' },
          { value: 'dark', title: 'content_css: dark' },
          { value: 'document', title: 'content_css: document' },
          { value: 'writer', title: 'content_css: writer' },
          { value: 'tinymce-5', title: 'content_css: tinymce-5' },
          { value: 'tinymce-5-dark', title: 'content_css: tinymce-5-dark' }
        ],
        dynamicTitle: true
      }
    },
  },
  initialGlobals: {
    [GLOBALS.customProperties]: 'on',
    [GLOBALS.skin]: 'default',
    [GLOBALS.contentCss]: 'default',
  }
};

export default preview;

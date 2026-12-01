import { Cell } from '@ephox/katamari';

import PluginManager from 'tinymce/core/api/PluginManager';

import * as Commands from './api/Commands';
import * as Options from './api/Options';
import * as Resize from './core/Resize';

/**
 * This class contains all core logic for the autoresize plugin.
 *
 * @class tinymce.autoresize.Plugin
 * @private
 */

const PLUGIN_CODE = 'autoresize';

export default (): void => {
  PluginManager.add(PLUGIN_CODE, (editor) => {
    Options.register(editor);
    // If autoresize is enabled, disable resize if the user hasn't explicitly enabled it
    // TINY-8288: This currently does nothing because of a bug in the theme
    if (!editor.options.isSet('resize')) {
      editor.options.set('resize', false);
    }
    if (!editor.inline) {
      const oldSize = Cell<Resize.ResizeData>({
        totalHeight: 0,
        contentHeight: 0,
        uiHeight: 0,
        set: false,
      });
      Commands.register(editor, oldSize);
      Resize.setup(editor, oldSize);
    }

    return {
      getMetadata: () => ({ name: 'Autoresize', type: 'opensource', slug: PLUGIN_CODE })
    };
  });
};

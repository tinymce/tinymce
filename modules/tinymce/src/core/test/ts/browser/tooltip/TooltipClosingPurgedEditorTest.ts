import { afterEach, before, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { Remove, SelectorFilter } from '@ephox/sugar';
import { assert } from 'chai';
import 'tinymce';

import DOMUtils from 'tinymce/core/api/dom/DOMUtils';
import type Editor from 'tinymce/core/api/Editor';
import EditorManager from 'tinymce/core/api/EditorManager';
import Model from 'tinymce/models/dom/Model';
import Theme from 'tinymce/themes/silver/Theme';

import * as ViewBlock from '../../module/test/ViewBlock';

describe('browser.tinymce.core.tooltip.TooltipClosingPurgedEditorTest', () => {
  const viewBlock = ViewBlock.bddSetup();
  const id = 'purge-tooltip-test';

  before(() => {
    Theme();
    Model();
    EditorManager._setBaseUrl('/project/tinymce/js/tinymce');
  });

  const removeSinks = () => Arr.each(SelectorFilter.all('.tox-silver-sink'), Remove.remove);

  afterEach(() => {
    EditorManager.remove();
    removeSinks();
    // A purged inline editor never fires `remove`, so SelectionRestore leaves its document mouseup listener bound and
    // the next mouseup anywhere in the page would throw on the destroyed editor. No live editor remains at this point.
    DOMUtils.DOM.unbind(document, 'mouseup');
  });

  const pInitEditor = (inline: boolean): Promise<Editor> => new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    EditorManager.init({
      selector: '#' + id,
      inline,
      license_key: 'gpl',
      init_instance_callback: resolve
    });
  });

  const isKeyup = (type: string) => type === 'keyup';

  // Records the document keyup listeners (any phase) added/removed while `f` runs
  const spyDocumentKeyupListeners = async <T>(method: 'addEventListener' | 'removeEventListener', f: () => T | Promise<T>): Promise<{ result: T; listeners: EventListenerOrEventListenerObject[] }> => {
    const listeners: EventListenerOrEventListenerObject[] = [];
    const original = document[method];
    document[method] = function (this: Document, type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) {
      if (isKeyup(type)) {
        listeners.push(listener);
      }
      return original.call(this, type, listener, options);
    } as Document[typeof method];
    try {
      const result = await f();
      return { result, listeners };
    } finally {
      document[method] = original;
    }
  };

  it('TINYMCE-14659: destroy() on a live editor (redirected to remove()) unbinds the shared document keyup listener', async () => {
    viewBlock.update(`<textarea id="${id}"></textarea>`);
    const { result: editor, listeners: added } = await spyDocumentKeyupListeners('addEventListener', () => pInitEditor(false));
    const { listeners: removed } = await spyDocumentKeyupListeners('removeEventListener', () => editor.destroy());
    assert.isTrue(editor.destroyed, 'Editor should be destroyed');
    assert.isTrue(Arr.exists(added, (l) => Arr.contains(removed, l)), 'Destroying the last editor should unbind the shared document keyup listener');
  });
});

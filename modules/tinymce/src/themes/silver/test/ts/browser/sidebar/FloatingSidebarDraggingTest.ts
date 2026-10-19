import { Pointer, UiFinder, Waiter } from '@ephox/agar';
import { afterEach, describe, it } from '@ephox/bedrock-client';
import { Fun } from '@ephox/katamari';
import { Attribute, Css, SugarBody, SugarElement } from '@ephox/sugar';
import { TinyHooks } from '@ephox/wrap-mcagar';
import { expect } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import type { Sidebar } from 'tinymce/core/api/ui/Ui';

import { assertMinViewport } from '../../module/SidebarDraggingUtils';

describe('browser.tinymce.themes.silver.sidebar.FloatingSidebarDraggingTest', () => {
  const handleAttribute = 'data-mce-floating-sidebar-handle';
  const contentAttribute = 'data-test-sidebar-content';
  const handleHeight = 50;

  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    sidebar_type: 'floating',
    toolbar: 'mysidebar',
    setup: (editor: Editor) => {
      editor.ui.registry.addSidebar('mysidebar', {
        tooltip: 'My sidebar',
        icon: 'comment',
        onSetup: (api: Sidebar.SidebarInstanceApi) => {
          const element = api.element();

          const header = SugarElement.fromTag('div');
          Css.setAll(header, { height: `${handleHeight}px`, background: 'red' });
          Attribute.set(header, handleAttribute, true);

          const body = SugarElement.fromTag('div');
          Css.setAll(body, { height: `calc( 100% - ${handleHeight}px)`, background: 'blue' });
          Attribute.set(body, contentAttribute, true);

          element.appendChild(header.dom);
          element.appendChild(body.dom);
          return Fun.noop;
        }
      });
    }
  });

  const getSidebar = () => UiFinder.findIn<HTMLElement>(SugarBody.body(), '.tox-silver-sink .tox-floating-sidebar').getOrDie();

  const pOpenSidebar = async (editor: Editor): Promise<void> => {
    editor.execCommand('ToggleSidebar', false, 'mysidebar');
    await Waiter.pTryUntil('Waiting for the floating sidebar to open', () =>
      UiFinder.exists(SugarBody.body(), '.tox-silver-sink .tox-floating-sidebar--open')
    );
  };

  afterEach(() => {
    const editor = hook.editor();
    if (editor.queryCommandValue('ToggleSidebar') !== '') {
      editor.execCommand('ToggleSidebar');
    }
  });

  it('TINYMCE-14784: Should not move when dragging by the sidebar content', async () => {
    assertMinViewport(500, 500);
    await pOpenSidebar(hook.editor());

    const sidebar = getSidebar();
    const content = UiFinder.findIn(sidebar, `[${contentAttribute}]`).getOrDie();
    const rect = sidebar.dom.getBoundingClientRect();

    await Pointer.pWithMockPointerCapture(content, {}, () => {
      Pointer.pointerDown(content);
      Pointer.pointerMoveBy(content, -50, 50);
      Pointer.pointerUp(content);
    });

    const movedRect = sidebar.dom.getBoundingClientRect();
    expect(movedRect.top, 'top').to.equal(rect.top);
    expect(movedRect.left, 'left').to.equal(rect.left);
  });

  it('TINYMCE-14784: Should move when dragging by the handle', async () => {
    assertMinViewport(500, 500);
    await pOpenSidebar(hook.editor());

    const sidebar = getSidebar();
    const handle = UiFinder.findIn(sidebar, `[${handleAttribute}]`).getOrDie();
    const rect = sidebar.dom.getBoundingClientRect();

    await Pointer.pWithMockPointerCapture(handle, {}, () => {
      Pointer.pointerDown(handle);
      Pointer.pointerMoveBy(handle, -50, 50);
      Pointer.pointerUp(handle);
    });

    const movedRect = sidebar.dom.getBoundingClientRect();
    expect(movedRect.top, 'top').to.equal(rect.top + 50);
    expect(movedRect.left, 'left').to.equal(rect.left - 50);
  });
});

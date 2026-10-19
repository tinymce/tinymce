import { Pointer, TestStore, UiFinder, Waiter } from '@ephox/agar';
import { afterEach, beforeEach, describe, it } from '@ephox/bedrock-client';
import { Fun } from '@ephox/katamari';
import { Attribute, Css, SugarBody, SugarElement } from '@ephox/sugar';
import { TinyHooks } from '@ephox/wrap-mcagar';
import { expect } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import type { Sidebar } from 'tinymce/core/api/ui/Ui';

import { assertMinViewport } from '../../module/SidebarDraggingUtils';

type SidebarDragEvent =
  | { type: 'SidebarDragStart' }
  | { type: 'SidebarDragEnd' };

const dragStartEvent = (): SidebarDragEvent => ({ type: 'SidebarDragStart' });
const dragEndEvent = (): SidebarDragEvent => ({ type: 'SidebarDragEnd' });

describe('browser.tinymce.themes.silver.sidebar.FloatingSidebarDraggingTest', () => {
  const handleAttribute = 'data-mce-floating-sidebar-handle';
  const contentAttribute = 'data-test-sidebar-content';
  const handleHeight = 50;

  const store = TestStore<SidebarDragEvent>();

  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce',
    sidebar_type: 'floating',
    toolbar: 'mysidebar',
    setup: (editor: Editor) => {
      editor.on('SidebarDragStart', () => store.add(dragStartEvent()));
      editor.on('SidebarDragEnd', () => store.add(dragEndEvent()));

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

  beforeEach(() => {
    store.clear();
  });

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

  it('TINYMCE-14842: Should emit SidebarDragStart when the drag begins and SidebarDragEnd when it is dropped', async () => {
    assertMinViewport(500, 500);
    await pOpenSidebar(hook.editor());

    const handle = UiFinder.findIn(getSidebar(), `[${handleAttribute}]`).getOrDie();

    await Pointer.pWithMockPointerCapture(handle, {}, () => {
      Pointer.pointerDown(handle);
      store.assertEq('SidebarDragStart should be emitted when dragging starts', [ dragStartEvent() ]);

      Pointer.pointerMoveBy(handle, -50, 50);
      store.assertEq('SidebarDragEnd should not be emitted mid-drag', [ dragStartEvent() ]);

      Pointer.pointerUp(handle);
      store.assertEq('SidebarDragEnd should be emitted when the sidebar is dropped', [ dragStartEvent(), dragEndEvent() ]);
    });
  });

  it('TINYMCE-14842: Should emit both events when the handle is pressed without moving', async () => {
    await pOpenSidebar(hook.editor());

    const handle = UiFinder.findIn(getSidebar(), `[${handleAttribute}]`).getOrDie();

    await Pointer.pWithMockPointerCapture(handle, {}, () => {
      Pointer.pointerDown(handle);
      Pointer.pointerUp(handle);
    });

    store.assertEq('Both events should be emitted even though the sidebar did not move', [ dragStartEvent(), dragEndEvent() ]);
  });
});

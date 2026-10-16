import { TestStore, UiFinder } from '@ephox/agar';
import { beforeEach, context, describe, it } from '@ephox/bedrock-client';
import { SugarBody } from '@ephox/sugar';
import { McEditor, TinyUiActions } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import type { SidebarType } from 'tinymce/core/api/OptionTypes';

import * as SidebarUtils from '../../module/SidebarUtils';

describe('browser.tinymce.themes.silver.sidebar.SidebarShowOptionTest', () => {
  const store = TestStore<SidebarUtils.EventLog>();
  const settingsFactory = (store: TestStore<SidebarUtils.EventLog>, sidebarType: SidebarType) => {
    const logEvent = SidebarUtils.createEventLogger(store);

    return {
      base_url: '/project/tinymce/js/tinymce',
      sidebar_type: sidebarType,
      toolbar: 'sidebarone sidebartwo',
      setup: (ed: Editor) => {
        ed.ui.registry.addSidebar('sidebarone', {
          tooltip: 'side bar one',
          icon: 'comment',
          onShow: (api) => logEvent('sidebarone:show', api),
        });
        ed.ui.registry.addSidebar('SideBarTwo', {
          tooltip: 'side bar two',
          icon: 'comment',
          onShow: (api) => logEvent('SideBarTwo:show', api),
        });
      }
    };
  };

  const assertNotAnimating = (sidebarType: SidebarType) => {
    // The floating sidebar opens and closes without a transition, so there is no animating state to assert against.
    if (sidebarType === 'static') {
      UiFinder.notExists(SugarBody.body(), '.tox-sidebar--sliding-growing');
    }
  };
  const openSelector = (sidebarType: SidebarType) =>
    sidebarType === 'static' ? '.tox-sidebar--sliding-open' : '.tox-floating-sidebar--open';
  const assertSidebarOpen = (sidebarType: SidebarType) => UiFinder.exists(SugarBody.body(), openSelector(sidebarType));
  const assertSidebarClosed = (sidebarType: SidebarType) => UiFinder.notExists(SugarBody.body(), openSelector(sidebarType));

  const pAssertToolbarActiveStates = async (editor: Editor, states: [ boolean, boolean ]) => {
    const pAssertToolbarButtonState = (editor: Editor, selector: string, active: boolean) =>
      TinyUiActions.pWaitForUi(editor, `button[aria-label="${selector}"][aria-pressed="${active}"]`);

    await pAssertToolbarButtonState(editor, 'side bar one', states[0]);
    await pAssertToolbarButtonState(editor, 'side bar two', states[1]);
  };

  const pTestNoSidebarOnInit = async (sidebarType: SidebarType) => {
    const editor = await McEditor.pFromSettings<Editor>({
      ...settingsFactory(store, sidebarType)
    });
    store.assertEq('Asserting initial show of sidebars', []);
    assertSidebarClosed(sidebarType);
    await pAssertToolbarActiveStates(editor, [ false, false ]);
    McEditor.remove(editor);
  };

  const pTestShowSidebarOnInit = async (sidebarType: SidebarType) => {
    const editor = await McEditor.pFromSettings<Editor>({
      ...settingsFactory(store, sidebarType),
      sidebar_show: 'sidebarone'
    });
    assertNotAnimating(sidebarType);
    assertSidebarOpen(sidebarType);
    await pAssertToolbarActiveStates(editor, [ true, false ]);
    store.assertEq('Asserting initial show of sidebars', [
      {
        name: 'sidebarone:show',
        index: 0
      },
    ]);
    McEditor.remove(editor);
  };

  const pTestShowDifferentSidebarOnInit = async (sidebarType: SidebarType) => {
    const editor = await McEditor.pFromSettings<Editor>({
      ...settingsFactory(store, sidebarType),
      sidebar_show: 'SideBarTwo'
    });
    assertNotAnimating(sidebarType);
    assertSidebarOpen(sidebarType);
    await pAssertToolbarActiveStates(editor, [ false, true ]);
    store.assertEq('Asserting initial show of sidebars', [
      {
        name: 'SideBarTwo:show',
        index: 1
      }
    ]);
    McEditor.remove(editor);
  };

  const pTestNameIsCaseInsensitive = async (sidebarType: SidebarType) => {
    const editor = await McEditor.pFromSettings<Editor>({
      ...settingsFactory(store, sidebarType),
      sidebar_show: 'sideBartwo'
    });
    assertNotAnimating(sidebarType);
    assertSidebarOpen(sidebarType);
    store.assertEq('Asserting initial show of sidebars', [
      {
        name: 'SideBarTwo:show',
        index: 1
      }
    ]);
    McEditor.remove(editor);
  };

  const pTestNoSidebarForUnknownName = async (sidebarType: SidebarType) => {
    const editor = await McEditor.pFromSettings<Editor>({
      ...settingsFactory(store, sidebarType),
      sidebar_show: 'noexistsidebar'
    });
    store.assertEq('Asserting initial show of sidebars', []);
    assertSidebarClosed(sidebarType);
    await pAssertToolbarActiveStates(editor, [ false, false ]);
    McEditor.remove(editor);
  };

  beforeEach(() => {
    store.clear();
  });

  context('static sidebar', () => {
    it('TINY-8710: Show no sidebar on init if not set', () => pTestNoSidebarOnInit('static'));
    it('TINY-8710: Show a sidebar on init', () => pTestShowSidebarOnInit('static'));
    it('TINY-8710: Show a different sidebar on init', () => pTestShowDifferentSidebarOnInit('static'));
    it('TINY-8710: Name should be case-insensitive', () => pTestNameIsCaseInsensitive('static'));
    it('TINY-8710: Show no sidebar if the name does not exist', () => pTestNoSidebarForUnknownName('static'));
  });

  context('floating sidebar', () => {
    it('TINYMCE-14783: Show no sidebar on init if not set', () => pTestNoSidebarOnInit('floating'));
    it('TINYMCE-14783: Show a sidebar on init', () => pTestShowSidebarOnInit('floating'));
    it('TINYMCE-14783: Show a different sidebar on init', () => pTestShowDifferentSidebarOnInit('floating'));
    it('TINYMCE-14783: Name should be case-insensitive', () => pTestNameIsCaseInsensitive('floating'));
    it('TINYMCE-14783: Show no sidebar if the name does not exist', () => pTestNoSidebarForUnknownName('floating'));
  });
});

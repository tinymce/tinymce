import { ApproxStructure, Assertions, TestStore, UiFinder, Waiter } from '@ephox/agar';
import { after, afterEach, context, describe, it } from '@ephox/bedrock-client';
import { Fun } from '@ephox/katamari';
import { SugarBody, SugarElement } from '@ephox/sugar';
import { TinyHooks, TinyUiActions } from '@ephox/wrap-mcagar';

import type Editor from 'tinymce/core/api/Editor';
import Env from 'tinymce/core/api/Env';
import type { Sidebar } from 'tinymce/core/api/ui/Ui';

import * as SidebarUtils from '../../module/SidebarUtils';

describe('browser.tinymce.themes.silver.sidebar.SidebarTest', () => {
  const store = TestStore<SidebarUtils.EventLog>();
  const logEvent = SidebarUtils.createEventLogger(store);

  const pClickAndAssertEvents = async (editor: Editor, tooltip: string, expected: SidebarUtils.EventLog[]) => {
    store.clear();
    TinyUiActions.clickOnToolbar(editor, 'button[aria-label="' + tooltip + '"]');
    await Waiter.pTryUntil('Checking sidebar callbacks', () => store.assertEq('Asserting sidebar callbacks', expected));
  };

  const pExecCommandAndAssertEvents = async (editor: Editor, sidebarName: string, expected: SidebarUtils.EventLog[]) => {
    store.clear();
    editor.execCommand('ToggleSidebar', false, sidebarName);
    await Waiter.pTryUntil('Checking sidebar callbacks', () => store.assertEq('Asserting sidebar callbacks', expected));
  };

  context('Toggling sidebar with button', () => {
    const setupEditorHook = (sidebarType: 'floating' | 'static') => {
      return TinyHooks.bddSetupLight<Editor>({
        base_url: '/project/tinymce/js/tinymce',
        sidebar_type: sidebarType,
        toolbar: 'mysidebar1 mysidebar2 mysidebar3',
        setup: (editor: Editor) => {
          const handleSetup = (eventName: string) => (api: Sidebar.SidebarInstanceApi) => {
            api.element().appendChild(SugarElement.fromHtml('<div style="width: 200px; background: red;"></div>').dom);
            logEvent(eventName, api);
            return Fun.noop;
          };
          editor.ui.registry.addSidebar('mysidebar1', {
            tooltip: 'My sidebar 1',
            icon: 'bold',
            onSetup: handleSetup('mysidebar1:render'),
            onShow: (api) => logEvent('mysidebar1:show', api),
            onHide: (api) => logEvent('mysidebar1:hide', api)
          });

          editor.ui.registry.addSidebar('mysidebar2', {
            tooltip: 'My sidebar 2',
            icon: 'italic',
            onSetup: handleSetup('mysidebar2:render'),
            onShow: (api) => logEvent('mysidebar2:show', api),
            onHide: (api) => logEvent('mysidebar2:hide', api)
          });

          editor.ui.registry.addSidebar('mysidebar3', {
            tooltip: 'My sidebar 3',
            icon: 'comment',
            onSetup: handleSetup('mysidebar3:render'),
            onShow: (api) => logEvent('mysidebar3:show', api),
            onHide: (api) => logEvent('mysidebar3:hide', api)
          });
        }
      });
    };

    const pTestSidebarInitialEvents = async () => {
      await Waiter.pTryUntil('Checking initial events', () => store.assertEq('Asserting initial render and hide of sidebar', [
        { name: 'mysidebar1:render', index: 0 },
        { name: 'mysidebar2:render', index: 1 },
        { name: 'mysidebar3:render', index: 2 },
        { name: 'mysidebar1:hide', index: 0 },
        { name: 'mysidebar2:hide', index: 1 },
        { name: 'mysidebar3:hide', index: 2 }
      ]));
    };

    const pTestSidebarButtonActionTests = async (editor: Editor) => {
      await pClickAndAssertEvents(editor, 'My sidebar 1', [{ name: 'mysidebar1:show', index: 0 }]);
      await pClickAndAssertEvents(editor, 'My sidebar 2', [{ name: 'mysidebar1:hide', index: 0 }, { name: 'mysidebar2:show', index: 1 }]);
      await pClickAndAssertEvents(editor, 'My sidebar 3', [{ name: 'mysidebar2:hide', index: 1 }, { name: 'mysidebar3:show', index: 2 }]);
      await pClickAndAssertEvents(editor, 'My sidebar 3', [{ name: 'mysidebar3:hide', index: 2 }]);
    };

    const pTestToggleSidebarCommand = async (editor: Editor) => {
      await pExecCommandAndAssertEvents(editor, 'mysidebar1', [{ name: 'mysidebar1:show', index: 0 }]);
      await pExecCommandAndAssertEvents(editor, 'mysidebar2', [{ name: 'mysidebar1:hide', index: 0 }, { name: 'mysidebar2:show', index: 1 }]);
      await pExecCommandAndAssertEvents(editor, 'mysidebar3', [{ name: 'mysidebar2:hide', index: 1 }, { name: 'mysidebar3:show', index: 2 }]);
      await pExecCommandAndAssertEvents(editor, 'mysidebar3', [{ name: 'mysidebar3:hide', index: 2 }]);
    };

    context('static sidebar', () => {
      const hook = setupEditorHook('static');
      after(() => store.clear());

      it('TBA: Sidebar initial events test', pTestSidebarInitialEvents);

      it('TBA: Sidebar structure test', async () => {
        const sidebar = UiFinder.findIn(SugarBody.body(), '.tox-sidebar-wrap .tox-sidebar').getOrDie();
        Assertions.assertStructure('Checking structure', ApproxStructure.build((s, str, arr) => s.element('div', {
          classes: [ arr.has('tox-sidebar') ],
          children: [
            s.element('div', {
              classes: [ arr.has('tox-sidebar__slider') ],
              children: [
                s.element('div', {
                  classes: [ arr.has('tox-sidebar__pane-container') ],
                  children: [
                    s.element('div', {
                      classes: [ arr.has('tox-sidebar__resize-handle') ]
                    }),
                    s.element('div', {
                      classes: [ arr.has('tox-sidebar__pane') ],
                      styles: { display: str.is('none') },
                      attrs: { 'aria-hidden': str.is('true') }
                    }),
                    s.element('div', {
                      classes: [ arr.has('tox-sidebar__pane') ],
                      styles: { display: str.is('none') },
                      attrs: { 'aria-hidden': str.is('true') }
                    }),
                    s.element('div', {
                      classes: [ arr.has('tox-sidebar__pane') ],
                      styles: { display: str.is('none') },
                      attrs: { 'aria-hidden': str.is('true') }
                    })
                  ]
                })
              ]
            })
          ]
        })), sidebar);
      });

      it('TBA: Sidebar actions test', () => pTestSidebarButtonActionTests(hook.editor()));

      it('TINY-11178: Toggle sidebar command test', () => pTestToggleSidebarCommand(hook.editor()));
    });

    context('floating sidebar', () => {
      const hook = setupEditorHook('floating');
      after(() => store.clear());

      it('TINYMCE-14783: Sidebar initial events test', pTestSidebarInitialEvents);

      it('TINYMCE-14783: Sidebar structure test', async () => {
        const sidebar = UiFinder.findIn(SugarBody.body(), '.tox-silver-sink .tox-floating-sidebar').getOrDie();
        Assertions.assertStructure('Checking structure', ApproxStructure.build((s, str, arr) => s.element('div', {
          classes: [ arr.has('tox-floating-sidebar') ],
          children: [
            s.element('div', {
              classes: [ arr.has('tox-floating-sidebar__pane-container') ],
              children: [
                s.element('div', {
                  classes: [ arr.has('tox-floating-sidebar__pane') ],
                  styles: { display: str.is('none') }
                }),
                s.element('div', {
                  classes: [ arr.has('tox-floating-sidebar__pane') ],
                  styles: { display: str.is('none') }
                }),
                s.element('div', {
                  classes: [ arr.has('tox-floating-sidebar__pane') ],
                  styles: { display: str.is('none') }
                })
              ]
            })
          ]
        })), sidebar);
      });

      it('TINYMCE-14783: Sidebar actions test', () => pTestSidebarButtonActionTests(hook.editor()));

      it('TINYMCE-14783: Toggle sidebar command test', () => pTestToggleSidebarCommand(hook.editor()));
    });
  });

  context('Initialize sidebar with command', () => {
    const setupEditorHook = (sidebarType: 'floating' | 'static') => {
      return TinyHooks.bddSetupLight<Editor>({
        base_url: '/project/tinymce/js/tinymce',
        sidebar_type: sidebarType,
        toolbar: 'mysidebar1',
        setup: (editor: Editor) => {
          const handleSetup = (eventName: string) => (api: Sidebar.SidebarInstanceApi) => {
            store.clear();
            api.element().appendChild(SugarElement.fromHtml('<div style="width: 200px; background: red;"></div>').dom);
            logEvent(eventName, api);
            return Fun.noop;
          };
          editor.ui.registry.addSidebar('mysidebar1', {
            tooltip: 'My sidebar 1',
            icon: 'bold',
            onSetup: handleSetup('mysidebar1:render'),
            onShow: (api) => logEvent('mysidebar1:show', api),
            onHide: (api) => logEvent('mysidebar1:hide', api)
          });
          editor.on('init', () => {
            editor.execCommand('ToggleSidebar', false, 'mysidebar1');
          });
        }
      });
    };

    const pTestToggleSidebarCommandOnInit = async (editor: Editor) => {
      await Waiter.pTryUntil('Checking sidebar callbacks', () => store.assertEq('Asserting sidebar callbacks', [
        { name: 'mysidebar1:render', index: 0 },
        { name: 'mysidebar1:hide', index: 0 },
        { name: 'mysidebar1:show', index: 0 }
      ]));
      await pExecCommandAndAssertEvents(editor, 'mysidebar1', [{ name: 'mysidebar1:hide', index: 0 }]);
    };

    context('static sidebar', () => {
      const hook = setupEditorHook('static');
      it('TINY-11178: Toggle sidebar command on init event test', () => pTestToggleSidebarCommandOnInit(hook.editor()));
    });

    context('floating sidebar', () => {
      const hook = setupEditorHook('floating');
      it('TINYMCE-14783: Toggle sidebar command on init event test', () => pTestToggleSidebarCommandOnInit(hook.editor()));
    });
  });

  const assertButtonEnabled = (selector: string) => UiFinder.notExists(SugarBody.body(), `[data-mce-name="${selector}"][aria-disabled="true"]`);

  context('Sidebar toggle button', () => {
    const setupEditorHook = (sidebarType: 'floating' | 'static') => {
      return TinyHooks.bddSetup<Editor>({
        base_url: '/project/tinymce/js/tinymce',
        sidebar_type: sidebarType,
        toolbar: 'mysidebar1',
        setup: (editor: Editor) => {
          const handleSetup = (eventName: string) => (api: Sidebar.SidebarInstanceApi) => {
            store.clear();
            api.element().appendChild(SugarElement.fromHtml('<div style="width: 200px; background: red;"></div>').dom);
            logEvent(eventName, api);
            return Fun.noop;
          };
          editor.ui.registry.addSidebar('mysidebar1', {
            tooltip: 'My sidebar 1',
            icon: 'bold',
            onSetup: handleSetup('mysidebar1:render'),
            onShow: (api) => logEvent('mysidebar1:show', api),
            onHide: (api) => logEvent('mysidebar1:hide', api)
          });
        }
      });
    };

    const pTestToggleButtonInReadonlyMode = async (editor: Editor) => {
      assertButtonEnabled('mysidebar1');
      editor.execCommand('ToggleSidebar', false, 'mysidebar1');
      await Waiter.pTryUntil('Checking sidebar callbacks', () => store.assertEq('Asserting sidebar callbacks', [
        { name: 'mysidebar1:render', index: 0 },
        { name: 'mysidebar1:hide', index: 0 },
        { name: 'mysidebar1:show', index: 0 }
      ]));
      await pExecCommandAndAssertEvents(editor, 'mysidebar1', [{ name: 'mysidebar1:hide', index: 0 }]);

      editor.mode.set('readonly');
      assertButtonEnabled('mysidebar1');
      editor.execCommand('ToggleSidebar', false, 'mysidebar1');
      await Waiter.pTryUntil('Checking sidebar callbacks', () => store.assertEq('Asserting sidebar callbacks', [
        { name: 'mysidebar1:hide', index: 0 },
        { name: 'mysidebar1:show', index: 0 }
      ]));
      await pExecCommandAndAssertEvents(editor, 'mysidebar1', [{ name: 'mysidebar1:hide', index: 0 }]);

      editor.mode.set('readonly');
      assertButtonEnabled('mysidebar1');

      editor.mode.set('design');
    };

    context('static sidebar', () => {
      const hook = setupEditorHook('static');
      it('TINY-11211: Toggle sidebar button should be disabled in readonly mode', () => pTestToggleButtonInReadonlyMode(hook.editor()));
    });

    context('floating sidebar', () => {
      const hook = setupEditorHook('floating');
      it('TINYMCE-14783: Toggle sidebar button should be disabled in readonly mode', () => pTestToggleButtonInReadonlyMode(hook.editor()));
    });
  });

  context('Sidebar toggle should not scroll to caret', () => {
    const hook = TinyHooks.bddSetupLight<Editor>({
      base_url: '/project/tinymce/js/tinymce',
      height: 300,
      toolbar: 'bold mysidebar1',
      setup: (editor: Editor) => {
        editor.ui.registry.addSidebar('mysidebar1', {
          tooltip: 'My sidebar 1',
          icon: 'comment',
          onSetup: (api: Sidebar.SidebarInstanceApi) => {
            api.element().appendChild(SugarElement.fromHtml('<div style="width: 200px;">Test</div>').dom);
            return Fun.noop;
          },
          onShow: Fun.noop,
          onHide: Fun.noop
        });
      }
    });

    const blurEditor = () => {
      const body = SugarBody.body();
      body.dom.focus();
    };

    const pToggleSidebar = async (editor: Editor): Promise<void> => {
      TinyUiActions.clickOnToolbar(editor, 'button[aria-label="My sidebar 1"]');
      await Waiter.pWait(100);
    };

    afterEach(async () => {
      const editor = hook.editor();
      if (editor.queryCommandValue('ToggleSidebar') === 'mysidebar1') {
        await pToggleSidebar(editor);
      }
    });

    it('TINYMCE-14765: Opening sidebar from toolbar does not scroll when editor unfocused', async () => {
      const editor = hook.editor();
      editor.setContent('<p>top</p><p style="height: 1000px">spacer</p><p>bottom</p>');
      editor.selection.select(editor.getBody().lastChild as Element);
      editor.getWin().scrollTo(0, 0);
      blurEditor();
      const scrollY = editor.getWin().scrollY;
      await pToggleSidebar(editor);
      Assertions.assertEq('Should not scroll', scrollY, editor.getWin().scrollY);
    });

    it('TINYMCE-14765: Closing sidebar from toolbar does not scroll when editor unfocused', async () => {
      const editor = hook.editor();
      editor.setContent('<p>top</p><p style="height: 1000px">spacer</p><p>bottom</p>');
      await pToggleSidebar(editor);
      editor.selection.select(editor.getBody().lastChild as Element);
      editor.getWin().scrollTo(0, 0);
      blurEditor();
      const scrollY = editor.getWin().scrollY;
      await pToggleSidebar(editor);
      Assertions.assertEq('Should not scroll', scrollY, editor.getWin().scrollY);
    });

    it('TINYMCE-14765: Bold from toolbar still scrolls when editor unfocused', async function () {
      // Firefox does not scroll the selection into view when the toolbar click refocuses the editor
      if (Env.browser.isFirefox()) {
        this.skip();
      }
      const editor = hook.editor();
      editor.setContent('<p>top</p><p style="height: 1000px">spacer</p><p>bottom</p>');
      editor.selection.select(editor.getBody().lastChild as Element);
      editor.getWin().scrollTo(0, 0);
      blurEditor();
      const scrollY = editor.getWin().scrollY;
      TinyUiActions.clickOnToolbar(editor, 'button[aria-label="Bold"]');
      await Waiter.pTryUntil('Bold from the toolbar should focus the editor and scroll the selection into view', () => {
        Assertions.assertEq('Should be focused', true, editor.hasFocus());
        Assertions.assertEq('Should have scrolled', true, editor.getWin().scrollY > scrollY);
      });
    });
  });
});

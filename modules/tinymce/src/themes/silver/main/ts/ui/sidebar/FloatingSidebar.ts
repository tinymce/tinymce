import {
  type AlloyComponent, AlloyEvents, type AlloySpec, Attachment, Behaviour, Composing, GuiFactory, Replacing, SlotContainer,
  type SlotContainerTypes, SystemEvents, Toggling
} from '@ephox/alloy';
import { StructureSchema } from '@ephox/boulder';
import { Sidebar as BridgeSidebar } from '@ephox/bridge';
import { Arr, Cell, Fun, Obj, Optional, Type } from '@ephox/katamari';

import type { EditorEventMap } from 'tinymce/core/api/EventTypes';
import type Observable from 'tinymce/core/api/util/Observable';
import { onControlAttached, onControlDetached } from 'tinymce/themes/silver/ui/controls/Controls';

import * as Events from '../../api/Events';
import { SimpleBehaviours } from '../alien/SimpleBehaviours';

import { setupSidebarDragging } from './dragging/SidebarDragging';

export type FloatingSidebarConfig = Record<string, BridgeSidebar.SidebarSpec>;

const openClass = 'tox-floating-sidebar--open';

const getApi = (comp: AlloyComponent): BridgeSidebar.SidebarInstanceApi => ({
  element: (): HTMLElement => comp.element.dom
});

const makePanels = (parts: SlotContainerTypes.SlotContainerParts, panelConfigs: FloatingSidebarConfig) => {
  const specs = Arr.map(Obj.keys(panelConfigs), (name) => {
    const spec = panelConfigs[name];
    const bridged = StructureSchema.getOrDie(BridgeSidebar.createSidebar(spec));
    return {
      name,
      getApi,
      onSetup: bridged.onSetup,
      onShow: bridged.onShow,
      onHide: bridged.onHide
    };
  });

  return Arr.map(specs, (spec) => {
    const editorOffCell = Cell(Fun.noop);
    return parts.slot(
      spec.name,
      {
        dom: {
          tag: 'div',
          classes: [ 'tox-floating-sidebar__pane' ]
        },
        behaviours: SimpleBehaviours.unnamedEvents([
          onControlAttached(spec, editorOffCell),
          onControlDetached(spec, editorOffCell),
          AlloyEvents.run<SystemEvents.AlloySlotVisibilityEvent>(SystemEvents.slotVisibility(), (sidepanel, se) => {
            const data = se.event;
            const optSidePanelSpec = Arr.find(specs, (config) => config.name === data.name);
            optSidePanelSpec.each((sidePanelSpec) => {
              const handler = data.visible ? sidePanelSpec.onShow : sidePanelSpec.onHide;
              handler(sidePanelSpec.getApi(sidepanel));
            });
          })
        ])
      }
    );
  });
};

const makeSidebar = (panelConfigs: FloatingSidebarConfig) => SlotContainer.sketch((parts) => ({
  dom: {
    tag: 'div',
    classes: [ 'tox-floating-sidebar__pane-container' ]
  },
  components: makePanels(parts, panelConfigs),
  slotBehaviours: SimpleBehaviours.unnamedEvents([
    AlloyEvents.runOnAttached((slotContainer) => SlotContainer.hideAllSlots(slotContainer))
  ])
}));

const setSidebar = (sidebar: AlloyComponent, panelConfigs: FloatingSidebarConfig, showSidebar: string | undefined): void => {
  Replacing.set(sidebar, [ makeSidebar(panelConfigs) ]);

  // Show the default sidebar
  const configKey = showSidebar?.toLowerCase();
  if (Type.isString(configKey) && Obj.has(panelConfigs, configKey)) {
    Composing.getCurrent(sidebar).each((slotContainer) => {
      SlotContainer.showSlot(slotContainer, configKey);
      Toggling.on(sidebar);
    });
  }
};

const toggleSidebar = (sidebar: AlloyComponent, name: string): void => {
  Composing.getCurrent(sidebar).each((slotContainer) => {
    const isClosing = Toggling.isOn(sidebar) && SlotContainer.isShowing(slotContainer, name);
    SlotContainer.hideAllSlots(slotContainer);
    if (isClosing) {
      Toggling.off(sidebar);
    } else {
      SlotContainer.showSlot(slotContainer, name);
      Toggling.on(sidebar);
    }
  });
};

const whichSidebar = (sidebar: AlloyComponent): Optional<string> => {
  if (!Toggling.isOn(sidebar)) {
    return Optional.none();
  }

  return Composing.getCurrent(sidebar).bind((slotContainer) =>
    Arr.find(SlotContainer.getSlotNames(slotContainer), (name) =>
      SlotContainer.isShowing(slotContainer, name)
    )
  );
};

const renderSidebar = (eventDispatcher: Observable<EditorEventMap>): AlloySpec => ({
  dom: {
    tag: 'div',
    classes: [ 'tox-floating-sidebar' ]
  },
  components: [
    // this will be replaced on setSidebar
  ],
  behaviours: Behaviour.derive([
    Replacing.config({}),
    Composing.config({
      find: (comp: AlloyComponent) => {
        const children = Replacing.contents(comp);
        return Arr.head(children);
      }
    }),
    Toggling.config({ toggleClass: openClass }),
    setupSidebarDragging({
      // TODO: TINYMCE-15379
      initialPosition: {
        x: 'var(--tox-private-pad-lg, 24px)',
        y: 'var(--tox-private-pad-lg, 24px)'
      },
      origin: 'top-right',
      allowedOverflow: { horizontal: 0.8, vertical: 0 },
      handleSelector: '[data-mce-floating-sidebar-handle]',
      // TODO: TINYMCE-15379
      declaredSize: {
        width: 'var(--tox-private-floating-sidebar-width)',
        height: 'var(--tox-private-floating-sidebar-height)'
      },
      onDragStart: () => Events.fireSidebarDragStart(eventDispatcher),
      onDragEnd: () => Events.fireSidebarDragEnd(eventDispatcher)
    })
  ])
});

const setup = (sink: AlloyComponent, eventDispatcher: Observable<EditorEventMap>): AlloyComponent => {
  const floatingSidebar = GuiFactory.build(renderSidebar(eventDispatcher));
  Attachment.attach(sink, floatingSidebar);
  return floatingSidebar;
};

export {
  setSidebar,
  toggleSidebar,
  whichSidebar,
  renderSidebar,
  setup
};

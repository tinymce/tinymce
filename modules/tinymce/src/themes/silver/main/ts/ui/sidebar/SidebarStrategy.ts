import type { AlloyComponent } from '@ephox/alloy';
import type { Sidebar as BridgeSidebar } from '@ephox/bridge';
import { Fun } from '@ephox/katamari';

import type { EditorEventMap } from 'tinymce/core/api/EventTypes';
import type Observable from 'tinymce/core/api/util/Observable';

import OuterContainer from '../general/OuterContainer';
import * as FloatingSidebar from '../sidebar/FloatingSidebar';

import type * as Sidebar from './Sidebar';

export type SidebarPanelConfigs = Record<string, BridgeSidebar.SidebarSpec>;

export interface SidebarStrategy {
  readonly setSidebar: (
    panelConfigs: SidebarPanelConfigs,
    showSidebar: string | undefined,
    sizeConstraints: Sidebar.SidebarSizeConstraints,
    eventDispatcher: Observable<EditorEventMap>
  ) => void;
  readonly toggleSidebar: (name: string) => void;
  readonly whichSidebar: () => string | null;
}

const createStaticSidebarStrategy = (outerContainer: AlloyComponent): SidebarStrategy => ({
  setSidebar: (panelConfigs, showSidebar, sizeConstraints, eventDispatcher) => {
    OuterContainer.setSidebar(outerContainer, panelConfigs, showSidebar, sizeConstraints, eventDispatcher);
  },
  toggleSidebar: (name) => {
    OuterContainer.toggleSidebar(outerContainer, name);
  },
  whichSidebar: () => OuterContainer.whichSidebar(outerContainer)
});

const createFloatingSidebarStrategy = (floatingSidebar: AlloyComponent): SidebarStrategy => ({
  setSidebar: (panelConfigs, showSidebar) => {
    FloatingSidebar.setSidebar(floatingSidebar, panelConfigs, showSidebar);
  },
  toggleSidebar: (name) => {
    FloatingSidebar.toggleSidebar(floatingSidebar, name);
  },
  whichSidebar: () => FloatingSidebar.whichSidebar(floatingSidebar).getOrNull()
});

const createNoopSidebarStrategy = (): SidebarStrategy => ({
  setSidebar: Fun.noop,
  toggleSidebar: Fun.noop,
  whichSidebar: Fun.constant(null)
});

export {
  createFloatingSidebarStrategy,
  createNoopSidebarStrategy,
  createStaticSidebarStrategy
};

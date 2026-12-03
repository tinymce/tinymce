import type { ItemTypes } from '@ephox/alloy';
import type { Menu } from '@ephox/bridge';
import { Obj, type Optional } from '@ephox/katamari';

import type { UiFactoryBackstage } from '../../../../backstage/Backstage';

import { renderChoiceGrid } from './ChoiceGrid';
import { renderColorSwatchItem } from './ColorSwatchItem';
import { renderImageSelector } from './ImageSelector';
import { renderInsertTableMenuItem } from './InsertTableMenuItem';

const fancyMenuItems: Record<keyof Menu.FancyActionArgsMap, (mi: any, bs: UiFactoryBackstage) => ItemTypes.WidgetItemSpec> = {
  inserttable: renderInsertTableMenuItem,
  colorswatch: renderColorSwatchItem,
  imageselect: renderImageSelector,
  choicegrid: renderChoiceGrid
};

const renderFancyMenuItem = (spec: Menu.FancyMenuItem, backstage: UiFactoryBackstage): Optional<ItemTypes.WidgetItemSpec> =>
  Obj.get(fancyMenuItems, spec.fancytype).map((render) => render(spec, backstage));

export {
  renderFancyMenuItem
};

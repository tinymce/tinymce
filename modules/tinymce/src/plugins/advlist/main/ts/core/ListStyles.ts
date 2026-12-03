import { Arr, Obj, Optionals, Type } from '@ephox/katamari';

import type Editor from 'tinymce/core/api/Editor';

import * as ListUtils from './ListUtils';

export const enum ListType {
  OrderedList = 'OL',
  UnorderedList = 'UL'
}

// Must be symmetric: each alias is listed in both directions.
const listStyleTypeAliases: Record<string, string> = {
  'lower-latin': 'lower-alpha',
  'upper-latin': 'upper-alpha',
  'lower-alpha': 'lower-latin',
  'upper-alpha': 'upper-latin'
};

const styleValueToText = (styleValue: string): string => {
  return styleValue.replace(/\-/g, ' ').replace(/\b\w/g, (chr) => {
    return chr.toUpperCase();
  });
};

const normalizeStyleValue = (styleValue: string | undefined): string =>
  Type.isNullable(styleValue) || styleValue === 'default' ? '' : styleValue;

const getStyleIconName = (nodeName: ListType, styleValue: string): string => {
  const iconStyle = nodeName === ListType.OrderedList ? 'num' : 'bull';
  const iconName = styleValue === 'decimal' ? 'default' : styleValue;
  return 'list-' + iconStyle + '-' + iconName;
};

// Tells whether the (normalized) style value matches the selected list style. The value also matches when it is an
// alias of the selected style (e.g. `lower-alpha` for a selected `lower-latin`), unless the configured styles contain
// the selected style themselves, so that only one item is selected.
const isStyleSelected = (styles: string[], selectedStyle: string, value: string): boolean =>
  value === selectedStyle || (Optionals.is(Obj.get(listStyleTypeAliases, selectedStyle), value) && !Arr.contains(styles, selectedStyle));

// Returns a predicate telling whether the (normalized) style value matches the list style of the selection.
const makeStyleSelectedPredicate = (editor: Editor, styles: string[]): (value: string) => boolean =>
  (value) => ListUtils.getSelectedStyleType(editor).exists((selectedStyle) => isStyleSelected(styles, selectedStyle, value));

export {
  styleValueToText,
  normalizeStyleValue,
  getStyleIconName,
  isStyleSelected,
  makeStyleSelectedPredicate
};

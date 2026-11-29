import type { TypeaheadDetail } from '../types/TypeaheadTypes';

const isListbox = (detail: TypeaheadDetail): boolean =>
  detail.listRole.exists((role) => role === 'listbox');

export {
  isListbox
};

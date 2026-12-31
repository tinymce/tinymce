import { Type } from '@ephox/katamari';

import type Editor from 'tinymce/core/api/Editor';
import type { EditorOptions } from 'tinymce/core/api/OptionTypes';

const option: {
  <K extends keyof EditorOptions>(name: K): (editor: Editor) => EditorOptions[K];
  <T>(name: string): (editor: Editor) => T;
} = (name: string) => (editor: Editor) =>
  editor.options.get(name);

const register = (editor: Editor): void => {
  const registerOption = editor.options.register;

  registerOption('nonbreaking_force_tab', {
    processor: (value) => {
      if (Type.isBoolean(value)) {
        return { value: value ? 3 : 0, valid: true };
      } else if (Type.isNumber(value)) {
        return { value, valid: true };
      } else {
        return { valid: false, message: 'Must be a boolean or number.' };
      }
    },
    default: false
  });

  registerOption('nonbreaking_wrap', {
    processor: 'boolean',
    default: true
  });
};

const getKeyboardSpaces = option<number>('nonbreaking_force_tab');
const shouldIndentOnTab = option<boolean>('lists_indent_on_tab');
const wrapNbsps = option<boolean>('nonbreaking_wrap');

export {
  register,
  getKeyboardSpaces,
  shouldIndentOnTab,
  wrapNbsps
};

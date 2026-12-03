import type Editor from 'tinymce/core/api/Editor';

const getListCommand = (listName: string): string =>
  listName === 'UL' ? 'InsertUnorderedList' : 'InsertOrderedList';

const applyListFormat = (editor: Editor, listName: string, styleValue: false | string): void => {
  const cmd = getListCommand(listName);
  editor.execCommand(cmd, false, styleValue === false ? null : { 'list-style-type': styleValue });
};

// Used by the single style controls: removes rather than applies if a list of the same type is selected
const toggleListFormat = (editor: Editor, listName: string, styleValue: string): void => {
  const cmd = getListCommand(listName);
  if (editor.queryCommandState(cmd) || styleValue === '') {
    editor.execCommand(cmd);
  } else {
    applyListFormat(editor, listName, styleValue);
  }
};

export {
  getListCommand,
  applyListFormat,
  toggleListFormat
};

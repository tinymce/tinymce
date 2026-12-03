import type Editor from 'tinymce/core/api/Editor';
import type AstNode from 'tinymce/core/api/html/Node';

import * as Options from '../api/Options';

import { EditorParser } from './Parser';

const parseAndSanitize = (editor: Editor, html: string): AstNode => {
  const getEditorOption = editor.options.get;
  const sanitize = getEditorOption('xss_sanitization');
  const validate = Options.shouldFilterHtml(editor);
  return EditorParser(editor, { sanitize, validate }).parse(html);
};

export {
  parseAndSanitize
};

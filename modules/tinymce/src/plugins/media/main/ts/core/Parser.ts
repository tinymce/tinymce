import type Editor from 'tinymce/core/api/Editor';
import DomParser, { type DomParserSettings } from 'tinymce/core/api/html/DomParser';
import type Schema from 'tinymce/core/api/html/Schema';

import * as Options from '../api/Options';

export const Parser = (schema?: Schema, settings: DomParserSettings = {}): DomParser => DomParser({
  forced_root_block: false,
  validate: false,
  allow_conditional_comments: true,
  ...settings
}, schema);

// TINYMCE-15349: Content that the plugin parses again for the editor gets the same iframe sandboxing
// and embed conversion as content parsed by the editor itself.
export const EditorParser = (editor: Editor, settings: DomParserSettings = {}): DomParser => Parser(editor.schema, {
  sandbox_iframes: Options.shouldSandboxIframes(editor),
  sandbox_iframes_exclusions: Options.getSandboxIframesExclusions(editor),
  convert_unsafe_embeds: Options.shouldConvertUnsafeEmbeds(editor),
  ...settings
});

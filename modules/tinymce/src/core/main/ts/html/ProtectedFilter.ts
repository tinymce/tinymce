import { Arr, Optional } from '@ephox/katamari';

import type Editor from '../api/Editor';

const base64Marker = 'mce:protected-base64 ';
const legacyMarker = 'mce:protected ';

const encode = (str: string): string =>
  window.btoa(Arr.foldl(new window.TextEncoder().encode(str), (acc, charCode) => acc + String.fromCharCode(charCode), ''));

const decodeBase64 = (str: string): Optional<string> => {
  try {
    const bytes = Uint8Array.from(window.atob(str), (char) => char.charCodeAt(0));
    return Optional.some(new window.TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
  } catch {
    return Optional.none();
  }
};

const setupInputFiltering = (editor: Editor, protect: RegExp[]): void => {
  editor.on('BeforeSetContent', (e) => {
    Arr.each(protect, (pattern) => {
      e.content = e.content.replace(pattern, (str) => {
        return '<!--' + base64Marker + encode(str) + '-->';
      });
    });
  });
};

const setupOutputFiltering = (editor: Editor, protect: RegExp[]): void => {
  editor.serializer.addNodeFilter('#comment', (nodes) => {
    let i = nodes.length;
    while (i--) {
      const node = nodes[i];
      const value = node.value;

      if (value?.startsWith(base64Marker) || value?.startsWith(legacyMarker)) {
        const decoded = value.startsWith(base64Marker)
          ? decodeBase64(value.slice(base64Marker.length))
          : Optional.some(window.unescape(value.slice(legacyMarker.length)));
        const validHtml = decoded.filter((protectedHtml) => Arr.exists(protect, (pattern) => {
          const matches = protectedHtml.match(pattern);
          return matches !== null && matches[0].length === protectedHtml.length;
        }));

        validHtml.fold(
          () => {
            node.remove();
          },
          (protectedHtml) => {
            node.name = '#text';
            node.type = 3;
            node.raw = true;
            node.value = protectedHtml;
          }
        );
      }
    }
  });
};

export const registerProtectedHtmlFilters = (editor: Editor, protect: RegExp[]): void => {
  setupInputFiltering(editor, protect);
  setupOutputFiltering(editor, protect);
};

import { Keys } from '@ephox/agar';
import { describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { TinyAssertions, TinyContentActions, TinyHooks, TinySelections } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';

describe('browser.tinymce.core.newline.NewlineInLiTest', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce'
  }, [], true);

  const testEnterMidTextAboveNestedList = (listTag: 'ul' | 'ol') => {
    const editor = hook.editor();
    editor.setContent(`<${listTag}><li>abc 123<${listTag}><li>nested</li></${listTag}></li></${listTag}>`);
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 'abc'.length);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, [
      `<${listTag}>`,
      '<li>abc</li>',
      '<li>&nbsp;123',
      `<${listTag}>`,
      '<li>nested</li>',
      `</${listTag}>`,
      '</li>',
      `</${listTag}>`
    ].join('\n'));
    TinyAssertions.assertCursor(editor, [ 0, 1, 0 ], 0);
  };

  it('TINY-12102: pressing enter in p inside li should insert a bogus br in new li', () => {
    const editor = hook.editor();
    editor.setContent(
      '<ul>'
        + '<li><p>One</p></li>'
        + '<li>'
          + '<p>Two</p>'
          + '<ul>'
            + '<li>One sub</li>'
            + '<li>Two sub</li>'
          + '</ul>'
        + '</li>'
      + '</ul>'
    );
    TinySelections.setCursor(editor, [ 0, 1, 0, 0 ], 'Two'.length);
    TinyContentActions.keydown(editor, Keys.enter());

    const expectedContent = [ '<ul>',
      '<li>',
      '<p>One</p>',
      '</li>',
      '<li>',
      '<p>Two</p>',
      '</li>',
      '<li>',
      '<p><br data-mce-bogus="1"></p>',
      '<ul>',
      '<li>One sub</li>',
      '<li>Two sub</li>',
      '</ul>',
      '</li>',
      '</ul>' ].join('');
    TinyAssertions.assertContent(editor, expectedContent, { format: 'raw' });
    TinyAssertions.assertCursor(editor, [ 0, 2, 0 ], 0);
  });

  it('TINY-12102: pressing enter in div inside li should insert nbsp in new li', () => {
    const editor = hook.editor();
    editor.setContent(
      '<ul>'
        + '<li><div>Item1</div></li>'
        + '<li>'
          + '<div>Item2'
              + '<ul>'
                + '<li>level2</li>'
                + '<li>level2</li>'
                + '<li>level2</li>'
              + '</ul>'
            + '</div>'
        + '</li>'
        + '<li><div>Item3</div></li>'
      + '</ul>'
    );
    TinySelections.setCursor(editor, [ 0, 1, 0, 0 ], 'Item2'.length);
    TinyContentActions.keydown(editor, Keys.enter());

    const expectedContent = [ '<ul>',
      '<li>',
      '<div>Item1</div>',
      '</li>',
      '<li>',
      '<div>Item2</div>',
      '</li>',
      '<li>',
      '<div>&nbsp;',
      '<ul>',
      '<li>level2</li>',
      '<li>level2</li>',
      '<li>level2</li>',
      '</ul>',
      '</div>',
      '</li>',
      '<li>',
      '<div>Item3</div>',
      '</li>',
      '</ul>' ].join('\n');
    TinyAssertions.assertContent(editor, expectedContent);
    TinyAssertions.assertCursor(editor, [ 0, 2, 0, 0 ], 0);
  });

  it('TINY-12102: pressing enter in multiple nested spans in p inside li should insert bogus br in new li', () => {
    const editor = hook.editor();
    editor.setContent(
      '<ul>'
        + '<li><p>One</p></li>'
        + '<li>'
         + '<p>'
            + '<span style="font-size: 24pt;">'
              + '<span style="background: red;">'
                + 'Two'
              + '</span>'
            + '</span>'
          + '</p>'
          + '<ul>'
            + '<li>One sub</li>'
            + '<li>Two sub</li>'
          + '</ul>'
          + '</li>'
          + '</ul>'
    );
    TinySelections.setCursor(editor, [ 0, 1, 0, 0, 0, 0 ], 'Two'.length);
    TinyContentActions.keydown(editor, Keys.enter());
    const expectedContent = [
      '<ul>',
      '<li><p>One</p></li>',
      '<li>',
      '<p>',
      '<span style="font-size: 24pt;" data-mce-style="font-size: 24pt;">',
      '<span style="background: red;" data-mce-style="background: red;">Two</span>',
      '</span>',
      '</p>',
      '</li>',
      '<li>',
      '<p>',
      '<span style="font-size: 24pt;" data-mce-style="font-size: 24pt;">',
      '<span style="background: red;" data-mce-style="background: red;"><br data-mce-bogus="1"></span>',
      '</span>',
      '</p>',
      '<ul><li>One sub</li><li>Two sub</li></ul>',
      '</li>',
      '</ul>' ].join('');
    TinyAssertions.assertContent(editor, expectedContent, { format: 'raw' });
    TinyAssertions.assertCursor(editor, [ 0, 2, 0, 0, 0 ], 0);
  });

  it('TINY-12830: should split list item at cursor position when pressing enter', () => {
    const editor = hook.editor();
    editor.setContent('<ul><li>This is a paragraph</li></ul>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 'Th'.length);
    TinyContentActions.keydown(editor, Keys.enter());
    TinyAssertions.assertContent(editor, [ '<ul>', '<li>Th</li>', '<li>is is a paragraph</li>', '</ul>' ].join('\n'));
    TinyAssertions.assertCursor(editor, [ 0, 1, 0 ], 0);
  });

  it('TINY-12830: should split list item using mceInsertNewline command without throwing error', () => {
    const editor = hook.editor();
    editor.setContent('<ul><li>This is a paragraph</li></ul>');
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 'Th'.length);
    assert.doesNotThrow(() => editor.execCommand('mceInsertNewline'));
    TinyAssertions.assertContent(editor, [ '<ul>', '<li>Th</li>', '<li>is is a paragraph</li>', '</ul>' ].join('\n'));
    TinyAssertions.assertCursor(editor, [ 0, 1, 0 ], 0);
  });

  it('TINY-13224: font-size should be applied to a new list item in a unordered list when pressing Enter key', () => {
    const editor = hook.editor();
    editor.setContent(
      `<ul>
        <li style="font-size: 24pt;">This is a paragraph</li>
      </ul>`
    );
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 'This is a paragraph'.length);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, [ '<ul>', '<li style="font-size: 24pt;">This is a paragraph</li>', '<li style="font-size: 24pt;">&nbsp;</li>', '</ul>' ].join('\n'));
    TinyAssertions.assertCursor(editor, [ 0, 1 ], 0);
  });

  it('TINY-13224: font-size should be applied to a new list item in an ordered list when pressing Enter key', () => {
    const editor = hook.editor();
    editor.setContent(
      `<ol>
        <li style="font-size: 20pt;">This is a paragraph</li>
      </ol>`
    );
    TinySelections.setCursor(editor, [ 0, 0, 0 ], 'This is a paragraph'.length);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, [ '<ol>', '<li style="font-size: 20pt;">This is a paragraph</li>', '<li style="font-size: 20pt;">&nbsp;</li>', '</ol>' ].join('\n'));
    TinyAssertions.assertCursor(editor, [ 0, 1 ], 0);
  });

  it('TINY-13324: font-size should be applied to a new list item that has a sub list in it pressing Enter key', async () => {
    const editor = hook.editor();
    editor.setContent(
      '<ul>'
        + '<li><p>One</p></li>'
        + '<li style="font-weight: bold; font-style: italic;">'
          + '<span style="text-decoration: underline;">'
              + '<em>'
                  + '<strong>'
                      + '<span style="background-color: rgb(224, 62, 45);">Two</span>'
                  + '</strong>'
              + '</em>'
          + '</span>'
          + '<ul>'
              + '<li style="font-weight: bold; font-style: italic;">'
                  + '<span style="text-decoration: underline;">'
                      + '<em>'
                          + '<strong>'
                              + '<span style="background-color: rgb(224, 62, 45);">sub item 1</span>'
                          + '</strong>'
                      + '</em>'
                  + '</span>'
              + '</li>'
          + '</ul>'
      + '</li>' +
      '</ul>'
    );
    TinySelections.setCursor(editor, [ 0, 1, 0, 0, 0, 0, 0 ], 'Two'.length);
    TinyContentActions.keydown(editor, Keys.enter());
    await TinyContentActions.pType(editor, 'abc');

    const expectedContent = [ '<ul>',
      '<li>', '<p>One</p>', '</li>',
      '<li style="font-weight: bold; font-style: italic;"><span style="text-decoration: underline;"><em><strong><span style="background-color: #e03e2d;">Two</span></strong></em></span></li>',
      '<li style="font-weight: bold; font-style: italic;"><span style="text-decoration: underline;"><em><strong><span style="background-color: #e03e2d;">abc</span></strong></em></span>',
      '<ul>',
      '<li style="font-weight: bold; font-style: italic;"><span style="text-decoration: underline;"><em><strong><span style="background-color: #e03e2d;">sub item 1</span></strong></em></span></li>',
      '</ul>',
      '</li>',
      '</ul>'
    ].join('\n');
    TinyAssertions.assertContent(editor, expectedContent);
    TinyAssertions.assertCursor(editor, [ 0, 2, 0, 0, 0, 0, 0 ], 'abc'.length);
  });

  it('TINYMCE-15397: pressing Enter mid-text in an unordered list item above a nested list should move the text after the caret into the new item', () =>
    testEnterMidTextAboveNestedList('ul')
  );

  it('TINYMCE-15397: pressing Enter mid-text in an ordered list item above a nested list should move the text after the caret into the new item', () =>
    testEnterMidTextAboveNestedList('ol')
  );

  it('TINYMCE-15397: pressing Enter mid-text in formatted text above a nested list should keep the text and its formatting in the new item', () => {
    const editor = hook.editor();
    editor.setContent('<ul><li><strong>abc 123</strong><ul><li>nested</li></ul></li></ul>');
    TinySelections.setCursor(editor, [ 0, 0, 0, 0 ], 'abc'.length);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, [
      '<ul>',
      '<li><strong>abc</strong></li>',
      '<li><strong>&nbsp;123</strong>',
      '<ul>',
      '<li>nested</li>',
      '</ul>',
      '</li>',
      '</ul>'
    ].join('\n'));
    TinyAssertions.assertCursor(editor, [ 0, 1, 0, 0 ], 0);
  });

  Arr.each([
    { command: 'Bold', tag: 'strong', style: 'font-weight: bold;' },
    { command: 'Italic', tag: 'em', style: 'font-style: italic;' }
  ], ({ command, tag, style }) => {
    it(`TINYMCE-13035: leaving a list item formatted with ${command} should not carry the style into the new paragraph`, async () => {
      const editor = hook.editor();
      const list = `<ul>\n<li style="${style}"><${tag}>abc</${tag}></li>\n</ul>`;
      editor.setContent('<ul><li>abc</li></ul>');
      TinySelections.setSelection(editor, [ 0, 0, 0 ], 0, [ 0, 0, 0 ], 'abc'.length);
      editor.execCommand(command);
      TinyAssertions.assertContent(editor, list);

      TinySelections.setCursor(editor, [ 0, 0, 0, 0 ], 'abc'.length);
      TinyContentActions.keydown(editor, Keys.enter());
      TinyContentActions.keydown(editor, Keys.enter());
      editor.execCommand(command);
      await TinyContentActions.pType(editor, 'def');
      TinyAssertions.assertContent(editor, `${list}\n<p>def</p>`);

      TinySelections.select(editor, 'p', []);
      editor.execCommand(command);
      TinyAssertions.assertContent(editor, `${list}\n<p><${tag}>def</${tag}></p>`);
    });
  });

  it('TINYMCE-13035: leaving the first list item should not copy its styles to the new paragraph', () => {
    const editor = hook.editor();
    editor.setContent('<ul><li style="font-weight: bold;">&nbsp;</li><li>abc</li></ul>');
    TinySelections.setCursor(editor, [ 0, 0 ], 0);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, '<p>&nbsp;</p>\n<ul>\n<li>abc</li>\n</ul>');
  });

  it('TINYMCE-13035: leaving the last list item should not copy its styles to the new paragraph', () => {
    const editor = hook.editor();
    editor.setContent('<ul><li style="font-style: italic; color: red;">abc</li><li style="font-style: italic; color: red;">&nbsp;</li></ul>');
    TinySelections.setCursor(editor, [ 0, 1 ], 0);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, '<ul>\n<li style="font-style: italic; color: red;">abc</li>\n</ul>\n<p>&nbsp;</p>');
  });

  it('TINYMCE-13035: leaving a middle list item should not copy its styles to the paragraph that splits the list', () => {
    const editor = hook.editor();
    editor.setContent('<ul><li>a</li><li style="font-weight: bold;">&nbsp;</li><li>b</li></ul>');
    TinySelections.setCursor(editor, [ 0, 1 ], 0);
    TinyContentActions.keydown(editor, Keys.enter());

    TinyAssertions.assertContent(editor, '<ul>\n<li>a</li>\n</ul>\n<p>&nbsp;</p>\n<ul>\n<li>b</li>\n</ul>');
  });
});

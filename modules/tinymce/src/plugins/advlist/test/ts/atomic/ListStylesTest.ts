import { context, describe, it } from '@ephox/bedrock-client';
import { assert } from 'chai';

import * as ListStyles from 'tinymce/plugins/advlist/core/ListStyles';

describe('atomic.tinymce.plugins.advlist.ListStylesTest', () => {
  context('isStyleSelected', () => {
    const testIsStyleSelected = (styles: string[], selectedStyle: string, value: string, expected: boolean) =>
      assert.equal(
        ListStyles.isStyleSelected(styles, selectedStyle, value),
        expected,
        `styles: [${styles.join(', ')}], selected: ${selectedStyle}, value: ${value}`
      );

    it('TINYMCE-15329: matches the selected style exactly', () => {
      testIsStyleSelected([ 'disc', 'circle' ], 'disc', 'disc', true);
      testIsStyleSelected([ 'lower-alpha', 'lower-latin' ], 'lower-latin', 'lower-latin', true);
      testIsStyleSelected([ 'lower-alpha', 'lower-latin' ], 'lower-alpha', 'lower-alpha', true);
      testIsStyleSelected([ '', 'lower-alpha' ], '', '', true);
    });

    it('TINYMCE-15329: does not match an unrelated style', () => {
      testIsStyleSelected([ 'disc', 'circle' ], 'disc', 'circle', false);
      testIsStyleSelected([ 'decimal', 'lower-roman' ], 'decimal', 'lower-roman', false);
      testIsStyleSelected([ 'lower-alpha', 'upper-alpha' ], 'lower-latin', 'upper-alpha', false);
      testIsStyleSelected([ '', 'lower-alpha' ], '', 'lower-alpha', false);
    });

    it('TINYMCE-15329: matches the alias of the selected style when the selected style is not configured', () => {
      testIsStyleSelected([ 'lower-alpha' ], 'lower-latin', 'lower-alpha', true);
      testIsStyleSelected([ 'lower-latin' ], 'lower-alpha', 'lower-latin', true);
      testIsStyleSelected([ 'upper-alpha' ], 'upper-latin', 'upper-alpha', true);
      testIsStyleSelected([ 'upper-latin' ], 'upper-alpha', 'upper-latin', true);
    });

    it('TINYMCE-15329: does not match the alias of the selected style when the selected style is configured', () => {
      testIsStyleSelected([ 'lower-alpha', 'lower-latin' ], 'lower-latin', 'lower-alpha', false);
      testIsStyleSelected([ 'lower-alpha', 'lower-latin' ], 'lower-alpha', 'lower-latin', false);
      testIsStyleSelected([ 'upper-alpha', 'upper-latin' ], 'upper-latin', 'upper-alpha', false);
      testIsStyleSelected([ 'upper-alpha', 'upper-latin' ], 'upper-alpha', 'upper-latin', false);
    });
  });
});

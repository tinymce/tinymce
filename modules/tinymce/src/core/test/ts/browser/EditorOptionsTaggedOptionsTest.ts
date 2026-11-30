import { ConsoleReader } from '@ephox/agar';
import { afterEach, beforeEach, context, describe, it } from '@ephox/bedrock-client';
import { TinyHooks } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import * as EditorOptions from 'tinymce/core/api/EditorOptions';

describe('browser.tinymce.core.EditorOptionsTaggedOptionsTest', () => {
  const hook = TinyHooks.bddSetupLight<Editor>({
    base_url: '/project/tinymce/js/tinymce'
  }, []);

  const create = (initialOptions: Record<string, unknown> = {}): EditorOptions.Options =>
    EditorOptions.create(hook.editor(), initialOptions);

  const createWithTaggedOptions = (): EditorOptions.Options => {
    const options = create({ a_option: 'a', b_option: 'b' });

    options.register('a_option', { processor: 'string', tags: [ 'a', 'content' ] });
    options.register('a_ui_option', { processor: 'string', default: 'ui', tags: [ 'a' ] });
    options.register('b_option', { processor: 'string', tags: [ 'a', 'b', 'content' ] });
    options.register('untagged_option', { processor: 'string', default: 'untagged' });
    options.register('empty_tags_option', { processor: 'string', default: 'empty', tags: [] });

    return options;
  };

  const aOption = { name: 'a_option', value: 'a', tags: [ 'a', 'content' ] };
  const aUiOption = { name: 'a_ui_option', value: 'ui', tags: [ 'a' ] };
  const bOption = { name: 'b_option', value: 'b', tags: [ 'a', 'b', 'content' ] };

  it('TINYMCE-14989: should return only the tagged options, with their values and tags, when not filtering by tags', () => {
    const options = createWithTaggedOptions();

    assert.sameDeepMembers(options.getTaggedOptions(), [ aOption, aUiOption, bOption ], 'Without a filter');
    assert.sameDeepMembers(options.getTaggedOptions({}), [ aOption, aUiOption, bOption ], 'With a filter without tags');
  });

  it('TINYMCE-14989: should only return the options with at least one of the listed tags', () => {
    const options = createWithTaggedOptions();

    assert.sameDeepMembers(options.getTaggedOptions({ tags: [ 'content' ] }), [ aOption, bOption ], 'content tag');
    assert.sameDeepMembers(options.getTaggedOptions({ tags: [ 'b' ] }), [ bOption ], 'b tag');
    assert.sameDeepMembers(options.getTaggedOptions({ tags: [ 'b', 'content' ] }), [ aOption, bOption ], 'Several tags');
    assert.deepEqual(options.getTaggedOptions({ tags: [ 'unknown' ] }), [], 'Unknown tag');
    assert.deepEqual(options.getTaggedOptions({ tags: [] }), [], 'Empty tags list');
  });

  it('TINYMCE-14989: should return the current processed values of the options', () => {
    const options = create({ initial: 'initial', processed: 'a b' });
    const tags = [ 'content' ];

    options.register('initial', { processor: 'string', tags });
    options.register('processed', { processor: 'string[]', tags });
    options.register('defaulted', { processor: 'string', default: 'default', tags });
    options.register('updated', { processor: 'string', default: 'default', tags });
    options.register('reverted', { processor: 'string', default: 'default', tags });
    options.register('empty', { processor: 'string', tags });

    options.set('updated', 'updated');
    options.set('reverted', 'updated');
    options.unset('reverted');

    assert.sameDeepMembers(options.getTaggedOptions(), [
      { name: 'initial', value: 'initial', tags },
      { name: 'processed', value: [ 'a', 'b' ], tags },
      { name: 'defaulted', value: 'default', tags },
      { name: 'updated', value: 'updated', tags },
      { name: 'reverted', value: 'default', tags },
      { name: 'empty', value: undefined, tags }
    ]);
  });

  it('TINYMCE-14989: should keep its own copy of the tags, with each tag only once', () => {
    const options = create();
    const tags = [ 'content', 'a', 'content' ];

    options.register('option', { processor: 'string', tags });
    tags.push('registered');
    options.getTaggedOptions()[0].tags.push('returned');

    assert.deepEqual(options.getTaggedOptions(), [{ name: 'option', value: undefined, tags: [ 'content', 'a' ] }]);
  });

  context('Invalid tags', () => {
    const consoleReader = ConsoleReader.setup();

    beforeEach(() => {
      consoleReader.before();
    });

    afterEach(() => {
      consoleReader.after();
    });

    it('TINYMCE-14989: should log an error and register the option without tags when the tags are not a string array', () => {
      const options = create({ string_tags: 'value' });

      options.register('string_tags', { processor: 'string', tags: 'content' as unknown as string[] });
      options.register('mixed_tags', { processor: 'string', tags: [ 'content', 1 ] as unknown as string[] });

      assert.deepEqual(options.getTaggedOptions(), []);
      assert.equal(options.get('string_tags'), 'value', 'Should still register the option');
      assert.deepEqual(consoleReader.errorMessages, [
        'Invalid tags passed for the "string_tags" option. The tags must be a string[].',
        'Invalid tags passed for the "mixed_tags" option. The tags must be a string[].'
      ]);
    });
  });
});

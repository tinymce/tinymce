import { before, describe, it } from '@ephox/bedrock-client';
import { McEditor } from '@ephox/wrap-mcagar';
import { assert } from 'chai';

import type Editor from 'tinymce/core/api/Editor';
import Plugin from 'tinymce/plugins/autosave/Plugin';

describe('browser.tinymce.plugins.autosave.AutoSaveOptionsTest', () => {
  before(() => {
    Plugin();
  });

  const DEFAULT_INTERVAL = 30000;
  const DEFAULT_RETENTION = 1200000;

  const baseSettings = {
    plugins: 'autosave',
    base_url: '/project/tinymce/js/tinymce'
  };

  const pAssertOption = async (name: 'autosave_interval' | 'autosave_retention', value: unknown, expected: number, message: string) => {
    const editor = await McEditor.pFromSettings<Editor>({ ...baseSettings, [name]: value });
    assert.equal(editor.options.get(name), expected, message);
    McEditor.remove(editor);
  };

  it('TINYMCE-15158: time options default when not supplied', async () => {
    const editor = await McEditor.pFromSettings<Editor>(baseSettings);
    assert.equal(editor.options.get('autosave_interval'), DEFAULT_INTERVAL, 'autosave_interval should default to 30s');
    assert.equal(editor.options.get('autosave_retention'), DEFAULT_RETENTION, 'autosave_retention should default to 20m');
    McEditor.remove(editor);
  });

  it('TINYMCE-15158: supported time strings are parsed to milliseconds', async () => {
    await pAssertOption('autosave_interval', '45s', 45000, '45s should be 45000ms');
    await pAssertOption('autosave_interval', '2m', 120000, '2m should be 120000ms');
    await pAssertOption('autosave_interval', '500', 500, 'A bare number should be milliseconds');
    await pAssertOption('autosave_retention', '5m', 300000, '5m should be 300000ms');
  });

  it('TINYMCE-15158: an unsupported unit falls back to the default instead of a nonsense interval', async () => {
    // '1h' used to parse to 1 millisecond, busy-looping the autosave interval.
    await pAssertOption('autosave_interval', '1h', DEFAULT_INTERVAL, 'An unsupported unit should fall back to the default interval');
    // ...and expiring every draft immediately, permanently disabling the restore button.
    await pAssertOption('autosave_retention', '1h', DEFAULT_RETENTION, 'An unsupported unit should fall back to the default retention');
  });

  it('TINYMCE-15158: malformed time strings fall back to the default', async () => {
    await pAssertOption('autosave_interval', 'abc', DEFAULT_INTERVAL, 'A non-numeric string should fall back to the default');
    await pAssertOption('autosave_interval', '-5m', DEFAULT_INTERVAL, 'A negative value should fall back to the default');
    await pAssertOption('autosave_interval', '1.5m', DEFAULT_INTERVAL, 'A fractional value should fall back to the default');
    await pAssertOption('autosave_retention', '', DEFAULT_RETENTION, 'An empty string should fall back to the default');
  });

  it('TINYMCE-15158: a non-string time option falls back to the default', async () => {
    await pAssertOption('autosave_interval', 30000, DEFAULT_INTERVAL, 'A number should fall back to the default interval');
    await pAssertOption('autosave_retention', null, DEFAULT_RETENTION, 'null should fall back to the default retention');
  });
});

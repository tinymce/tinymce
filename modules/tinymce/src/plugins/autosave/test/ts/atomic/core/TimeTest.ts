import { describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { assert } from 'chai';

import * as Time from 'tinymce/plugins/autosave/core/Time';

describe('atomic.tinymce.plugins.autosave.core.TimeTest', () => {
  const assertParses = (input: string, expected: number) => {
    assert.equal(Time.parse(input).getOrNull(), expected, `"${input}" should parse to ${expected}ms`);
  };

  const assertRejects = (input: string) => {
    assert.isTrue(Time.parse(input).isNone(), `"${input}" should be rejected`);
  };

  it('TINYMCE-15158: parses a seconds suffix', () => {
    assertParses('0s', 0);
    assertParses('1s', 1000);
    assertParses('30s', 30000);
    assertParses('90s', 90000);
  });

  it('TINYMCE-15158: parses a minutes suffix', () => {
    assertParses('0m', 0);
    assertParses('1m', 60000);
    assertParses('20m', 1200000);
  });

  it('TINYMCE-15158: parses a bare number as milliseconds', () => {
    assertParses('0', 0);
    assertParses('1', 1);
    assertParses('500', 500);
  });

  it('TINYMCE-15158: rejects unsupported units rather than silently mis-parsing them', () => {
    // '1h' used to fall through to parseInt and yield 1 millisecond, busy-looping
    // the autosave interval and expiring drafts immediately.
    Arr.each([ '1h', '1d', '30ms', '1H', '30S', '30M' ], assertRejects);
  });

  it('TINYMCE-15158: rejects values that are not whole, non-negative numbers', () => {
    Arr.each([ '1.5m', '-5m', '-5', '+5s', '1e3', '0x10' ], assertRejects);
  });

  it('TINYMCE-15158: rejects non-numeric and malformed strings', () => {
    Arr.each([ '', ' ', 'abc', 'NaN', 'Infinity', ' 30s', '30s ', '3 0s', 's', 'm' ], assertRejects);
  });
});

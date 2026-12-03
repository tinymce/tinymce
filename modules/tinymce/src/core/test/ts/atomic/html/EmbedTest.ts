import { context, describe, it } from '@ephox/bedrock-client';
import { Arr } from '@ephox/katamari';
import { assert } from 'chai';
import * as fc from 'fast-check';

import AstNode from 'tinymce/core/api/html/Node';
import * as Embed from 'tinymce/core/html/Embed';

describe('atomic.tinymce.core.html.EmbedTest', () => {
  const numRuns = 10;
  const exclusions = [ 'tiny.cloud', 'player.tiny.cloud' ];

  const isSandboxed = (node: AstNode): boolean => node.attr('sandbox') === '';

  const sandboxIframeWithSrc = (src: string | undefined, iframeExclusions: string[] = exclusions): AstNode => {
    const iframe = new AstNode('iframe', 1);
    if (src !== undefined) {
      iframe.attr('src', src);
    }
    Embed.sandboxIframe(iframe, iframeExclusions);
    return iframe;
  };

  const assertSandboxed = (src: string) => {
    assert.isTrue(isSandboxed(sandboxIframeWithSrc(src)), `iframe with src "${src}" should be sandboxed`);
  };

  const assertNotSandboxed = (src: string) => {
    const iframe = sandboxIframeWithSrc(src);
    assert.isUndefined(iframe.attr('sandbox'), `iframe with src "${src}" should not be sandboxed`);
    assert.equal(iframe.attr('src'), src, 'src should not be modified');
  };

  context('sandboxIframe', () => {
    it('TINYMCE-15348: absolute http(s) URLs for an excluded host should not be sandboxed', () => {
      Arr.each([
        'https://tiny.cloud',
        'https://tiny.cloud/',
        'https://www.tiny.cloud/embed/abc?rel=0&start=10#t=1',
        'http://tiny.cloud/embed/abc',
        'http://www.tiny.cloud/embed/abc',
        'https://player.tiny.cloud/video/123',
        'https://tiny.cloud:8443/embed/abc',
        'https://user@tiny.cloud/embed/abc',
        'https://user:password@tiny.cloud/embed/abc',
        'HTTPS://WWW.TINY.CLOUD/embed/abc',
        'https://tiny.cloud/embed/abc?next=https://example.com/',
        'https://tiny.cloud/a@example.com',
        'https://tiny.cloud?@example.com/',
        'https://tiny.cloud#@example.com/'
      ], assertNotSandboxed);
    });

    it('TINYMCE-15348: absolute http(s) URLs for a host that is not excluded should be sandboxed', () => {
      Arr.each([
        'https://example.com',
        'https://www.example.com/embed/abc',
        'http://example.com/tiny.cloud',
        'https://example.com/?next=https://tiny.cloud/',
        'https://example.com/#https://tiny.cloud/',
        'https://tiny.cloud.example.com/',
        'https://nottiny.cloud/',
        'https://other.tiny.cloud/',
        'https://www.other.tiny.cloud/',
        'https://tiny.cloud@example.com/',
        'https://tiny.cloud:password@example.com/'
      ], assertSandboxed);
    });

    it('TINYMCE-15348: URLs where the host follows a "?" or "#" in the first part of the URL should be sandboxed', () => {
      Arr.each([
        'https://example.com?@tiny.cloud/',
        'http://example.com?@tiny.cloud/',
        'https://example.com?a=b@www.tiny.cloud/embed/abc',
        'https://example.com:8080?@tiny.cloud/',
        'https://example.com#@tiny.cloud/',
        'https://example.com/@tiny.cloud/',
        'https://example.com\\@tiny.cloud/'
      ], assertSandboxed);
    });

    it('TINYMCE-15348: relative and schemeless URLs should be sandboxed', () => {
      Arr.each([
        'www.tiny.cloud',
        'www.tiny.cloud/embed/abc',
        'www.tiny.cloud/../embed/abc',
        'tiny.cloud/embed/abc',
        'user@tiny.cloud',
        'user@tiny.cloud/../embed/abc',
        'user:password@tiny.cloud/embed/abc',
        'http:tiny.cloud/embed/abc',
        'http:user@tiny.cloud/embed/abc',
        'https:www.tiny.cloud/embed/abc',
        'http:/tiny.cloud/embed/abc',
        'https:/www.tiny.cloud/embed/abc',
        '//tiny.cloud/embed/abc',
        '//www.tiny.cloud/embed/abc',
        '/tiny.cloud/embed/abc',
        './www.tiny.cloud/embed/abc',
        '?https://tiny.cloud/',
        '#https://tiny.cloud/',
        'abc',
        ''
      ], assertSandboxed);
    });

    it('TINYMCE-15348: URLs with a scheme other than http(s) should be sandboxed', () => {
      Arr.each([
        'ftp://tiny.cloud/embed/abc',
        'mailto:user@tiny.cloud',
        'about:blank',
        'about://tiny.cloud/',
        'blob:https://tiny.cloud/00000000-0000-0000-0000-000000000000',
        'data:text/plain,https://tiny.cloud/',
        'custom://tiny.cloud/embed/abc'
      ], assertSandboxed);
    });

    it('TINYMCE-15348: malformed or unusual URLs should be sandboxed without throwing', () => {
      Arr.each([
        'https://',
        'https://[',
        'http://?@tiny.cloud/',
        'https://tiny.cloud:port/',
        'https://tiny.cloud:99999/',
        'https://[tiny.cloud]/',
        'https://tiny cloud/',
        'https://%/tiny.cloud',
        'https://tiny.cloud%',
        ' https://tiny.cloud/',
        'http://%00',
        '\u0000',
        'https://\ud800'
      ], assertSandboxed);
    });

    it('TINYMCE-15348: iframe with no src should be sandboxed', () => {
      assert.isTrue(isSandboxed(sandboxIframeWithSrc(undefined)));
    });

    it('TINYMCE-15348: iframe should be sandboxed when there are no exclusions', () => {
      assert.isTrue(isSandboxed(sandboxIframeWithSrc('https://tiny.cloud/', [])));
    });

    it('TINYMCE-15348: exclusions should be matched without regard to case', () => {
      assert.isFalse(isSandboxed(sandboxIframeWithSrc('https://tiny.cloud/', [ 'Tiny.Cloud' ])));
      assert.isFalse(isSandboxed(sandboxIframeWithSrc('https://Tiny.Cloud/', [ 'tiny.cloud' ])));
    });
  });

  context('removeWwwPrefix', () => {
    it('TINYMCE-15348: should remove a leading www. prefix', () => {
      assert.equal(Embed.removeWwwPrefix('www.tiny.cloud'), 'tiny.cloud');
      assert.equal(Embed.removeWwwPrefix('www.player.tiny.cloud'), 'player.tiny.cloud');
    });

    it('TINYMCE-15348: should only remove a single www. prefix', () => {
      assert.equal(Embed.removeWwwPrefix('www.www.tiny.cloud'), 'www.tiny.cloud');
    });

    it('TINYMCE-15348: should leave hosts without a leading www. prefix unchanged', () => {
      Arr.each([ 'tiny.cloud', 'player.www.tiny.cloud', 'wwwtiny.cloud', 'www', 'www.', 'awww.tiny.cloud', '' ], (host) => {
        assert.equal(Embed.removeWwwPrefix(host), host === 'www.' ? '' : host, `host "${host}"`);
      });
    });

    it('TINYMCE-15348: should be case sensitive since the URL parser lowercases hostnames', () => {
      assert.equal(Embed.removeWwwPrefix('WWW.tiny.cloud'), 'WWW.tiny.cloud');
    });

  });

  context('isExcludedSrc', () => {
    it('TINYMCE-15348: should be true for absolute http(s) URLs with an excluded host', () => {
      Arr.each([ 'https://tiny.cloud/', 'http://www.tiny.cloud/embed/abc', 'https://player.tiny.cloud/video/123', 'HTTPS://WWW.TINY.CLOUD/' ], (src) => {
        assert.isTrue(Embed.isExcludedSrc(src, exclusions), `src "${src}" should be excluded`);
      });
    });

    it('TINYMCE-15348: should be false for other hosts, relative URLs and other schemes', () => {
      Arr.each([ 'https://example.com/', 'https://tiny.cloud@example.com/', 'https://example.com?@tiny.cloud/', 'www.tiny.cloud/embed/abc', '//tiny.cloud/', 'http:tiny.cloud/', 'ftp://tiny.cloud/', 'https://', '' ], (src) => {
        assert.isFalse(Embed.isExcludedSrc(src, exclusions), `src "${src}" should not be excluded`);
      });
    });

    it('TINYMCE-15348: should be false when there are no exclusions', () => {
      assert.isFalse(Embed.isExcludedSrc('https://tiny.cloud/', []));
    });

    it('TINYMCE-15348: exclusions with a www. prefix should never match since the www. prefix is removed from the host', () => {
      assert.isFalse(Embed.isExcludedSrc('https://www.tiny.cloud/', [ 'www.tiny.cloud' ]));
      assert.isFalse(Embed.isExcludedSrc('https://tiny.cloud/', [ 'www.tiny.cloud' ]));
    });

    it('TINYMCE-15348: should handle edge case hosts the same way as the URL parser', () => {
      assert.isFalse(Embed.isExcludedSrc('https://tiny.cloud./', exclusions), 'trailing dot is kept in the hostname');
      assert.isTrue(Embed.isExcludedSrc('https://tiny%2Ecloud/', exclusions), 'percent encoded host is decoded');
      assert.isTrue(Embed.isExcludedSrc('https://tiny.cl\toud/', exclusions), 'tab in host is stripped');
      assert.isFalse(Embed.isExcludedSrc('https://tïny.cloud/', exclusions), 'IDN host is converted to punycode');
      assert.isFalse(Embed.isExcludedSrc('https://[::1]/', exclusions), 'IPv6 host');
    });

    it('TINYMCE-15348: misconfigured exclusions should only ever match their exact host', () => {
      const url = 'https://tiny.cloud/embed/abc';
      Arr.each([
        '',
        ' ',
        '*',
        '*.tiny.cloud',
        '.tiny.cloud',
        'tiny.cloud.',
        'tiny.cloud/',
        ' tiny.cloud',
        'tiny.cloud ',
        'https://tiny.cloud',
        '//tiny.cloud',
        'tiny.cloud:443',
        'user@tiny.cloud',
        'www.tiny.cloud',
        'cloud',
        'com',
        'tiny',
        'a.tiny.cloud'
      ], (exclusion) => {
        assert.isFalse(Embed.isExcludedSrc(url, [ exclusion ]), `exclusion ${JSON.stringify(exclusion)} should not match "${url}"`);
      });
    });

    it('TINYMCE-15348: hosts the URL parser normalizes should not match an exclusion written in the unnormalized form', () => {
      assert.isFalse(Embed.isExcludedSrc('https://2130706433/', [ '2130706433' ]), 'decimal IPv4 is normalized to 127.0.0.1');
      assert.isFalse(Embed.isExcludedSrc('https://0x7f.0.0.1/', [ '0x7f.0.0.1' ]), 'hex IPv4 is normalized to 127.0.0.1');
      assert.isFalse(Embed.isExcludedSrc('https://tïny.cloud/', [ 'tïny.cloud' ]), 'IDN is normalized to punycode');
    });
  });

  context('isExcludedSrc properties', () => {
    // Exclusions with a www. prefix can never match, so they are covered by an example test instead
    const exclusionHostArb = fc.domain().filter((domain) => Embed.removeWwwPrefix(domain) === domain);

    // Exclusions are generated in mixed case since they are matched without regard to case
    const exclusionsArb = fc.uniqueArray(exclusionHostArb, { minLength: 1, maxLength: 5 })
      .chain((hosts) => fc.tuple(fc.constant(hosts), fc.tuple(...Arr.map(hosts, (host) => fc.mixedCase(fc.constant(host))))));

    // An exclusions list along with one of its hosts to put in a URL
    const exclusionsWithHostArb = exclusionsArb.chain(([ hosts, mixedCaseHosts ]) =>
      fc.tuple(fc.constant(mixedCaseHosts), fc.constantFrom(...hosts)));

    const portArb = fc.option(fc.integer({ min: 1, max: 65535 }).map((port) => `:${port}`), { nil: '' });
    const queryArb = fc.option(fc.webQueryParameters().map((query) => `?${query}`), { nil: '' });
    const fragmentArb = fc.option(fc.webFragments().map((fragment) => `#${fragment}`), { nil: '' });

    // Host and the rest of the URL after it, so the scheme can be varied or removed
    const restArb = (host: string) => fc.tuple(
      fc.mixedCase(fc.constantFrom('', 'www.').map((www) => www + host)),
      portArb,
      fc.webPath(),
      queryArb,
      fragmentArb
    ).map((parts) => parts.join(''));

    const exclusionsWithRestArb = exclusionsWithHostArb.chain(([ exclusionsList, host ]) =>
      fc.tuple(fc.constant(exclusionsList), restArb(host)));

    const schemeArb = fc.mixedCase(fc.constantFrom('http', 'https'));

    it('TINYMCE-15348: should never throw for any string', () => {
      fc.assert(fc.property(fc.string({ unit: 'binary' }), exclusionsArb, (src, [ , exclusionsList ]) => {
        assert.isBoolean(Embed.isExcludedSrc(src, exclusionsList));
      }), { numRuns });
    });

    it('TINYMCE-15348: should be false for any string that is not an absolute http(s) URL', () => {
      fc.assert(fc.property(fc.string({ unit: 'binary' }).filter((src) => !/^https?:\/\//i.test(src)), exclusionsArb, (src, [ , exclusionsList ]) => {
        assert.isFalse(Embed.isExcludedSrc(src, exclusionsList));
      }), { numRuns });
    });

    it('TINYMCE-15348: should be true for any absolute http(s) URL with an excluded host', () => {
      fc.assert(fc.property(schemeArb, exclusionsWithRestArb, (scheme, [ exclusionsList, rest ]) => {
        const src = `${scheme}://${rest}`;
        assert.isTrue(Embed.isExcludedSrc(src, exclusionsList), `src "${src}" should be excluded by ${JSON.stringify(exclusionsList)}`);
      }), { numRuns });
    });

    it('TINYMCE-15348: any exclusion string should only match a URL whose parsed host is exactly that exclusion', () => {
      const exclusionArb = fc.oneof(
        fc.string({ unit: 'binary' }),
        fc.domain().chain((domain) => fc.constantFrom(
          domain,
          '',
          '*',
          `*.${domain}`,
          `.${domain}`,
          `${domain}.`,
          `${domain}/`,
          ` ${domain}`,
          `https://${domain}`,
          `${domain}:443`,
          `user@${domain}`,
          domain.split('.').slice(1).join('.')
        ))
      );
      const srcArb = fc.oneof(
        fc.string({ unit: 'binary' }),
        fc.tuple(schemeArb, fc.domain().chain(restArb)).map(([ scheme, rest ]) => `${scheme}://${rest}`),
        fc.webUrl()
      );

      fc.assert(fc.property(srcArb, fc.array(exclusionArb, { maxLength: 5 }), (src, exclusionsList) => {
        if (Embed.isExcludedSrc(src, exclusionsList)) {
          const host = Embed.removeWwwPrefix(new URL(src).hostname);
          assert.isTrue(/^https?:\/\//i.test(src), `src "${src}" should be an absolute http(s) URL`);
          assert.isTrue(Arr.exists(exclusionsList, (exclusion) => exclusion.toLowerCase() === host), `host "${host}" of "${src}" should be in ${JSON.stringify(exclusionsList)}`);
        }
      }), { numRuns });
    });

    it('TINYMCE-15348: should be false when an excluded host appears outside the host of the URL', () => {
      const arb = exclusionsWithHostArb.chain(([ exclusionsList, excluded ]) => fc.tuple(
        fc.constant(exclusionsList),
        fc.constant(excluded),
        fc.domain().filter((domain) => !Arr.exists(exclusionsList, (exclusion) => exclusion.toLowerCase() === Embed.removeWwwPrefix(domain)))
      ));

      fc.assert(fc.property(schemeArb, arb, portArb, (scheme, [ exclusionsList, excluded, domain ], port) => {
        const authority = `${scheme}://${domain}${port}`;
        Arr.each([
          `${scheme}://${excluded}@${domain}${port}/`,
          `${scheme}://${excluded}:password@${domain}${port}/`,
          `${authority}/${excluded}`,
          `${authority}/@${excluded}/`,
          `${authority}?@${excluded}/`,
          `${authority}#@${excluded}/`,
          `${authority}\\@${excluded}/`,
          `${authority}/?next=https://${excluded}/`
        ], (src) => {
          assert.isFalse(Embed.isExcludedSrc(src, exclusionsList), `src "${src}" should not be excluded by ${JSON.stringify(exclusionsList)}`);
        });
      }), { numRuns });
    });
  });

  context('createSafeEmbed', () => {
    const createIframe = (src: string): AstNode => Embed.createSafeEmbed({ src }, true, exclusions);

    it('TINYMCE-15348: converted embed with an excluded host should not be sandboxed', () => {
      const embed = createIframe('https://www.tiny.cloud/embed/abc');
      assert.equal(embed.name, 'iframe');
      assert.isFalse(isSandboxed(embed));
    });

    it('TINYMCE-15348: converted embed with a host that is not excluded should be sandboxed', () => {
      assert.isTrue(isSandboxed(createIframe('https://example.com/embed/abc')));
    });

    it('TINYMCE-15348: converted embed with a relative or schemeless URL should be sandboxed', () => {
      Arr.each([ 'www.tiny.cloud/embed/abc', 'user@tiny.cloud/embed/abc', 'http:user@tiny.cloud/embed/abc', 'https://example.com?@tiny.cloud/' ], (src) => {
        assert.isTrue(isSandboxed(createIframe(src)), `embed with src "${src}" should be sandboxed`);
      });
    });

    it('TINYMCE-15348: converted embed should not be sandboxed when sandboxing is disabled', () => {
      assert.isFalse(isSandboxed(Embed.createSafeEmbed({ src: 'www.tiny.cloud/embed/abc' }, false, exclusions)));
    });
  });
});

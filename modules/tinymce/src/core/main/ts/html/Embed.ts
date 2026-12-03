
import { Arr, Strings, Type } from '@ephox/katamari';

import AstNode from '../api/html/Node';

interface EmbedAttrs {
  readonly type?: string;
  readonly src?: string;
  readonly width?: string;
  readonly height?: string;
}

const isAbsoluteHttpUrl = (src: string): boolean => {
  const lowerSrc = src.toLowerCase();
  return Strings.startsWith(lowerSrc, 'http://') || Strings.startsWith(lowerSrc, 'https://');
};

const removeWwwPrefix = (host: string): string =>
  Strings.startsWith(host, 'www.') ? host.substring(4) : host;

// TINYMCE-15348: The host is read with the platform URL parser, so it is the same host the browser will request.
// Only a src written as an absolute http(s) URL has a host. Anything that could be resolved against the
// document URL (relative, schemeless, or a scheme without `//`) has none and so can never match an exclusion.
const getIframeHost = (src: string): string | undefined => {
  if (!isAbsoluteHttpUrl(src)) {
    return undefined;
  }

  try {
    return new URL(src).hostname;
  } catch {
    return undefined;
  }
};

const isExcludedHost = (host: string, exclusions: string[]): boolean => {
  const normalizedHost = removeWwwPrefix(host);
  return Arr.exists(exclusions, (exclusion) => exclusion.toLowerCase() === normalizedHost);
};

const isExcludedSrc = (src: string, exclusions: string[]): boolean => {
  const host = getIframeHost(src);
  return Type.isString(host) && isExcludedHost(host, exclusions);
};

const sandboxIframe = (iframeNode: AstNode, exclusions: string[]): void => {
  const src = iframeNode.attr('src');

  if (!Type.isString(src) || !isExcludedSrc(src, exclusions)) {
    iframeNode.attr('sandbox', '');
  }
};

const isMimeType = (mime: string, type: 'image' | 'video' | 'audio'): boolean => Strings.startsWith(mime, `${type}/`);

const getEmbedType = (type: string | undefined): 'iframe' | 'img' | 'video' | 'audio' => {
  if (Type.isUndefined(type)) {
    return 'iframe';
  } else if (isMimeType(type, 'image')) {
    return 'img';
  } else if (isMimeType(type, 'video')) {
    return 'video';
  } else if (isMimeType(type, 'audio')) {
    return 'audio';
  } else {
    return 'iframe';
  }
};

const createSafeEmbed = ({ type, src, width, height }: EmbedAttrs = {}, sandboxIframes: boolean, sandboxIframesExclusions: string[]): AstNode => {
  const name = getEmbedType(type);
  const embed = new AstNode(name, 1);
  embed.attr(name === 'audio' ? { src } : { src, width, height });

  // TINY-10349: Show controls for audio and video so the replaced embed is visible in editor.
  if (name === 'audio' || name === 'video') {
    embed.attr('controls', '');
  }

  if (name === 'iframe' && sandboxIframes) {
    sandboxIframe(embed, sandboxIframesExclusions);
  }
  return embed;
};

export {
  createSafeEmbed,
  isExcludedSrc,
  removeWwwPrefix,
  sandboxIframe
};

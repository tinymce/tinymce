// Renders a full TinyMCE editor inside an internal Storybook story, so skin changes can
// be judged on the real editor UI (toolbar, menus, dialogs, notifications), not only on
// standalone React components.

import { Fun } from '@ephox/katamari';
import { useEffect, useRef, useState, type JSX } from 'react';

// Only the slice of the TinyMCE API these stories use.
export interface StoryEditor {
  remove: () => void;
  focus: () => void;
  notificationManager: { open: (spec: Record<string, unknown>) => unknown };
  windowManager: { open: (spec: Record<string, unknown>) => unknown };
  ui: {
    registry: {
      addButton: (name: string, spec: Record<string, unknown>) => void;
      addSidebar: (name: string, spec: Record<string, unknown>) => void;
    };
  };
}

interface TinyMceGlobal {
  init: (options: Record<string, unknown>) => Promise<StoryEditor[]>;
}

declare global {
  interface Window {
    tinymce?: TinyMceGlobal;
  }
}

// Defined by .storybook/main.ts.
declare const __TINYMCE_URL__: string;

const TINYMCE_URL = __TINYMCE_URL__;

let loading: Promise<TinyMceGlobal> | undefined;

const loadTinyMce = (): Promise<TinyMceGlobal> => {
  loading ??= new Promise<TinyMceGlobal>((resolve, reject) => {
    if (window.tinymce !== undefined) {
      resolve(window.tinymce);
      return;
    }
    const script = document.createElement('script');
    script.src = TINYMCE_URL;
    script.onload = () => {
      if (window.tinymce === undefined) {
        loading = undefined;
        reject(new Error('tinymce.min.js loaded but did not define window.tinymce'));
      } else {
        resolve(window.tinymce);
      }
    };
    script.onerror = () => {
      loading = undefined;
      reject(new Error(`Couldn't load ${TINYMCE_URL}`));
    };
    document.head.appendChild(script);
  });
  return loading;
};

const SAMPLE_CONTENT = `
<h1>The Incomparable Yosemite</h1>
<p>The most famous and accessible of these cañon valleys, and also the one that presents their most striking and sublime features
on the grandest scale, is the <a href="https://en.wikipedia.org/wiki/Yosemite_National_Park">Yosemite</a>,
situated in the basin of the <span style="color: #9b59b6;">Merced River</span>.</p>
<blockquote><p>Down through the middle of the Valley flows the crystal Merced, River of Mercy, peacefully quiet, reflecting lilies and trees and the onlooking rocks.</p></blockquote>
<ul><li>birds</li><li>bees</li><li>butterflies</li></ul>
<table style="border-collapse: collapse; width: 100%;" border="1"><tbody>
<tr><td>Half Dome</td><td>2,694 m</td></tr><tr><td>El Capitan</td><td>2,307 m</td></tr>
</tbody></table>
<h2>Visiting the valley</h2>
<ol><li>Arrive early: the <strong>parking lots</strong> fill by mid-morning.</li><li>Take the <em>free shuttle</em> between the trailheads.</li></ol>
<details class="mce-accordion" open="open"><summary>When is the best time to go?</summary><p>Late spring, when the waterfalls are at their fullest.</p></details>
<pre class="language-javascript"><code>const peaks = [ 'Half Dome', 'El Capitan' ];
peaks.forEach((peak) =&gt; console.log(peak));</code></pre>
<p>Text with <code>inline code</code>, <s>a strikethrough</s> and <span style="background-color: #fbeeb8;">a highlight</span>.</p>
`;

// URLs, not names: TinyMCE only resolves content CSS names like 'default' in iframe mode.
const contentCssUrl = (name: string): string => `./oxide-skins/content/${name}/content.css`;
const contentUiCssUrl = (skin: SkinName, inline: boolean): string => `./oxide-skins/ui/${skin}/content${inline ? '.inline' : ''}.css`;

type SkinName = 'default' | 'dark';

export interface EditorStoryProps {
  skin: SkinName;
  contentCss: string;
  options?: Record<string, unknown>;
  onReady?: (editor: StoryEditor) => void;
}

export const EditorStory = ({ skin, contentCss, options = {}, onReady }: EditorStoryProps): JSX.Element => {
  const target = useRef<HTMLElement | null>(null);
  const inline = options.inline === true;
  const [ error, setError ] = useState<string | null>(null);
  // tinymce.init() skips a target that still has an editor, even one that is still initialising.
  const previousTeardown = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;

    setError(null);

    const init = previousTeardown.current.then(loadTinyMce).then((tinymce): Promise<StoryEditor | undefined> | undefined => {
      if (cancelled || target.current === null) {
        return;
      }
      return tinymce.init({
        target: target.current,
        license_key: 'gpl',
        // The preview injects the skin, so the toolbar switches and panel overrides apply to it.
        // skin: false also drops the skin's content UI, hence its place in content_css.
        skin: false,
        content_css: [ contentCssUrl(contentCss), contentUiCssUrl(skin, inline) ],
        height: 480,
        promotion: false,
        ...options
      }).then((editors) => editors[0]);
    });

    init.then((editor) => {
      if (cancelled) {
        return;
      } else if (editor === undefined) {
        setError('tinymce.init() resolved without an editor');
      } else {
        onReady?.(editor);
      }
    }).catch((e: unknown) => {
      if (!cancelled) {
        setError(e instanceof Error ? e.message : String(e));
      }
    });

    return () => {
      cancelled = true;
      previousTeardown.current = init.then((editor) => editor?.remove(), Fun.noop);
    };
    // options and onReady are static per story (Editor.stories.tsx disables their controls).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ skin, contentCss ]);

  const setTarget = (e: HTMLElement | null): void => {
    target.current = e;
  };

  return (
    <>
      {error !== null && (
        <div style={{ font: '14px sans-serif', maxWidth: 560, lineHeight: 1.5 }}>
          <strong>The editor couldn't be loaded.</strong> {error}.
        </div>
      )}
      <div hidden={error !== null}>
        {inline
          ? <div ref={setTarget} dangerouslySetInnerHTML={{ __html: SAMPLE_CONTENT }} style={{ minHeight: 300, padding: 16, border: '1px dashed #ccc' }} />
          : <textarea ref={setTarget} defaultValue={SAMPLE_CONTENT} />}
      </div>
    </>
  );
};

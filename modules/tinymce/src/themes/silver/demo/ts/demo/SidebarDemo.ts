/* eslint-disable no-console */
import { Attribute, Css, Insert, InsertAll, SugarElement } from '@ephox/sugar';

import type { Editor, TinyMCE } from 'tinymce/core/api/PublicApi';

// import ButtonSetupDemo from './ButtonSetupDemo';
declare let tinymce: TinyMCE;

const box = (background: string, width: number): SugarElement<HTMLDivElement> => {
  const el = SugarElement.fromTag('div');
  Css.setAll(el, { width: `${width}px`, background });
  return el;
};

const panel = (children: SugarElement<Node>[]): SugarElement<HTMLDivElement> => {
  const el = SugarElement.fromTag('div');
  Css.setAll(el, { 'display': 'flex', 'flex-direction': 'column', 'height': '100%' });
  InsertAll.append(el, children);
  return el;
};

const handle = (background: string, label: string): SugarElement<HTMLDivElement> => {
  const el = SugarElement.fromTag('div');
  Css.setAll(el, { padding: '12px', color: '#fff', background });
  Attribute.set(el, 'data-mce-floating-sidebar-handle', '');
  Insert.append(el, SugarElement.fromText(label));
  return el;
};

export default (): void => {
  const makeSidebar = (ed: Editor, name: string, contents: SugarElement<HTMLElement>) => {
    ed.ui.registry.addSidebar(name, {
      icon: 'comment',
      tooltip: 'Tooltip for ' + name,
      onSetup: (api) => {
        console.log('onSetup ' + name);
        api.element().appendChild(contents.dom);
        return () => {
          api.element().removeChild(contents.dom);
        };
      },
      onShow: (_api) => {
        console.log('onShow ' + name);
      },
      onHide: (_api) => {
        console.log('onHide ' + name);
      }
    });
  };

  tinymce.init({
    selector: 'textarea.tiny-text',
    license_key: 'gpl',
    theme: 'silver',
    toolbar: 'sidebar1 sidebar2 sidebar3',
    plugins: [
      'lists', // Required for list functionality (commands),
      'autolink', // Required for turning pasted text into hyperlinks
      'autosave' // Required to prevent users losing content when they press back
    ],
    // statusbar: false,
    resize: 'both',

    setup: (ed) => {
      makeSidebar(ed, 'sidebar1', box('green', 200));
      makeSidebar(ed, 'sidebar2', box('red', 300));
      makeSidebar(ed, 'sidebar3', box('blue', 150));
    }
  });

  tinymce.init({
    selector: 'textarea.tiny-floating-text',
    license_key: 'gpl',
    theme: 'silver',
    sidebar_type: 'floating',
    toolbar: 'headerhandle bottomhandle nohandle',
    plugins: [
      'lists', // Required for list functionality (commands),
      'autolink', // Required for turning pasted text into hyperlinks
      'autosave' // Required to prevent users losing content when they press back
    ],
    resize: 'both',

    setup: (ed) => {
      makeSidebar(ed, 'headerhandle', panel([
        handle('#2c3e50', 'Drag me by the header'),
        SugarElement.fromText('The header is the drag handle.')
      ]));

      makeSidebar(ed, 'bottomhandle', panel([
        SugarElement.fromText('No header — the handle is the bar at the bottom instead.'),
        handle('#8e44ad', 'Drag me by the footer')
      ]));

      // No element carries the handle attribute, so this panel cannot be dragged at all.
      makeSidebar(ed, 'nohandle', panel([
        SugarElement.fromText('No handle declared, so this one is stuck where it is.')
      ]));
    }
  });
};

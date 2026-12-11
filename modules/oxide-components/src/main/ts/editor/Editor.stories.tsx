import type { Meta, StoryObj } from '@storybook/react-vite';

import { EditorStory, type EditorStoryProps, type StoryEditor } from './EditorStory';

const PLUGINS = [
  'accordion', 'advlist', 'anchor', 'autolink', 'autosave', 'charmap', 'code', 'codesample', 'directionality', 'emoticons',
  'fullscreen', 'help', 'image', 'insertdatetime', 'link', 'lists', 'media', 'nonbreaking', 'pagebreak', 'preview',
  'quickbars', 'searchreplace', 'table', 'visualblocks', 'visualchars', 'wordcount'
].join(' ');

const TOOLBAR = [
  'demodialog demonotifications',
  'undo redo',
  'blocks fontfamily fontsizeinput lineheight',
  'bold italic underline strikethrough forecolor backcolor removeformat',
  'align numlist bullist outdent indent',
  'link image media table accordion codesample',
  'charmap emoticons insertdatetime pagebreak anchor',
  'ltr rtl language',
  'searchreplace visualblocks visualchars code preview fullscreen'
].join(' | ');

const LINKS = [
  { title: 'TinyMCE', value: 'https://www.tiny.cloud' },
  { title: 'Documentation', value: 'https://www.tiny.cloud/docs' }
];

// A 64x36 blue PNG, inline so the image dialog's preview needs no network request. Not an
// SVG: TinyMCE strips SVG data URLs from images by default (`allow_svg_data_urls`).
const SAMPLE_IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAkCAIAAAC2bqvFAAAAOElEQVR42u3PQQkAAAgEsAtsb2tcBp/CYAWWzP4mICAgICAgICAgICAgICAgICAgICAgICAgIHBTfCjrpgeUOxsAAAAASUVORK5CYII=';

// Enables the browse buttons in the link, image and media dialogs. The media URL only fills
// the dialog's fields: no video is loaded.
const filePicker = (callback: (value: string, meta?: Record<string, unknown>) => void, _value: string, meta: { filetype: string }): void => {
  if (meta.filetype === 'image') {
    callback(SAMPLE_IMAGE, { alt: 'A blue rectangle' });
  } else if (meta.filetype === 'media') {
    callback('movie.mp4');
  } else {
    callback('https://www.tiny.cloud', { text: 'TinyMCE', title: 'TinyMCE' });
  }
};

const BASE_OPTIONS: Record<string, unknown> = {
  plugins: PLUGINS,
  menubar: 'file edit view insert format tools table help',
  toolbar_mode: 'floating',
  contextmenu: 'link image table',
  content_langs: [
    { title: 'English', code: 'en' },
    { title: 'Spanish', code: 'es' },
    { title: 'French', code: 'fr' }
  ],
  link_list: LINKS,
  image_list: [{ title: 'Blue rectangle', value: SAMPLE_IMAGE }],
  image_class_list: [{ title: 'None', value: '' }, { title: 'Bordered', value: 'bordered' }],
  image_advtab: true,
  image_caption: true,
  file_picker_callback: filePicker,
  autosave_ask_before_unload: false
};

// Demo links have no href: Storybook's preview page has <base target="_parent">, so even
// href="#" would navigate the whole Storybook tab. The link styles select a plain `a`, and
// tabindex keeps the links focusable, so their focus styles can still be checked.
const demoLink = (text: string): string => `<a tabindex="0">${text}</a>`;

const openDemoDialog = (editor: StoryEditor): void => {
  editor.windowManager.open({
    title: 'Dialog components',
    size: 'medium',
    body: {
      type: 'tabpanel',
      tabs: [
        {
          name: 'fields',
          title: 'Fields',
          items: [
            { type: 'alertbanner', level: 'info', icon: 'info', text: 'An info banner, as used by the help and image dialogs.' },
            { type: 'input', name: 'title', label: 'Text field', placeholder: 'Placeholder' },
            { type: 'textarea', name: 'description', label: 'Text area' },
            {
              type: 'grid',
              columns: 2,
              items: [
                { type: 'listbox', name: 'size', label: 'List box', items: [{ text: 'Small', value: 'sm' }, { text: 'Medium', value: 'md' }, { text: 'Large', value: 'lg' }] },
                { type: 'selectbox', name: 'align', label: 'Select box', items: [{ text: 'Left', value: 'left' }, { text: 'Right', value: 'right' }] },
                { type: 'colorinput', name: 'color', label: 'Color input' },
                { type: 'sizeinput', name: 'dimensions', label: 'Size input' }
              ]
            },
            { type: 'checkbox', name: 'agree', label: 'Checkbox' }
          ]
        },
        {
          name: 'other',
          title: 'Other',
          items: [
            { type: 'htmlpanel', html: `<p>An HTML panel with a ${demoLink('link')} and some <strong>body text</strong>.</p>` },
            { type: 'collection', name: 'chars' },
            { type: 'button', text: 'A dialog body button', name: 'bodybutton', buttonType: 'secondary' }
          ]
        }
      ]
    },
    initialData: { title: '', description: '', size: 'md', align: 'left', color: '#006ce7', dimensions: { width: '320', height: '240' }, agree: true },
    buttons: [
      { type: 'custom', name: 'toggle', text: 'Secondary action', buttonType: 'secondary' },
      { type: 'cancel', text: 'Cancel' },
      { type: 'submit', text: 'Save', buttonType: 'primary' }
    ],
    onSubmit: (api: { close: () => void }) => api.close()
  });
};

const openNotifications = (editor: StoryEditor): void => {
  editor.notificationManager.open({ type: 'success', text: 'Success: the document was saved.', closeButton: true });
  editor.notificationManager.open({ type: 'info', text: `Info: a collaborator joined. ${demoLink('Learn more')}`, closeButton: true });
  editor.notificationManager.open({ type: 'warning', text: `Warning: the connection is unstable. ${demoLink('Retry')}`, closeButton: true });
  editor.notificationManager.open({ type: 'error', text: `Error: the image could not be uploaded. ${demoLink('Details')}`, closeButton: true });
};

const addDemoButtons = (editor: StoryEditor): void => {
  editor.ui.registry.addButton('demodialog', { text: 'Demo dialog', onAction: () => openDemoDialog(editor) });
  editor.ui.registry.addButton('demonotifications', { text: 'Notifications', onAction: () => openNotifications(editor) });
};

const addSidebar = (editor: StoryEditor): void => {
  editor.ui.registry.addSidebar('demosidebar', {
    icon: 'comment',
    tooltip: 'Sidebar',
    onSetup: (api: { element: () => HTMLElement }) => {
      const panel = document.createElement('div');
      panel.style.cssText = 'width: 240px; padding: 16px;';
      panel.textContent = 'Sidebar content.';
      api.element().appendChild(panel);
      return () => panel.remove();
    }
  });
};

type Story = StoryObj<EditorStoryProps>;

const meta: Meta<EditorStoryProps> = {
  title: 'Internal/Editor',
  component: EditorStory,
  parameters: {
    layout: 'padded',
    toxWrapper: false,
    a11y: { test: 'off' },
    // Options are fixed per story. Skin and content_css come from the toolbar globals, so no arg works as a control.
    controls: { disable: true },
    // The editor renders nearly every component, many only after an interaction (menus, dialogs).
    cssProperties: { groups: 'all', rendersContent: true },
    docs: {
      description: {
        component: 'The full TinyMCE editor, rendered with the skin and the content CSS selected in the toolbar. ' +
          'Use the CSS Properties (internal) panel to change custom properties live. They reach the editor UI only: ' +
          'the content CSS is plain CSS that integrators replace with their own, and the skin\'s content UI doesn\'t use custom properties yet.'
      }
    }
  },
  render: (args, { globals }) => (
    <EditorStory {...args} skin={globals.toxSkin === 'dark' ? 'dark' : 'default'} contentCss={String(globals.toxContentCss ?? 'default')} />
  )
};

export default meta;

/**
 * Every open source plugin, the menubar, a full toolbar (it overflows into a drawer when
 * narrow), a sidebar and the status bar. "Demo dialog" opens a dialog with most form
 * components, "Notifications" opens one of each notification type.
 */
export const FullEditor: Story = {
  args: {
    options: {
      ...BASE_OPTIONS,
      height: 600,
      toolbar: `demosidebar | ${TOOLBAR}`,
      setup: (editor: StoryEditor) => {
        addDemoButtons(editor);
        addSidebar(editor);
      }
    }
  }
};

/** Inline mode with the same plugins: the menubar and toolbar float over the content when it has focus. */
export const Inline: Story = {
  args: {
    options: {
      ...BASE_OPTIONS,
      inline: true,
      toolbar: TOOLBAR,
      setup: addDemoButtons
    },
    onReady: (editor: StoryEditor) => editor.focus()
  }
};

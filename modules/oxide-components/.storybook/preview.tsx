import {
  Controls,
  Description,
  Primary,
  Subtitle,
  Title
} from '@storybook/addon-docs/blocks';
import type { Preview, ReactRenderer } from '@storybook/react-vite';
import skinCss from '@tinymce/oxide/build/skins/ui/default/skin.css?inline';
import type { PartialStoryFn, StoryContext } from 'storybook/internal/csf';

import { classes } from '../src/main/ts/utils/Styles';

import { setSkinCss } from './SkinStylesheet';

setSkinCss(skinCss);

const preview: Preview = {
  decorators: [
    // Stories that render their own `.tox` root (the full editor) set `toxWrapper: false`.
    (Story: PartialStoryFn<ReactRenderer>, context: StoryContext<ReactRenderer>): JSX.Element => context.parameters.toxWrapper === false
      ? <Story />
      : <div className={classes([ 'tox' ])}><Story /></div>
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },

    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: 'todo'
    },
    docs: {
      page: () => (
        <>
          <Title />
          <Subtitle />
          <Description />
          <Primary />
          <Controls />
        </>
      ),
    },
  },
};

export default preview;

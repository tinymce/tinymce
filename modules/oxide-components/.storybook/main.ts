import type { StorybookConfig } from '@storybook/react-vite';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const tinymceBuild = fileURLToPath(new URL('../../tinymce/js/tinymce', import.meta.url));
const oxideSkins = fileURLToPath(new URL('../../oxide/build/skins', import.meta.url));

const hasTinymceBuild = existsSync(join(tinymceBuild, 'tinymce.min.js'));

const tinymceUrl = getTinymceUrl(process.env);

const staticDirs = [
  ...hasTinymceBuild ? [{ from: tinymceBuild, to: '/tinymce' }] : [],
  ...existsSync(oxideSkins) ? [{ from: oxideSkins, to: '/oxide-skins' }] : []
];

const config: StorybookConfig = {
  stories: [
    '../src/**/*.mdx',
    '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'
  ],
  addons: [
    getAbsolutePath('@storybook/addon-onboarding'),
    getAbsolutePath('@storybook/addon-a11y'),
    getAbsolutePath('@storybook/addon-docs'),
    getAbsolutePath('storybook-addon-pseudo-states'),
    fileURLToPath(new URL('./css-properties/preset.ts', import.meta.url))
  ],
  staticDirs,
  framework: {
    name: '@storybook/react-vite',
    options: {}
  },
  docs: {
    defaultName: 'Documentation'
  },
  viteFinal: (config) => {
    config.server ??= {};
    config.server.allowedHosts = [ 'host.docker.internal' ];
    config.define = { ...config.define, __TINYMCE_URL__: JSON.stringify(tinymceUrl) };
    return config;
  },
  typescript: {
    reactDocgen: 'react-docgen-typescript',
    reactDocgenTypescriptOptions: {
      propFilter: (prop) => prop.parent?.fileName.includes('src') ?? false,
      shouldRemoveUndefinedFromOptional: true,
    },
  }
};
export default config;

function getTinymceUrl(env: NodeJS.ProcessEnv): string {
  if (env.TINYMCE_FROM_CDN === 'true') {
    return 'https://cdn.jsdelivr.net/npm/tinymce@latest/tinymce.min.js';
  }
  // On internal-preview, Jenkins uploads the TinyMCE bundle next to the Storybook.
  return hasTinymceBuild ? './tinymce/tinymce.min.js' : '../tinymce.min.js';
}

function getAbsolutePath(value: string): any {
  return dirname(require.resolve(join(value, 'package.json')));
}

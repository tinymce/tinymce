import { Fun } from '@ephox/katamari';
import { Attribute, Css, DomEvent, SelectorFind, SugarElement } from '@ephox/sugar';
import { DefaultAvatar } from '@tinymce/persona';
import * as Profile from 'oxide-components/components/profile/Profile';
import { UniverseProvider } from 'oxide-components/Main';
import * as Bem from 'oxide-components/utils/Bem';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';

describe('browser.components.ProfileTest', () => {
  const getIcon = vi.fn((icon: string) => `<svg id="${icon}"></svg>`);
  const mockUniverse = {
    getIcon,
    translate: Fun.identity
  };

  const wrapper = ({ children }: { children: ReactNode }) => {
    return (
      <div className={Bem.block('tox')}>
        <UniverseProvider resources={mockUniverse}>
          {children}
        </UniverseProvider>
      </div>
    );
  };

  const AVATAR_URL = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="36" height="36"%3E%3C/svg%3E';
  const BROKEN_URL = 'data:image/png;base64,broken';
  const USER = { id: 'johndoe', name: 'John Doe' };

  const getImage = (container: HTMLElement) =>
    SelectorFind.descendant<HTMLImageElement>(SugarElement.fromDom(container), 'img').getOrDie();

  // Resolves on an error event while the image shows the given src
  const pWaitForError = (img: SugarElement<HTMLImageElement>, src: string) => new Promise<void>((resolve) => {
    const binding = DomEvent.bind(img, 'error', () => {
      if (Attribute.get(img, 'src') === src) {
        binding.unbind();
        resolve();
      }
    });
  });

  describe('Rendering Tests', () => {
    it('Should render Profile.Root with default props', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Heading>Test User</Profile.Heading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      const profile = container.querySelector('.tox-profile');
      expect(profile).toBeTruthy();
    });

    it('Should render Profile with all parts (Image, Body, Heading, Subheading)', async () => {
      const { getByText, container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="John Doe" />
          <Profile.Body>
            <Profile.Heading>John Doe</Profile.Heading>
            <Profile.Subheading>2 hours ago</Profile.Subheading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('John Doe').element()).toBeTruthy();
      expect(getByText('2 hours ago').element()).toBeTruthy();
      expect(container.querySelector('.tox-profile__image')).toBeTruthy();
      expect(container.querySelector('.tox-profile__body')).toBeTruthy();
      expect(container.querySelector('.tox-profile__heading')).toBeTruthy();
      expect(container.querySelector('.tox-profile__subheading')).toBeTruthy();
    });

    it('Should render Profile.Image with correct attributes', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="John Doe" />
        </Profile.Root>,
        { wrapper }
      );

      const img = container.querySelector('img');
      expect(img).toBeTruthy();
      expect(img?.getAttribute('src')).toBe(AVATAR_URL);
      expect(img?.getAttribute('alt')).toBe('John Doe');
    });

    it('Should render Profile without Image', async () => {
      const { getByText, container } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Heading>System</Profile.Heading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('System').element()).toBeTruthy();
      expect(container.querySelector('.tox-profile__image')).toBeFalsy();
    });

    it('Should apply custom className to Profile.Root', async () => {
      const { container } = render(
        <Profile.Root className="custom-profile">
          <Profile.Body>
            <Profile.Heading>Test</Profile.Heading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      const profile = container.querySelector('.tox-profile');
      expect(profile?.className).toContain('custom-profile');
    });
  });

  describe('Structure Tests', () => {
    it('Should render avatar within correct structure', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="Test User" />
        </Profile.Root>,
        { wrapper }
      );

      const imageWrapper = container.querySelector('.tox-profile__image');
      const avatar = container.querySelector('.tox-user-avatar');
      const img = container.querySelector('img');

      expect(imageWrapper).toBeTruthy();
      expect(avatar).toBeTruthy();
      expect(img?.parentElement).toBe(avatar);
      expect(avatar?.parentElement).toBe(imageWrapper);
    });

    it('TINYMCE-14607: Should render Profile.Badge as a sibling of the avatar', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="Test User">
            <Profile.Badge><svg id="ai-badge" /></Profile.Badge>
          </Profile.Image>
        </Profile.Root>,
        { wrapper }
      );

      const imageWrapper = container.querySelector('.tox-profile__image');
      const avatar = container.querySelector('.tox-user-avatar');
      const badge = container.querySelector('.tox-profile__badge');

      expect(badge).toBeTruthy();
      expect(badge?.parentElement).toBe(imageWrapper);
      expect(avatar?.nextElementSibling).toBe(badge);
    });

    it('TINYMCE-14607: Should not render a badge when Profile.Image has no children', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="Test User" />
        </Profile.Root>,
        { wrapper }
      );

      expect(container.querySelector('.tox-profile__badge')).toBeFalsy();
    });

    it('TINYMCE-15106: Should not overlap a Profile.Badge that is the first child of Profile.Root', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Badge><svg id="ai-badge" /></Profile.Badge>
        </Profile.Root>,
        { wrapper }
      );

      const badge = SelectorFind.descendant<HTMLElement>(SugarElement.fromDom(container), '.tox-profile__badge').getOrDie();
      expect(Css.get(badge, 'margin-inline-start')).toBe('0px');
    });

    it('TINYMCE-15106: Should overlap a Profile.Badge that follows the avatar', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="Test User">
            <Profile.Badge><svg id="ai-badge" /></Profile.Badge>
          </Profile.Image>
        </Profile.Root>,
        { wrapper }
      );

      const badge = SelectorFind.descendant<HTMLElement>(SugarElement.fromDom(container), '.tox-profile__badge').getOrDie();
      expect(Css.get(badge, 'margin-inline-start')).toBe('-4px');
    });

    it('Should allow custom content in Heading', async () => {
      const { getByText } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Heading>
              Test User <span>Badge</span>
            </Profile.Heading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('Test User').element()).toBeTruthy();
      expect(getByText('Badge').element()).toBeTruthy();
    });

    it('Should allow custom content in Subheading', async () => {
      const { getByText } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Subheading>
              <span>Custom</span> content
            </Profile.Subheading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('Custom').element()).toBeTruthy();
      expect(getByText('content').element()).toBeTruthy();
    });
  });

  describe('Fallback Avatar Tests', () => {
    it('TINYMCE-15106: Should show the generated avatar when src fails to load', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={BROKEN_URL} alt="John Doe" user={USER} />
        </Profile.Root>,
        { wrapper }
      );

      const img = getImage(container);
      await expect.poll(() => Attribute.get(img, 'src')).toBe(DefaultAvatar.generateUserAvatar(USER));
    });

    it('TINYMCE-15106: Should show the generated avatar at first render when src is empty', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src="" alt="John Doe" user={USER} />
        </Profile.Root>,
        { wrapper }
      );

      expect(Attribute.get(getImage(container), 'src')).toBe(DefaultAvatar.generateUserAvatar(USER));
    });

    it('TINYMCE-15106: Should keep a failed src when no user is given', async () => {
      const { container } = render(
        <Profile.Root>
          <Profile.Image src={BROKEN_URL} alt="John Doe" />
        </Profile.Root>,
        { wrapper }
      );

      const img = getImage(container);
      await pWaitForError(img, BROKEN_URL);
      expect(Attribute.get(img, 'src')).toBe(BROKEN_URL);
    });

    it('TINYMCE-15106: Should show a new src after an earlier src failed', async () => {
      const { container, rerender } = render(
        <Profile.Root>
          <Profile.Image src={BROKEN_URL} alt="John Doe" user={USER} />
        </Profile.Root>,
        { wrapper }
      );

      const img = getImage(container);
      await expect.poll(() => Attribute.get(img, 'src')).toBe(DefaultAvatar.generateUserAvatar(USER));

      rerender(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="John Doe" user={USER} />
        </Profile.Root>
      );
      expect(Attribute.get(img, 'src')).toBe(AVATAR_URL);
    });

    it('TINYMCE-15106: Should keep the generated avatar when it also fails to load', async () => {
      // A name that starts with & gives a generated avatar that does not load
      const user = { id: 'ampersand', name: '&' };
      const fallback = DefaultAvatar.generateUserAvatar(user);
      const profile = (
        <Profile.Root>
          <Profile.Image src={BROKEN_URL} alt="&" user={user} />
        </Profile.Root>
      );
      const { container, rerender } = render(profile, { wrapper });

      const img = getImage(container);
      await pWaitForError(img, fallback);
      // The rerender runs in act, which commits any update from that error
      rerender(profile);
      expect(Attribute.get(img, 'src')).toBe(fallback);
    });
  });

  describe('Composition Tests', () => {
    it('Should compose Profile with only Heading', async () => {
      const { getByText, container } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Heading>Only Heading</Profile.Heading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('Only Heading').element()).toBeTruthy();
      expect(container.querySelector('.tox-profile__subheading')).toBeFalsy();
    });

    it('Should compose Profile with Heading and Subheading', async () => {
      const { getByText } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Heading>Main Text</Profile.Heading>
            <Profile.Subheading>Secondary Text</Profile.Subheading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('Main Text').element()).toBeTruthy();
      expect(getByText('Secondary Text').element()).toBeTruthy();
    });

    it('Should compose Profile with Image and Body', async () => {
      const { getByText, container } = render(
        <Profile.Root>
          <Profile.Image src={AVATAR_URL} alt="User" />
          <Profile.Body>
            <Profile.Heading>User Name</Profile.Heading>
          </Profile.Body>
        </Profile.Root>,
        { wrapper }
      );

      expect(container.querySelector('.tox-profile__image')).toBeTruthy();
      expect(getByText('User Name').element()).toBeTruthy();
    });

    it('Should allow arbitrary children order', async () => {
      const { getByText, container } = render(
        <Profile.Root>
          <Profile.Body>
            <Profile.Heading>Name</Profile.Heading>
            <Profile.Subheading>Time</Profile.Subheading>
          </Profile.Body>
          <Profile.Image src={AVATAR_URL} alt="User" />
        </Profile.Root>,
        { wrapper }
      );

      expect(getByText('Name').element()).toBeTruthy();
      expect(getByText('Time').element()).toBeTruthy();
      expect(container.querySelector('.tox-profile__image')).toBeTruthy();
    });
  });
});

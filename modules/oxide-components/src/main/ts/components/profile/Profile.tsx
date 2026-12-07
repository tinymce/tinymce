import { Optional, Optionals, Type } from '@ephox/katamari';
import { DefaultAvatar } from '@tinymce/persona';
import { forwardRef, useState, type FC, type PropsWithChildren } from 'react';

import * as Bem from '../../utils/Bem';

export interface ProfileRootProps extends PropsWithChildren {
  readonly className?: string;
}

export interface ProfileUser {
  readonly id: string;
  readonly name: string;
}

export interface ProfileImageProps extends PropsWithChildren {
  readonly src: string;
  readonly alt: string;
  /** When set, an empty or failed `src` shows the avatar generated from this user. */
  readonly user?: ProfileUser;
}

export interface ProfileBadgeProps extends PropsWithChildren {}

export interface ProfileBodyProps extends PropsWithChildren {}

export interface ProfileHeadingProps extends PropsWithChildren {}

export interface ProfileSubheadingProps extends PropsWithChildren {}

const Root = forwardRef<HTMLDivElement, ProfileRootProps>(({ children, className }, ref) => {
  const baseClassName = Bem.block('tox-profile');
  const combinedClassName = Type.isNonNullable(className)
    ? `${baseClassName} ${className}`
    : baseClassName;

  return (
    <div ref={ref} className={combinedClassName}>
      {children}
    </div>
  );
});

const Image: FC<ProfileImageProps> = ({ src, alt, user, children }) => {
  const [ failedSrc, setFailedSrc ] = useState<Optional<string>>(Optional.none());
  const failed = Type.isNonNullable(user) && (src === '' || Optionals.is(failedSrc, src));
  const displaySrc = failed ? DefaultAvatar.generateUserAvatar(user) : src;

  // An error from the fallback itself is ignored, so it cannot loop
  const onError = () => {
    if (!failed) {
      setFailedSrc(Optional.some(src));
    }
  };

  return (
    <div className={Bem.element('tox-profile', 'image')}>
      <div className="tox-user-avatar">
        <img src={displaySrc} alt={alt} onError={onError} />
      </div>
      {children}
    </div>
  );
};

const Badge: FC<ProfileBadgeProps> = ({ children }) => {
  return (
    <div className={Bem.element('tox-profile', 'badge')}>
      {children}
    </div>
  );
};

const Body: FC<ProfileBodyProps> = ({ children }) => {
  return (
    <div className={Bem.element('tox-profile', 'body')}>
      {children}
    </div>
  );
};

const Heading: FC<ProfileHeadingProps> = ({ children }) => {
  return (
    <div className={Bem.element('tox-profile', 'heading')}>
      {children}
    </div>
  );
};

const Subheading: FC<ProfileSubheadingProps> = ({ children }) => {
  return (
    <div className={Bem.element('tox-profile', 'subheading')}>
      {children}
    </div>
  );
};

export {
  Root,
  Image,
  Badge,
  Body,
  Heading,
  Subheading
};

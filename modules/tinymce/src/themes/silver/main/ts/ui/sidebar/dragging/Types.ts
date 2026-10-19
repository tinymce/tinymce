export interface AllowedOverflow {
  readonly horizontal: number;
  readonly vertical: number;
}

export type Origin = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface Shift {
  readonly x: number;
  readonly y: number;
};

export interface Position {
  readonly x: number;
  readonly y: number;
};

export interface CssPosition {
  readonly x: string;
  readonly y: string;
}

export interface CssSize {
  readonly width: string;
  readonly height: string;
}

export interface Boundaries {
  readonly x: {
    readonly min: number;
    readonly max: number;
  };
  readonly y: {
    readonly min: number;
    readonly max: number;
  };
};

export interface Size {
  readonly width: number;
  readonly height: number;
}

export type Rectangle = Position & Size;

export interface SidebarDraggingConfig {
  readonly initialPosition: CssPosition;
  readonly origin: Origin;
  readonly allowedOverflow: AllowedOverflow;
  readonly handleSelector: string;
  readonly declaredSize?: CssSize;
  readonly onDragStart?: () => void;
  readonly onDragEnd?: () => void;
  readonly getViewport?: () => Size;
}

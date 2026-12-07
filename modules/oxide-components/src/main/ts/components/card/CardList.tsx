import { Arr, Fun, Optional, Strings, Type } from '@ephox/katamari';
import { Compare, Css, DomEvent, PredicateFind, SelectorFind, Selectors, SugarElement, SugarNode } from '@ephox/sugar';
import { useCallback, useEffect, useMemo, useRef, useState, type FC, type PropsWithChildren } from 'react';

import * as KeyboardNavigationHooks from '../../keynav/KeyboardNavigationHooks';
import * as Bem from '../../utils/Bem';

import {
  CardListContext,
  CardListControllerContext,
  useCardListControllerContext,
  type CardListContextValue,
  type CardListControllerContextValue
} from './CardListContext';

/**
 * Props for CardListController - the controlled state provider.
 */
export interface CardListControllerProps extends PropsWithChildren {
  /**
   * Index of the currently focused card (required).
   */
  readonly focusedIndex: number;
  /**
   * Callback fired when the focused index should change (required).
   */
  readonly onFocusedIndexChange: (index: number) => void;
  /**
   * Index of the currently selected card.
   */
  readonly selectedIndex?: number;
  /**
   * Callback fired when a card is selected.
   */
  readonly onSelectCard?: (index: number) => void;
}

/**
 * Props for CardList component.
 */
export interface CardListProps extends PropsWithChildren {
  /**
   * Optional CSS class name to apply to the list container.
   */
  readonly className?: string;
  /**
   * Accessible label for the card list.
   */
  readonly ariaLabel?: string;
  /**
   * Whether to allow cycling through cards with arrow keys.
   * @default false
   */
  readonly cycles?: boolean;
  /**
   * Index of the initially focused card (uncontrolled mode only).
   * Ignored when used inside CardListController.
   * @default 0
   */
  readonly defaultFocusedIndex?: number;
  /**
   * Index of the initially selected card (uncontrolled mode only).
   * Ignored when used inside CardListController.
   */
  readonly defaultSelectedIndex?: number;
  /**
   * Callback fired when a card is selected (uncontrolled mode only).
   * Ignored when used inside CardListController.
   */
  readonly onSelectCard?: (index: number) => void;
  /**
   * Handler for Enter/Space on the focused card. Return `Optional.some(true)` when handled.
   * Defaults to clicking the focused card.
   */
  readonly execute?: (focused: SugarElement<HTMLElement>) => Optional<boolean>;
}

const defaultExecute = (focused: SugarElement<HTMLElement>): Optional<boolean> => {
  focused.dom.click();
  return Optional.some(true);
};

const getScrollPadding = (container: SugarElement<HTMLElement>, side: 'top' | 'bottom'): number => {
  // `auto` computes to no padding for a scroll container
  return Strings.toFloat(Css.get(container, `scroll-padding-${side}`)).getOr(0);
};

const isScrollable = (element: SugarElement<Node>): element is SugarElement<HTMLElement> =>
  SugarNode.isHTMLElement(element)
  && Arr.contains([ 'auto', 'scroll' ], Css.get(element, 'overflow-y'))
  && element.dom.scrollHeight > element.dom.clientHeight;

// Unlike scrollIntoView, this only scrolls the list's own scroll container, so the page never moves to the list
const scrollToCard = (list: SugarElement<HTMLElement>, card: SugarElement<HTMLElement>): void => {
  const isDocumentScroller = (element: SugarElement<Node>): boolean => element.dom === list.dom.ownerDocument.scrollingElement;
  const isListScroller = (element: SugarElement<Node>): element is SugarElement<HTMLElement> =>
    !isDocumentScroller(element) && isScrollable(element);

  PredicateFind.closest(list, isListScroller, isDocumentScroller).each((container) => {
    const { dom } = container;
    const containerTop = dom.getBoundingClientRect().top + dom.clientTop;
    const visibleTop = containerTop + getScrollPadding(container, 'top');
    const visibleBottom = containerTop + dom.clientHeight - getScrollPadding(container, 'bottom');
    const { top, bottom } = card.dom.getBoundingClientRect();

    // Align the nearest edge, keeping the top in view when the card is taller than the visible area
    if (top < visibleTop) {
      dom.scrollTo({ top: dom.scrollTop + top - visibleTop, behavior: 'smooth' });
    } else if (bottom > visibleBottom) {
      dom.scrollTo({ top: dom.scrollTop + Math.min(bottom - visibleBottom, top - visibleTop), behavior: 'smooth' });
    } else {
      // Stop a smooth scroll from an earlier focus, otherwise it can carry this card out of view
      dom.scrollTo({ top: dom.scrollTop, behavior: 'instant' });
    }
  });
};

// Nested cards have their own expansions, so only count the card's own one
const isOwnExpansion = (card: SugarElement<HTMLElement>, element: SugarElement<Node>): boolean =>
  SugarNode.isElement(element)
  && Selectors.is(element, '.tox-card__expansion-content')
  && SelectorFind.closest(element, '.tox-card').exists((closest) => Compare.eq(closest, card));

export const CardListController: FC<CardListControllerProps> = ({
  children,
  focusedIndex,
  onFocusedIndexChange,
  selectedIndex,
  onSelectCard
}) => {
  const controllerValue = useMemo<CardListControllerContextValue>(() => ({
    focusedIndex,
    selectedIndex,
    onFocusedIndexChange,
    onSelectCard
  }), [ focusedIndex, selectedIndex, onFocusedIndexChange, onSelectCard ]);

  return (
    <CardListControllerContext.Provider value={controllerValue}>
      {children}
    </CardListControllerContext.Provider>
  );
};

interface CardListImplProps {
  readonly children: PropsWithChildren['children'];
  readonly className?: string;
  readonly ariaLabel?: string;
  readonly cycles: boolean;
  readonly focusedIndex: number;
  readonly selectedIndex: number | undefined;
  readonly setFocusedIndex: (index: number) => void;
  readonly onSelectCard: ((index: number) => void) | undefined;
  readonly execute: (focused: SugarElement<HTMLElement>) => Optional<boolean>;
}

const CardListImpl: FC<CardListImplProps> = ({
  children,
  className,
  ariaLabel,
  cycles,
  focusedIndex,
  selectedIndex,
  setFocusedIndex,
  onSelectCard,
  execute
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = containerRef.current;
    const card = list?.querySelectorAll<HTMLElement>('.tox-card')[focusedIndex];
    if (Type.isNullable(list) || Type.isNullable(card)) {
      return Fun.noop;
    }

    const listElement = SugarElement.fromDom(list);
    const cardElement = SugarElement.fromDom(card);
    scrollToCard(listElement, cardElement);

    // Selecting a card expands it, which can start a render later, so the first scroll can fall short.
    // Scroll again once it is full height. Without a transition this never fires and cleanup removes it.
    const expanded = DomEvent.bind<TransitionEvent>(cardElement, 'transitionend', (e) => {
      if (e.raw.propertyName === 'grid-template-rows' && isOwnExpansion(cardElement, e.target)) {
        expanded.unbind();
        scrollToCard(listElement, cardElement);
      }
    });
    return expanded.unbind;
  }, [ focusedIndex ]);

  const contextValue = useMemo<CardListContextValue>(() => ({
    focusedIndex,
    selectedIndex,
    setFocusedIndex,
    onSelectCard
  }), [ focusedIndex, selectedIndex, setFocusedIndex, onSelectCard ]);

  KeyboardNavigationHooks.useFlowKeyNavigation({
    containerRef,
    selector: '.tox-card',
    allowVertical: true,
    allowHorizontal: false,
    cycles,
    closest: false,
    execute
  });

  const listClassName = Bem.block('tox-card-list') + (Type.isNonNullable(className) ? ` ${className}` : '');

  return (
    <CardListContext.Provider value={contextValue}>
      <div
        ref={containerRef}
        role="listbox"
        aria-label={ariaLabel ?? 'Card list'}
        className={listClassName}
      >
        {children}
      </div>
    </CardListContext.Provider>
  );
};

const CardListControlled: FC<CardListProps> = ({
  children,
  className,
  ariaLabel,
  cycles = false,
  execute = defaultExecute
}) => {
  const controllerContext = useCardListControllerContext();

  if (controllerContext === null) {
    throw new Error('CardList: Controlled mode requires CardListController wrapper');
  }

  const setFocusedIndex = useCallback((index: number) => {
    controllerContext.onFocusedIndexChange(index);
  }, [ controllerContext ]);

  const handleSelectCard = useCallback((index: number) => {
    controllerContext.onSelectCard?.(index);
  }, [ controllerContext ]);

  return (
    <CardListImpl
      children={children}
      className={className}
      ariaLabel={ariaLabel}
      cycles={cycles}
      focusedIndex={controllerContext.focusedIndex}
      selectedIndex={controllerContext.selectedIndex}
      setFocusedIndex={setFocusedIndex}
      onSelectCard={handleSelectCard}
      execute={execute}
    />
  );
};

const CardListUncontrolled: FC<CardListProps> = ({
  children,
  className,
  ariaLabel,
  cycles = false,
  defaultFocusedIndex = 0,
  defaultSelectedIndex,
  onSelectCard,
  execute = defaultExecute
}) => {
  const [ focusedIndex, setFocusedIndex ] = useState(defaultFocusedIndex);
  const [ selectedIndex, setSelectedIndex ] = useState(defaultSelectedIndex);

  const handleSelectCard = useCallback((index: number) => {
    onSelectCard?.(index);
    setSelectedIndex(index);
  }, [ onSelectCard ]);

  return (
    <CardListImpl
      children={children}
      className={className}
      ariaLabel={ariaLabel}
      cycles={cycles}
      focusedIndex={focusedIndex}
      selectedIndex={selectedIndex}
      setFocusedIndex={setFocusedIndex}
      onSelectCard={handleSelectCard}
      execute={execute}
    />
  );
};

export const CardList: FC<CardListProps> = (props) => {
  const controllerContext = useCardListControllerContext();

  return controllerContext !== null
    ? <CardListControlled {...props} />
    : <CardListUncontrolled {...props} />;
};

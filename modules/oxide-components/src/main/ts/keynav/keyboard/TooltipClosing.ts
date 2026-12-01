import { tooltipsEventTarget } from '../../components/tooltip/internals/Context';

/**
 * Closes any open tooltip before Escape is used for navigation.
 * - `CloseActiveTooltips` closes oxide tooltips.
 * - `CloseExternalTooltips` lets a host (e.g. a TinyMCE plugin) close its own tooltips, like the alloy toolbar ones.
 * Both are cancelable; a listener cancels the event when it closed a tooltip.
 * Returns true when at least one tooltip was closed.
 */
export const closeAllTooltips = (): boolean => {
  const oxideNotCancelled = tooltipsEventTarget.dispatchEvent(new window.CustomEvent('CloseActiveTooltips', { cancelable: true }));
  const externalNotCancelled = tooltipsEventTarget.dispatchEvent(new window.CustomEvent('CloseExternalTooltips', { cancelable: true }));
  return !oxideNotCancelled || !externalNotCancelled;
};

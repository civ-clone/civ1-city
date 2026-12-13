import BuildOnce from '@civ-clone/core-city-build/Rules/BuildOnce';
export declare const IMPROVEMENTS_GO_IN_ONCE =
  'civ1-city:city/build-once/improvements';
/**
 * A city has one of each improvement, and a Wonder is one too, so each goes in its build line once: it can't be
 *  queued while it is being built or already queued (civ-clone/web-renderer#949). Civ1 has no queue, so this follows
 *  its rule that a city can't hold two of the same improvement. Units and spaceship parts can be lined up as often as
 *  the player likes.
 */
export declare const getRules: () => BuildOnce[];
export default getRules;

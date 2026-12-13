import { IBuildable as Buildable } from '@civ-clone/core-city-build/Buildable';
import BuildOnce from '@civ-clone/core-city-build/Rules/BuildOnce';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';

export const IMPROVEMENTS_GO_IN_ONCE = 'civ1-city:city/build-once/improvements';

const isImprovement = (item: Buildable): boolean =>
  (item as unknown as { prototype: unknown }).prototype instanceof
  CityImprovement;

/**
 * A city has one of each improvement, and a Wonder is one too, so each goes in its build line once: it can't be
 *  queued while it is being built or already queued (civ-clone/web-renderer#949). Civ1 has no queue, so this follows
 *  its rule that a city can't hold two of the same improvement. Units and spaceship parts can be lined up as often as
 *  the player likes.
 */
export const getRules = (): BuildOnce[] => [
  new BuildOnce(
    IMPROVEMENTS_GO_IN_ONCE,
    new Criterion(isImprovement),
    new Effect((): boolean => true)
  ),
];

export default getRules;

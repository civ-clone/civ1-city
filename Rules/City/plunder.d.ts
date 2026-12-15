import { CityGrowthRegistry } from '@civ-clone/core-city-growth/CityGrowthRegistry';
import { CityRegistry } from '@civ-clone/core-city/CityRegistry';
import { Engine } from '@civ-clone/core-engine/Engine';
import { PlayerTreasuryRegistry } from '@civ-clone/core-treasury/PlayerTreasuryRegistry';
import Captured from '@civ-clone/core-city/Rules/Captured';
export declare const PLUNDER_RULE = 'civ1-city:city/captured/plunder';
/**
 * The gold a city of `size` is worth to its owner, who has `gold` and `citizens` in all (civd `CAPTURE.C`
 *  `unrest_chance`): the treasury's share by the city's size, worked out in whichever order keeps it within 16 bits.
 */
export declare const plunderShare: (
  size: number,
  gold: number,
  citizens: number
) => number;
export interface PlunderDependencies {
  cityGrowthRegistry?: CityGrowthRegistry;
  cityRegistry?: CityRegistry;
  engine?: Engine;
  playerTreasuryRegistry?: PlayerTreasuryRegistry;
}
/**
 * A captured city's loser gives up the city's share of its treasury, on every capture, conquest or incitement, as
 *  v474.05 (civd `CAPTURE.C` `capunit`, civ-clone/web-renderer#1004):
 *
 *      val = clamp(unrest_chance(b), 0, money[old]);
 *      ...
 *      money[old] -= val;
 *      if (a)
 *          money[a] += val;
 *
 * Barbarians take it but don't keep it. At `High`, before civ1-city's `shrink`, so the share is the city's size before
 *  the capture costs it a citizen, and its loser's citizens with the city's still counted, as v474.05 has them.
 *  `city:plundered` tells both sides, as for Civilization II, with the capture's cause, so a listener can tell an
 *  incitement from a conquest (civ-clone/web-renderer#1612).
 */
export declare const getRules: ({
  cityGrowthRegistry,
  cityRegistry,
  engine,
  playerTreasuryRegistry,
}?: PlunderDependencies) => Captured[];
export default getRules;

import {
  CityGrowthRegistry,
  instance as cityGrowthRegistryInstance,
} from '@civ-clone/core-city-growth/CityGrowthRegistry';
import {
  CityRegistry,
  instance as cityRegistryInstance,
} from '@civ-clone/core-city/CityRegistry';
import {
  Engine,
  instance as engineInstance,
} from '@civ-clone/core-engine/Engine';
import {
  PlayerTreasuryRegistry,
  instance as playerTreasuryRegistryInstance,
} from '@civ-clone/core-treasury/PlayerTreasuryRegistry';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import Effect from '@civ-clone/core-rule/Effect';
import { Gold } from '@civ-clone/library-city/Yields';
import High from '@civ-clone/core-rule/Priorities/High';
import Player from '@civ-clone/core-player/Player';
import PlayerTreasury from '@civ-clone/core-treasury/PlayerTreasury';
import isBarbarian from '@civ-clone/base-civilization-barbarian/isBarbarian';

export const PLUNDER_RULE = 'civ1-city:city/captured/plunder';

/**
 * The gold a city of `size` is worth to its owner, who has `gold` and `citizens` in all (civd `CAPTURE.C`
 *  `unrest_chance`): the treasury's share by the city's size, worked out in whichever order keeps it within 16 bits.
 */
export const plunderShare = (
  size: number,
  gold: number,
  citizens: number
): number =>
  Math.trunc(32000 / size) > gold
    ? Math.trunc((gold * size) / (citizens + 1))
    : Math.trunc(gold / (citizens + 1)) * size;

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
export const getRules = ({
  cityGrowthRegistry = cityGrowthRegistryInstance,
  cityRegistry = cityRegistryInstance,
  engine = engineInstance,
  playerTreasuryRegistry = playerTreasuryRegistryInstance,
}: PlunderDependencies = {}): Captured[] => {
  const goldOf = (player: Player): PlayerTreasury | null =>
      playerTreasuryRegistry
        .getByPlayer(player)
        .find((treasury: PlayerTreasury) => treasury.yield() === Gold) ?? null,
    sizeOf = (city: City): number => cityGrowthRegistry.getByCity(city).size();

  return [
    new Captured(
      PLUNDER_RULE,
      new High(),
      new Effect(
        (city: City, captor: Player, loser: Player, cause: unknown): void => {
          const loserGold = goldOf(loser);

          if (loserGold === null) {
            return;
          }

          const gold = loserGold.value(),
            // The city is already the captor's (`City#capture`): v474.05 still counts it as the loser's.
            citizens = cityRegistry
              .getByPlayer(loser)
              .filter((other: City): boolean => other !== city)
              .reduce(
                (total: number, other: City): number => total + sizeOf(other),
                sizeOf(city)
              ),
            amount = Math.min(
              Math.max(plunderShare(sizeOf(city), gold, citizens), 0),
              gold
            );

          if (amount <= 0) {
            return;
          }

          loserGold.subtract(amount);

          if (!isBarbarian(captor)) {
            goldOf(captor)?.add(amount);
          }

          engine.emit('city:plundered', city, captor, loser, amount, cause);
        }
      )
    ),
  ];
};

export default getRules;

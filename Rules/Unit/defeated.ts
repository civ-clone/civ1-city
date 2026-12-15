import {
  CityGrowthRegistry,
  instance as cityGrowthRegistryInstance,
} from '@civ-clone/core-city-growth/CityGrowthRegistry';
import {
  CityImprovementRegistry,
  instance as cityImprovementRegistryInstance,
} from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import {
  CityRegistry,
  instance as cityRegistryInstance,
} from '@civ-clone/core-city/CityRegistry';
import {
  ClientRegistry,
  instance as clientRegistryInstance,
} from '@civ-clone/core-client/ClientRegistry';
import {
  GameDifficultyRegistry,
  instance as gameDifficultyRegistryInstance,
} from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import { Attack } from '@civ-clone/civ1-unit/Actions';
import { Chieftain } from '@civ-clone/civ1-difficulty/Difficulties';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import { CityWalls } from '@civ-clone/library-city/CityImprovements';
import Criterion from '@civ-clone/core-rule/Criterion';
import Defeated from '@civ-clone/core-unit/Rules/Defeated';
import Description from '@civ-clone/core-rule/Description';
import Effect from '@civ-clone/core-rule/Effect';
import isHuman from '@civ-clone/civ1-difficulty/isHuman';
import { levelOf } from '@civ-clone/civ1-difficulty/level';

export const getRules: (
  cityRegistry?: CityRegistry,
  cityGrowthRegistry?: CityGrowthRegistry,
  cityImprovementRegistry?: CityImprovementRegistry,
  gameDifficultyRegistry?: GameDifficultyRegistry,
  clientRegistry?: ClientRegistry
) => Defeated[] = (
  cityRegistry: CityRegistry = cityRegistryInstance,
  cityGrowthRegistry: CityGrowthRegistry = cityGrowthRegistryInstance,
  cityImprovementRegistry: CityImprovementRegistry = cityImprovementRegistryInstance,
  gameDifficultyRegistry: GameDifficultyRegistry = gameDifficultyRegistryInstance,
  clientRegistry: ClientRegistry = clientRegistryInstance
): Defeated[] => [
  // After `civ1-unit`'s `unit/defeated/emit-and-destroy`, which is High: the attacker's win destroys the defender, and
  //  counts it as a loss, before the city shrinks, as v474.05's `battle` (`BATTLE.C`) drops the defender before `vanish`
  //  (`CONTROL.C`) removes a city of size 1 (civ-clone/web-renderer#1000). Not Low: other packages' `Defeated` rules
  //  (the computer player's, which may buy a defender for an empty city) should still see a city of size 1 gone.
  //  `civ1-unit`'s rule also announces the defeat (`unit:defeated`).
  //
  // As v474.05 (civd `CONTROL.C` ~795, civ-clone/web-renderer#1279), the city doesn't shrink when it has City Walls,
  //  when the attacker is at sea (`iw`, the attacker's square, is Ocean), or at Chieftain when it's the human's
  //  (`cur_tier != 0 || stk_plr != civnow`):
  //
  //    if (U.type != -1 && !(townbuf[uk].buildings & HAS_CITY_WALLS) && iw != 10 && (cur_tier != 0 || stk_plr != civnow))
  //        --townbuf[uk].size;
  new Defeated(
    'civ1-city:unit/defeated/shrink-defended-city',
    new Criterion(
      (defeated, by, action) =>
        action instanceof Attack &&
        action.to() === defeated.tile() &&
        cityRegistry.getByTile(action.to()) !== null
    ),
    new Criterion(
      (defeated) =>
        !cityImprovementRegistry
          .getByCity(cityRegistry.getByTile(defeated.tile())!)
          .some(
            (improvement: CityImprovement): boolean =>
              improvement instanceof CityWalls
          )
    ),
    new Criterion((defeated, by) => !by.tile().isWater()),
    new Criterion(
      (defeated) =>
        levelOf(gameDifficultyRegistry) !== Chieftain.level() ||
        !isHuman(
          cityRegistry.getByTile(defeated.tile())!.player(),
          clientRegistry
        )
    ),
    new Effect((defeated, by, action) => {
      const city = cityRegistry.getByTile(defeated.tile());

      // Gone already, should an earlier rule have taken it.
      if (city === null) {
        return;
      }

      cityGrowthRegistry.getByCity(city).shrink(action);
    }),
    // For the Civilopedia (civ-clone/web-renderer#1604): City Walls keep the city's size, as the second criterion
    //  says.
    new Description({
      type: 'protects_from',
      subject: CityWalls,
      event: 'defeat',
      what: 'size',
    })
  ),
];

export default getRules;

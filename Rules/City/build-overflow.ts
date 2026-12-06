import {
  ClientRegistry,
  instance as clientRegistryInstance,
} from '@civ-clone/core-client/ClientRegistry';
import { IBuildable as Buildable } from '@civ-clone/core-city-build/Buildable';
import BuildOverflow from '@civ-clone/core-city-build/Rules/BuildOverflow';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import { Diplomat } from '@civ-clone/civ1-unit/Units';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Wonder from '@civ-clone/core-wonder/Wonder';
import isHuman from '@civ-clone/civ1-difficulty/isHuman';

export const COMPUTER_PLAYERS_KEEP_SPARE_SHIELDS =
  'civ1-city:city/build-overflow/computer-players';

const isWonder = (item: Buildable): boolean =>
  (item as unknown) === Wonder ||
  (item as unknown as { prototype: unknown }).prototype instanceof Wonder;

/**
 * A computer player's city keeps the shields left over once it completes a unit or an improvement, towards its next
 *  build, as v474.05 (civd `CITYMGT.C` ~587 and ~694, which subtract the cost from the box). The human's box goes back to
 *  0, as it does after a Wonder for everyone (`if ((human_set & (1 << selected_owner)) || scratch_i > 24)`), which is
 *  what core-city-build does with no rule (civ-clone/web-renderer#1065). So does a computer player's after a Diplomat:
 *  v474.05 makes none in the city for one (`if (selected_owner == civnow || townbuf[city].production != UTYPE_DIPLOMAT)
 *  unit = create_unit(...)`), so it falls to the branch that empties the box.
 */
export const getRules = (
  clientRegistry: ClientRegistry = clientRegistryInstance
): BuildOverflow[] => [
  new BuildOverflow(
    COMPUTER_PLAYERS_KEEP_SPARE_SHIELDS,
    new Criterion(
      (cityBuild: CityBuild): boolean =>
        !isHuman(cityBuild.city().player(), clientRegistry)
    ),
    new Criterion(
      (cityBuild: CityBuild, item: Buildable): boolean => !isWonder(item)
    ),
    new Criterion(
      (cityBuild: CityBuild, item: Buildable): boolean =>
        (item as unknown) !== Diplomat
    ),
    new Effect(
      (
        cityBuild: CityBuild,
        item: Buildable,
        progress: number,
        cost: number
      ): number => Math.max(progress - cost, 0)
    )
  ),
];

export default getRules;

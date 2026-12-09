import {
  Engine,
  instance as engineInstance,
} from '@civ-clone/core-engine/Engine';
import {
  UnitRegistry,
  instance as unitRegistryInstance,
} from '@civ-clone/core-unit/UnitRegistry';
import City from '@civ-clone/core-city/City';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import { Land } from '@civ-clone/civ1-unit/Types';
import { Low } from '@civ-clone/core-rule/Priorities';
import Lost from '@civ-clone/core-city/Rules/Lost';
import Player from '@civ-clone/core-player/Player';
import Unit from '@civ-clone/core-unit/Unit';
import { isA } from '@civ-clone/core-unit/traits';

// A player lost a city, taken or destroyed, told once as theirs (civ-clone/web-renderer#627): `city:lost` with the
//  city, whose loss it is, who took or destroyed it (or `null`), and whether the city is gone.
export const getRules = (
  engine: Engine = engineInstance,
  unitRegistry: UnitRegistry = unitRegistryInstance
): Lost[] => [
  new Lost(
    'civ1-city:city/lost/emit',
    new Effect(
      (
        city: City,
        player: Player,
        by: Player | null,
        cause: unknown,
        destroyed: boolean
      ): void => {
        engine.emit('city:lost', city, player, by, destroyed);
      }
    )
  ),

  // The ships and aircraft in the city go with it, wherever their home; units on land stay on its square
  //  (civ-clone/web-renderer#969). v474.05 `vanish` (`ECONOMY.C`), once it has disbanded the units the city supported:
  //
  //  ```c
  //  u = map_stack(x, y);
  //  if (u != -1)
  //      each_stack(townbuf[idx].owner, u, kill_stack_cb);
  //  ```
  //
  //  where `kill_stack_cb` (`UNITS.C`) disbands any unit that isn't a land unit:
  //  `if (utypes[armydata[group][index].type].domain != 0) drop_u_stack(group, index);`. `drop_u_stack` takes a
  //  ship's cargo with it only at sea (`terrain_at(...) == 10`), which a city's square never is, so the land units
  //  aboard stay in the city, as `civ1-unit`'s `unit/destroyed/lose-cargo` leaves them; an aircraft aboard a Carrier
  //  goes, as an aircraft. Lost to no one, as the city's own units are: v474.05 counts a loss in `drop_u_stack` only
  //  while `see_fight_all` is set, and `CONTROL.C` clears it after a battle, before the city that lost it vanishes.
  //  Only the city's player can have units on its square as it goes: a city is conquered only once nothing defends it,
  //  and one incited to revolt is never destroyed (`city/captured/shrink`).
  //
  //  A `Lost` rule, run once the city is gone (`destroyed`), and Low, so after every `Destroyed` rule (the units the
  //  city supported go first) and after `civ1-player`'s `city/lost/defeat-when-last-city`: when the city was its
  //  player's last, the defeat destroys all its units, these among them, once each (civ-clone/web-renderer#627);
  //  destroying one here first would defeat the player from inside its own destruction (`civ1-player`'s
  //  `unit/destroyed/defeat-when-no-cities`), and it would be destroyed twice. `getByTile` leaves out the units the
  //  defeat took; the guard is for one destroyed while the list is walked.
  new Lost(
    'civ1-city:city/lost/destroy-ships-and-aircraft',
    new Low(),
    new Criterion(
      (
        city: City,
        player: Player,
        by: Player | null,
        cause: unknown,
        destroyed: boolean
      ): boolean => destroyed
    ),
    new Effect((city: City): void =>
      unitRegistry
        .getByTile(city.tile())
        .filter((unit: Unit): boolean => !isA(unit, Land))
        // Not a defender whose defeat destroyed the city: the attacker's win destroyed it first (`civ1-unit`'s High
        //  `unit/defeated/emit-and-destroy`), and, like those that went with the city already, as it supported them, or
        //  with its player, it is no longer on the square.
        .forEach((unit: Unit): void => {
          if (unit.destroyed()) {
            return;
          }

          unit.destroy();
        })
    )
  ),
];

export default getRules;

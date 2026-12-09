import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import Effect from '@civ-clone/core-rule/Effect';
import Engine from '@civ-clone/core-engine/Engine';
import Player from '@civ-clone/core-player/Player';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import { expect } from 'chai';
import lost from '../Rules/City/lost';
import setUpCity from './lib/setUpCity';

describe('city:lost', (): void => {
  it('is raised once for each city lost, as the player who held it', async (): Promise<void> => {
    const ruleRegistry = new RuleRegistry(),
      engine = new Engine(),
      told: [City, Player, Player | null, boolean][] = [],
      enemy = new Player(ruleRegistry);

    engine.on(
      'city:lost',
      (city: City, player: Player, by: Player | null, destroyed: boolean) =>
        told.push([city, player, by, destroyed])
    );
    ruleRegistry.register(...lost(engine));

    // Taken.
    const taken = await setUpCity({ ruleRegistry }),
      takenFrom = taken.player();

    taken.capture(enemy);

    expect(told).to.deep.equal([[taken, takenFrom, enemy, false]]);

    // Taken and razed in the capture, as a size 1 city is: the old owner's loss alone, once.
    const razed = await setUpCity({ ruleRegistry }),
      razedFrom = razed.player();

    ruleRegistry.register(
      new Captured(
        new Effect((city: City): void => {
          if (city === razed) {
            city.destroy();
          }
        })
      )
    );
    told.length = 0;
    razed.capture(enemy);

    expect(told).to.deep.equal([[razed, razedFrom, enemy, true]]);

    // Destroyed by nobody, as a starved city is.
    const starved = await setUpCity({ ruleRegistry }),
      starvedOwner = starved.player();

    told.length = 0;
    starved.destroy();

    expect(told).to.deep.equal([[starved, starvedOwner, null, true]]);
  });
});

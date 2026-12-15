import plunder, { plunderShare } from '../Rules/City/plunder';
import Barbarian from '@civ-clone/base-civilization-barbarian/Barbarian';
import City from '@civ-clone/core-city/City';
import CityGrowthRegistry from '@civ-clone/core-city-growth/CityGrowthRegistry';
import CityRegistry from '@civ-clone/core-city/CityRegistry';
import Engine from '@civ-clone/core-engine/Engine';
import { Gold } from '@civ-clone/library-city/Yields';
import Player from '@civ-clone/core-player/Player';
import PlayerWorldRegistry from '@civ-clone/core-player-world/PlayerWorldRegistry';
import PlayerTreasury from '@civ-clone/core-treasury/PlayerTreasury';
import PlayerTreasuryRegistry from '@civ-clone/core-treasury/PlayerTreasuryRegistry';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import { expect } from 'chai';
import setUpCity from './lib/setUpCity';

// civ-clone/web-renderer#1004: a captured city's loser gives up the city's share of its treasury, as v474.05 (civd
//  `CAPTURE.C` `capunit` and `unrest_chance`). Barbarians take it but don't keep it.
describe('city:captured:plunder', (): void => {
  const capture = async ({
    gold = 100,
    barbarian = false,
    cause = undefined,
  }: { gold?: number; barbarian?: boolean; cause?: unknown } = {}) => {
    const ruleRegistry = new RuleRegistry(),
      cityRegistry = new CityRegistry(),
      cityGrowthRegistry = new CityGrowthRegistry(),
      playerTreasuryRegistry = new PlayerTreasuryRegistry(),
      engine = new Engine(),
      loser = new Player(ruleRegistry),
      captor = new Player(ruleRegistry),
      city = await setUpCity({
        size: 4,
        player: loser,
        ruleRegistry,
        cityGrowthRegistry,
      }),
      other = await setUpCity({
        size: 5,
        player: loser,
        // Its own, so the loser has one world in each.
        playerWorldRegistry: new PlayerWorldRegistry(),
        ruleRegistry,
        cityGrowthRegistry,
      }),
      loserGold = new PlayerTreasury(loser, Gold),
      captorGold = new PlayerTreasury(captor, Gold),
      events: [City, Player, Player, number, unknown][] = [];

    if (barbarian) {
      captor.setCivilization(new Barbarian());
    }

    cityRegistry.register(city, other);
    playerTreasuryRegistry.register(loserGold, captorGold);
    loserGold.add(gold);
    captorGold.add(10);

    ruleRegistry.register(
      ...plunder({
        cityGrowthRegistry,
        cityRegistry,
        engine,
        playerTreasuryRegistry,
      })
    );

    engine.on(
      'city:plundered',
      (...args: [City, Player, Player, number, unknown]): void => {
        events.push(args);
      }
    );

    city.capture(captor, cause);

    return { captor, captorGold, city, events, loser, loserGold };
  };

  it("should take the city's share of the loser's gold, by its size over the loser's citizens plus one", async (): Promise<void> => {
    const { captor, captorGold, city, events, loser, loserGold } =
      await capture();

    // 100 × 4 ÷ (4 + 5 + 1).
    expect(loserGold.value()).equal(60);
    expect(captorGold.value()).equal(50);
    expect(events).eql([[city, captor, loser, 40, null]]);
  });

  it('should say what caused the capture, so an incitement can be told as one (civ-clone/web-renderer#1612)', async (): Promise<void> => {
    const cause = {},
      { events } = await capture({ cause });

    expect(events.map((event) => event[4])).eql([cause]);
    expect(events[0][4] === cause).true;
  });

  it('should take it from the loser but give the Barbarians nothing', async (): Promise<void> => {
    const { captorGold, loserGold } = await capture({ barbarian: true });

    expect(loserGold.value()).equal(60);
    expect(captorGold.value()).equal(10);
  });

  it('should take nothing, and say nothing, from an empty treasury', async (): Promise<void> => {
    const { events, loserGold } = await capture({ gold: 0 });

    expect(loserGold.value()).equal(0);
    expect(events).eql([]);
  });

  it('should round as v474.05 does, in either order', (): void => {
    // 32000 ÷ 4 is over 7: size first.
    expect(plunderShare(4, 7, 9)).equal(2);
    // 32000 ÷ 4 isn't over 9000: the share per citizen first, rounded down, then the size.
    expect(plunderShare(4, 9000, 9)).equal(3600);
    expect(plunderShare(4, 9001, 10)).equal(3272);
  });
});

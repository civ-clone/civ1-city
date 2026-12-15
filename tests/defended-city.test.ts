import { Chieftain, King } from '@civ-clone/civ1-difficulty/Difficulties';
import AIClient from '@civ-clone/core-ai-client/AIClient';
import { Attack } from '@civ-clone/civ1-unit/Actions';
import CityGrowthRegistry from '@civ-clone/core-city-growth/CityGrowthRegistry';
import CityImprovementRegistry from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import CityRegistry from '@civ-clone/core-city/CityRegistry';
import { CityWalls } from '@civ-clone/library-city/CityImprovements';
import Client from '@civ-clone/core-client/Client';
import ClientRegistry from '@civ-clone/core-client/ClientRegistry';
import Defeated from '@civ-clone/core-unit/Rules/Defeated';
import GameDifficultyRegistry from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import Player from '@civ-clone/core-player/Player';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import { Warrior } from '@civ-clone/civ1-unit/Units';
import defeated from '../Rules/Unit/defeated';
import { expect } from 'chai';
import setUpCity from './lib/setUpCity';

// A city whose defender loses shrinks by one, but not with City Walls, nor to an attacker at sea, nor at Chieftain when
//  it's the human's, as v474.05 (civd `CONTROL.C` ~795, civ-clone/web-renderer#1279).
describe('unit:defeated: a defended city shrinks', (): void => {
  const fight = async ({
    walls = false,
    atSea = false,
    Level = King,
    human = false,
  }: {
    walls?: boolean;
    atSea?: boolean;
    Level?: typeof King;
    human?: boolean;
  } = {}): Promise<number> => {
    const ruleRegistry = new RuleRegistry(),
      cityRegistry = new CityRegistry(),
      cityGrowthRegistry = new CityGrowthRegistry(),
      cityImprovementRegistry = new CityImprovementRegistry(),
      gameDifficultyRegistry = new GameDifficultyRegistry(),
      clientRegistry = new ClientRegistry(),
      city = await setUpCity({ ruleRegistry, cityGrowthRegistry, size: 3 }),
      enemy = new Player(ruleRegistry),
      from = city.tile().getNeighbour('e'),
      defender = new Warrior(city, city.player(), city.tile(), ruleRegistry),
      // Only its square is read: water for an attack from a ship.
      attacker = new Warrior(null, enemy, from, ruleRegistry);

    cityRegistry.register(city);
    gameDifficultyRegistry.set(Level);
    clientRegistry.register(
      human ? new Client(city.player()) : new AIClient(city.player())
    );

    if (walls) {
      cityImprovementRegistry.register(new CityWalls(city, ruleRegistry));
    }

    if (atSea) {
      attacker.tile = (): Tile =>
        ({ isWater: (): boolean => true } as unknown as Tile);
    }

    ruleRegistry.register(
      ...defeated(
        cityRegistry,
        cityGrowthRegistry,
        cityImprovementRegistry,
        gameDifficultyRegistry,
        clientRegistry
      )
    );

    ruleRegistry.process(
      Defeated,
      defender,
      attacker as Unit,
      new Attack(from, city.tile(), attacker, ruleRegistry)
    );

    return cityGrowthRegistry.getByCity(city).size();
  };

  it('should shrink a city without walls by one', async (): Promise<void> => {
    expect(await fight()).equal(2);
  });

  it('should leave a city with City Walls as it was', async (): Promise<void> => {
    expect(await fight({ walls: true })).equal(3);
  });

  it('should leave a city attacked from the sea as it was', async (): Promise<void> => {
    expect(await fight({ atSea: true })).equal(3);
  });

  it("should leave the human's city as it was at Chieftain", async (): Promise<void> => {
    expect(await fight({ Level: Chieftain, human: true })).equal(3);
  });

  it("should shrink a computer player's city at Chieftain, and the human's above it", async (): Promise<void> => {
    expect(await fight({ Level: Chieftain })).equal(2);
    expect(await fight({ human: true })).equal(2);
  });

  it('should say City Walls keep its size, for the Civilopedia (civ-clone/web-renderer#1604)', (): void => {
    expect(
      defeated(new CityRegistry(), new CityGrowthRegistry()).flatMap((rule) =>
        rule.descriptions()
      )
    ).eql([
      {
        type: 'protects_from',
        subject: CityWalls,
        event: 'defeat',
        what: 'size',
      },
    ]);
  });
});

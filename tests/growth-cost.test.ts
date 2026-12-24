import {
  Chieftain,
  Emperor,
  Prince,
} from '@civ-clone/civ1-difficulty/Difficulties';
import AIClient from '@civ-clone/core-ai-client/AIClient';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import Client from '@civ-clone/core-client/Client';
import ClientRegistry from '@civ-clone/core-client/ClientRegistry';
import GameDifficultyRegistry from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import { expect } from 'chai';
import CityGrowthRegistry from '@civ-clone/core-city-growth/CityGrowthRegistry';
import grow from '../Rules/City/grow';
import growthCost from '../Rules/City/growth-cost';
import shrink from '../Rules/City/shrink';
import Effect from '@civ-clone/core-rule/Effect';
import Player from '@civ-clone/core-player/Player';
import PlayerRegistry from '@civ-clone/core-player/PlayerRegistry';
import Rank from '@civ-clone/core-power/Rules/Rank';
import { Turn } from '@civ-clone/core-turn-based-game/Turn';
import { Year } from '@civ-clone/core-game-year/Year';
import setUpCity from './lib/setUpCity';

describe('city:growth-cost', (): void => {
  const foodBox = async (
    Level: typeof Prince,
    human: boolean,
    leader: Player | null = null
  ): Promise<number> => {
    const ruleRegistry = new RuleRegistry(),
      clientRegistry = new ClientRegistry(),
      gameDifficultyRegistry = new GameDifficultyRegistry(),
      city = await setUpCity({ ruleRegistry });

    gameDifficultyRegistry.set(Level);
    clientRegistry.register(
      human ? new Client(city.player()) : new AIClient(city.player())
    );
    const playerRegistry = new PlayerRegistry();

    playerRegistry.register(city.player());

    if (leader !== null) {
      clientRegistry.register(new Client(leader));
      playerRegistry.register(leader);
    }

    ruleRegistry.register(
      new Rank(new Effect((player: Player) => (player === leader ? 1 : 0))),
      ...growthCost(gameDifficultyRegistry, clientRegistry, {
        playerRegistry,
        ruleRegistry,
        turn: new Turn(),
        year: { value: () => 1 } as Year,
      })
    );

    return new CityGrowth(city, ruleRegistry).cost().value();
  };

  it('should fill at 20 for a size 1 human city at every level', async (): Promise<void> => {
    expect(await foodBox(Chieftain, true)).equal(20);
    expect(await foodBox(Emperor, true)).equal(20);
  });

  it('should fill at 32 for a size 1 Chieftain computer city, and 16 on Emperor', async (): Promise<void> => {
    expect(await foodBox(Chieftain, false)).equal(32);
    expect(await foodBox(Emperor, false)).equal(16);
  });

  it('should be worked out for the city’s owner as it grows and shrinks', async (): Promise<void> => {
    const boxes = async (
      Level: typeof Prince,
      human: boolean
    ): Promise<number[]> => {
      const ruleRegistry = new RuleRegistry(),
        clientRegistry = new ClientRegistry(),
        cityGrowthRegistry = new CityGrowthRegistry(),
        gameDifficultyRegistry = new GameDifficultyRegistry(),
        city = await setUpCity({ ruleRegistry, cityGrowthRegistry });

      gameDifficultyRegistry.set(Level);
      clientRegistry.register(
        human ? new Client(city.player()) : new AIClient(city.player())
      );
      ruleRegistry.register(
        ...growthCost(gameDifficultyRegistry, clientRegistry),
        ...grow(cityGrowthRegistry),
        ...shrink(cityGrowthRegistry)
      );

      const cityGrowth = new CityGrowth(city, ruleRegistry),
        box = () => cityGrowth.cost().value(),
        born = box();

      cityGrowth.grow();

      const grown = box();

      cityGrowth.shrink();

      return [born, grown, box()];
    };

    expect(await boxes(Chieftain, false)).eql([32, 48, 32]);
    expect(await boxes(Emperor, false)).eql([16, 24, 16]);
    expect(await boxes(Emperor, true)).eql([20, 30, 20]);
  });

  it('should fill at 12 on Emperor, and 20 on Prince, for a size 1 computer city from AD while a human leads', async (): Promise<void> => {
    expect(await foodBox(Emperor, false, new Player())).equal(12);
    expect(await foodBox(Prince, false, new Player())).equal(20);
    expect(await foodBox(Prince, false)).equal(24);
    expect(await foodBox(Chieftain, false, new Player())).equal(32);
  });
});

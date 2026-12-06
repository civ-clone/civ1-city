import { Build, IBuildCriterion } from '@civ-clone/core-city-build/Rules/Build';
import AIClient from '@civ-clone/core-ai-client/AIClient';
import AvailableCityBuildItemsRegistry from '@civ-clone/core-city-build/AvailableCityBuildItemsRegistry';
import { BuildProgress } from '@civ-clone/core-city-build/Yields';
import Client from '@civ-clone/core-client/Client';
import ClientRegistry from '@civ-clone/core-client/ClientRegistry';
import { IBuildable } from '@civ-clone/core-city-build/Buildable';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import { Temple } from '@civ-clone/library-city/CityImprovements';
import { Diplomat, Warrior } from '@civ-clone/civ1-unit/Units';
import Wonder from '@civ-clone/core-wonder/Wonder';
import buildOverflow from '../Rules/City/build-overflow';
import { buildCost } from '@civ-clone/core-city-build/Rules/BuildCost';
import { expect } from 'chai';
import setUpCity from './lib/setUpCity';

class TestWonder extends Wonder {}

// civ-clone/web-renderer#1065: a computer player's city keeps its spare shields after a unit or an improvement, as
//  v474.05 (civd `CITYMGT.C` ~587 and ~694). The human's, and anyone's after a Wonder, go back to 0.
describe('city:build-overflow', (): void => {
  // The progress left once a city of the human's or a computer player's completes `Item`, costing 10, with 13.
  const leftOver = async (
    Item: IBuildable,
    human: boolean
  ): Promise<number> => {
    const ruleRegistry = new RuleRegistry(),
      clientRegistry = new ClientRegistry(),
      availableBuildItemsRegistry = new AvailableCityBuildItemsRegistry(),
      city = await setUpCity({ ruleRegistry }),
      cityBuild = new CityBuild(
        city,
        availableBuildItemsRegistry,
        ruleRegistry
      );

    clientRegistry.register(
      human ? new Client(city.player()) : new AIClient(city.player())
    );

    ruleRegistry.register(
      new Build(new Effect((): IBuildCriterion => new Criterion(() => true))),
      ...buildCost(Item, 10),
      ...buildOverflow(clientRegistry)
    );

    availableBuildItemsRegistry.register(Item);

    cityBuild.build(Item);
    cityBuild.add(new BuildProgress(13));
    cityBuild.check();

    return cityBuild.progress().value();
  };

  it("should keep a computer player's spare shields after a unit", async (): Promise<void> => {
    expect(await leftOver(Warrior as unknown as IBuildable, false)).equal(3);
  });

  it("should keep a computer player's spare shields after an improvement", async (): Promise<void> => {
    expect(await leftOver(Temple as unknown as IBuildable, false)).equal(3);
  });

  it("should empty a computer player's box after a Wonder", async (): Promise<void> => {
    expect(await leftOver(TestWonder as unknown as IBuildable, false)).equal(0);
  });

  it("should empty a computer player's box after a Diplomat", async (): Promise<void> => {
    expect(await leftOver(Diplomat as unknown as IBuildable, false)).equal(0);
  });

  it("should empty the human's box after a unit or an improvement", async (): Promise<void> => {
    expect(await leftOver(Warrior as unknown as IBuildable, true)).equal(0);
    expect(await leftOver(Temple as unknown as IBuildable, true)).equal(0);
  });
});

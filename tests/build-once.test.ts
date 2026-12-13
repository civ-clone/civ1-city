import { Granary, Temple } from '@civ-clone/library-city/CityImprovements';
import { Build, IBuildCriterion } from '@civ-clone/core-city-build/Rules/Build';
import AvailableCityBuildItemsRegistry from '@civ-clone/core-city-build/AvailableCityBuildItemsRegistry';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import { Warrior } from '@civ-clone/civ1-unit/Units';
import Wonder from '@civ-clone/core-wonder/Wonder';
import buildOnce from '../Rules/City/build-once';
import { buildCost } from '@civ-clone/core-city-build/Rules/BuildCost';
import { expect } from 'chai';
import setUpCity from './lib/setUpCity';

class Pyramids extends Wonder {}

// civ-clone/web-renderer#949: an improvement or a Wonder goes in a city's build line once; a unit as often as you like.
describe('city:build-once', (): void => {
  const setUp = async () => {
    const ruleRegistry = new RuleRegistry(),
      availableBuildItemsRegistry = new AvailableCityBuildItemsRegistry(),
      cityBuild = new CityBuild(
        await setUpCity({ ruleRegistry }),
        availableBuildItemsRegistry,
        ruleRegistry
      );

    ruleRegistry.register(
      ...buildOnce(),
      new Build(new Effect((): IBuildCriterion => new Criterion(() => true))),
      ...buildCost(Granary, 60),
      ...buildCost(Temple, 40),
      ...buildCost(Pyramids, 300),
      ...buildCost(Warrior, 10)
    );

    availableBuildItemsRegistry.register(Granary, Temple, Pyramids, Warrior);

    return cityBuild;
  };

  it("should refuse a second of an improvement or a Wonder, and not a unit's", async (): Promise<void> => {
    const cityBuild = await setUp();

    cityBuild.build(Temple);
    cityBuild.enqueue(Pyramids);
    cityBuild.enqueue(Warrior);
    cityBuild.enqueue(Warrior);

    expect(cityBuild.canEnqueue(Temple)).false;
    expect(cityBuild.canEnqueue(Pyramids)).false;
    expect(cityBuild.canEnqueue(Granary)).true;
    expect(cityBuild.canEnqueue(Warrior)).true;
    expect(() => cityBuild.enqueue(Temple)).throw(TypeError);
    expect(() => cityBuild.enqueue(Pyramids)).throw(TypeError);
    expect(cityBuild.queued()).eql([Pyramids, Warrior, Warrior]);
  });
});

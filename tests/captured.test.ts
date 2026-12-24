import { Build, IBuildCriterion } from '@civ-clone/core-city-build/Rules/Build';
import AIClient from '@civ-clone/core-ai-client/AIClient';
import AvailableCityBuildItemsRegistry from '@civ-clone/core-city-build/AvailableCityBuildItemsRegistry';
import BuildCostModifier from '@civ-clone/core-city-build/Rules/BuildCostModifier';
import City from '@civ-clone/core-city/City';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import CityBuildRegistry from '@civ-clone/core-city-build/CityBuildRegistry';
import { buildCost } from '@civ-clone/core-city-build/Rules/BuildCost';
import CityGrowthRegistry from '@civ-clone/core-city-growth/CityGrowthRegistry';
import CityRegistry from '@civ-clone/core-city/CityRegistry';
import Client from '@civ-clone/core-client/Client';
import ClientRegistry from '@civ-clone/core-client/ClientRegistry';
import Player from '@civ-clone/core-player/Player';
import PlayerWorld from '@civ-clone/core-player-world/PlayerWorld';
import { Production } from '@civ-clone/civ1-world/Yields';
import PlayerWorldRegistry from '@civ-clone/core-player-world/PlayerWorldRegistry';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import TileImprovementRegistry from '@civ-clone/core-tile-improvement/TileImprovementRegistry';
import UnitRegistry from '@civ-clone/core-unit/UnitRegistry';
import WorkedTileRegistry from '@civ-clone/core-city/WorkedTileRegistry';
import { Warrior } from '@civ-clone/civ1-unit/Units';
import buildingCancelled from '../Rules/City/building-cancelled';
import { Emperor } from '@civ-clone/civ1-difficulty/Difficulties';
import GameDifficultyRegistry from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import captured from '../Rules/City/captured';
import growthCost from '../Rules/City/growth-cost';
import InciteRevolt from '@civ-clone/base-unit-action-incite-revolt/InciteRevolt';
import { Revolt } from '@civ-clone/civ1-unit/lib/revolt';
import defectingUnits from '@civ-clone/civ1-unit/Rules/City/captured';
import WorkedTile from '@civ-clone/core-city/WorkedTile';
import created from '../Rules/City/created';
import destroyed from '../Rules/City/destroyed';
import { expect } from 'chai';
import setUpCity from './lib/setUpCity';
import shrink from '../Rules/City/shrink';
import tileReassigned from '../Rules/City/tile-reassigned';
import unitCreated from '@civ-clone/civ1-unit/Rules/Unit/created';
import unitDestroyed from '@civ-clone/civ1-unit/Rules/Unit/destroyed';
import Criterion from '@civ-clone/core-rule/Criterion';
import Destroyed from '@civ-clone/core-unit/Rules/Destroyed';
import Effect from '@civ-clone/core-rule/Effect';
import Unit from '@civ-clone/core-unit/Unit';
import BuildPriority from '@civ-clone/core-city-build/Rules/BuildPriority';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';

describe('city:captured', (): void => {
  const ruleRegistry = new RuleRegistry(),
    unitRegistry = new UnitRegistry(),
    cityRegistry = new CityRegistry(),
    tileImprovementRegistry = new TileImprovementRegistry(),
    cityBuildRegistry = new CityBuildRegistry(),
    cityGrowthRegistry = new CityGrowthRegistry(),
    playerWorldRegistry = new PlayerWorldRegistry(),
    workedTileRegistry = new WorkedTileRegistry(ruleRegistry),
    clientRegistry = new ClientRegistry();

  ruleRegistry.register(
    ...captured(
      cityRegistry,
      unitRegistry,
      cityGrowthRegistry,
      cityBuildRegistry,
      undefined,
      playerWorldRegistry,
      workedTileRegistry,
      undefined,
      undefined,
      clientRegistry
    ),
    ...created(
      tileImprovementRegistry,
      cityBuildRegistry,
      cityGrowthRegistry,
      cityRegistry,
      playerWorldRegistry,
      ruleRegistry,
      undefined,
      undefined,
      workedTileRegistry
    ),
    ...destroyed(
      tileImprovementRegistry,
      cityRegistry,
      undefined,
      unitRegistry,
      workedTileRegistry
    ),
    ...shrink(cityGrowthRegistry, playerWorldRegistry, workedTileRegistry),
    ...tileReassigned(
      playerWorldRegistry,
      cityGrowthRegistry,
      workedTileRegistry
    ),
    ...unitCreated(unitRegistry),
    ...unitDestroyed(unitRegistry),
    // civ1-unit's, which brings an incited city's units over.
    ...defectingUnits(cityRegistry, unitRegistry, cityGrowthRegistry)
  );

  it('should cause a city to lose a population point', async (): Promise<void> => {
    const city = await setUpCity({
        size: 2,
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player(),
      world = city.tile().map(),
      enemyWorld = new PlayerWorld(enemy, world, ruleRegistry),
      cityGrowth = cityGrowthRegistry.getByCity(city);

    playerWorldRegistry.register(enemyWorld);

    expect(cityGrowth.size()).to.equal(2);

    city.capture(enemy);

    expect(cityGrowth.size()).to.equal(1);
    expect(city.player()).to.equal(enemy);
  });

  it('should destroy all of the `City`s units', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player(),
      unit = new Warrior(city, city.player(), city.tile(), ruleRegistry);

    // `captured` looks up a `PlayerWorld` for the capturing player. It used to
    // find one only because another test file had left it in the singleton.
    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );

    unitRegistry.register(unit);

    city.capture(enemy);

    expect(unit.destroyed()).to.true;

    unitRegistry.unregister(unit);
  });

  it('should clear build progress', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player(),
      cityBuild = cityBuildRegistry.getByCity(city);

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );

    expect(cityBuild.progress().value()).to.equal(0);

    cityBuild.progress().add(10);

    expect(cityBuild.progress().value()).to.equal(10);

    city.capture(enemy);

    expect(cityBuild.progress().value()).to.equal(0);
  });

  // A city building Warrior at a price that is doubled for its owner, `computer`, on Auto, and something Auto would
  //  choose if it were still on when the build is cleared.
  const setUpBuild = async () => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
        size: 2,
      }),
      computer = city.player(),
      enemy = new Player(),
      availableBuildItemsRegistry = new AvailableCityBuildItemsRegistry(),
      buildRules = new RuleRegistry(),
      cityBuild = new CityBuild(city, availableBuildItemsRegistry, buildRules);

    class Temple extends CityImprovement {}

    // Its own build rules, so the cost modifier stays out of the other tests' way.
    cityBuildRegistry.unregister(cityBuildRegistry.getByCity(city));
    cityBuildRegistry.register(cityBuild);

    buildRules.register(
      // civ1-city's, which chooses again for a city on Auto.
      ...buildingCancelled(buildRules),
      new Build(new Effect((): IBuildCriterion => new Criterion(() => true))),
      ...buildCost(Warrior, 10),
      ...buildCost(Temple, 30),
      new BuildPriority(
        new Criterion((cityBuild, BuildItem): boolean => BuildItem === Temple),
        new Effect((): number => 1)
      ),
      new BuildCostModifier(
        new Criterion(
          (buildItem, buildCity: City | null): boolean =>
            buildCity?.player() === computer
        ),
        new Effect((buildItem, buildCity, cost: number): number => cost * 2)
      )
    );
    availableBuildItemsRegistry.register(Warrior, Temple);

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );

    cityBuild.build(Warrior);
    cityBuild.setAuto(true);
    cityBuild.progress().add(5);

    expect(cityBuild.cost().value()).to.equal(20);

    return { city, cityBuild, enemy };
  };

  it('should clear the item in progress for a computer player, so it chooses again at its own price, even when it was on Auto, as v474.05 (civ-clone/web-renderer#670, #500, #954)', async (): Promise<void> => {
    const { city, cityBuild, enemy } = await setUpBuild();

    clientRegistry.register(new AIClient(enemy));

    city.capture(enemy);

    expect(cityBuild.auto()).false;
    expect(cityBuild.building()).null;
    expect(cityBuild.cost().value()).to.equal(Infinity);
    // Its new owner is told why they are asked (civ-clone/web-renderer#716).
    expect(cityBuild.cleared()).eql({ reason: 'captured', item: Warrior });

    cityBuild.build(Warrior);

    expect(cityBuild.cost().value()).to.equal(10);
  });

  it('should clear it for a player with no client, as for a computer player', async (): Promise<void> => {
    const { city, cityBuild, enemy } = await setUpBuild();

    city.capture(enemy);

    expect(cityBuild.building()).null;
    expect(cityBuild.cleared()).eql({ reason: 'captured', item: Warrior });
  });

  it("should leave the human building the item, from no shields, at the human's own price, off Auto and with no queue, as v474.05 (civ-clone/web-renderer#954)", async (): Promise<void> => {
    const { city, cityBuild, enemy } = await setUpBuild(),
      cleared = cityBuild.cleared();

    clientRegistry.register(new Client(enemy));
    // The previous owner's queue.
    cityBuild.enqueue(Warrior);

    city.capture(enemy);

    expect(cityBuild.auto()).false;
    expect(cityBuild.queued()).to.eql([]);
    expect(cityBuild.building()!.item()).to.equal(Warrior);
    expect(cityBuild.progress().value()).to.equal(0);
    expect(cityBuild.cost().value()).to.equal(10);
    expect(cityBuild.cleared()).to.equal(cleared);

    cityBuild.add(new Production(10));

    expect(cityBuild.check()).to.be.instanceOf(Warrior);
  });

  it("should ask the human for a captured city's build when nothing was being built (civ-clone/web-renderer#716)", async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
        size: 2,
      }),
      enemy = new Player(),
      cityBuild = cityBuildRegistry.getByCity(city);

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );
    clientRegistry.register(new Client(enemy));

    city.capture(enemy);

    expect(cityBuild.building()).null;
    expect(cityBuild.cleared()).eql({ reason: 'captured', item: null });
  });

  it("should ask for a new city's first build as a new city's, and a captured one's as a captured city's (civ-clone/web-renderer#716)", async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
        size: 2,
      }),
      enemy = new Player(),
      cityBuild = cityBuildRegistry.getByCity(city);

    expect(cityBuild.cleared()).eql({ reason: 'created', item: null });

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );

    city.capture(enemy);

    expect(cityBuild.cleared()).eql({ reason: 'captured', item: null });
  });

  it('should take a captured city off Auto', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
        size: 2,
      }),
      enemy = new Player(),
      cityBuild = cityBuildRegistry.getByCity(city);

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );

    cityBuild.setAuto(true);

    city.capture(enemy);

    expect(cityBuild.auto()).false;
  });

  it('should not leave a destroyed `City` working any tiles', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player();

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );

    expect(workedTileRegistry.getByCity(city)).to.not.be.empty;

    // Capturing a size 1 `City` shrinks it to nothing, which destroys it and
    // releases its tiles: `reassign-workers` used to hand it its centre back.
    city.capture(enemy);

    expect(city.destroyed()).to.true;
    expect(workedTileRegistry.getByCity(city)).to.be.empty;
  });

  it("should disband the city's supported units, but not those that have gone over to the capturer", async (): Promise<void> => {
    const city = await setUpCity({
        size: 3,
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player(),
      defector = new Warrior(city, city.player(), city.tile(), ruleRegistry),
      loyal = new Warrior(city, city.player(), city.tile(), ruleRegistry);

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );
    unitRegistry.register(defector, loyal);

    // As an incited city's nearby units do, before the city changes hands (civ1-unit's `defecting-units`).
    defector.transfer(enemy, city);

    city.capture(enemy);

    expect(defector.destroyed()).to.false;
    expect(loyal.destroyed()).to.true;

    unitRegistry.unregister(defector, loyal);
  });

  // Two units the city supports, where the first to be disbanded takes the other with it, as a player's defeat does
  //  when the city was its last. Each should be destroyed once (civ-clone/web-renderer#600).
  const disbandOnce = async (size: number): Promise<void> => {
    const city = await setUpCity({
        size,
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player(),
      first = new Warrior(city, city.player(), city.tile(), ruleRegistry),
      second = new Warrior(city, city.player(), city.tile(), ruleRegistry),
      destroyed: Unit[] = [];

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );
    unitRegistry.register(first, second);

    ruleRegistry.register(
      new Destroyed(
        new Criterion(
          (unit: Unit): boolean => unit === first || unit === second
        ),
        new Effect((unit: Unit): void => {
          const other = unit === first ? second : first;

          destroyed.push(unit);

          if (!other.destroyed()) {
            other.destroy();
          }
        })
      )
    );

    city.capture(enemy);

    expect(city.destroyed()).to.equal(size === 1);
    expect(first.destroyed()).to.true;
    expect(second.destroyed()).to.true;
    expect(destroyed).length(2);

    unitRegistry.unregister(first, second);
  };

  it('should not disband a supported unit that another disbanding already took with it (civ-clone/web-renderer#600)', async (): Promise<void> =>
    disbandOnce(2));

  it('should not disband a supported unit twice when the captured city is destroyed either', async (): Promise<void> =>
    disbandOnce(1));

  const keptAtSizeOne = async (Cause: { prototype: object }): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      enemy = new Player(),
      garrison = new Warrior(city, city.player(), city.tile(), ruleRegistry),
      // Only the cause's class matters to the rules.
      incite = Object.create(Cause.prototype);

    playerWorldRegistry.register(
      new PlayerWorld(enemy, city.tile().map(), ruleRegistry)
    );
    unitRegistry.register(garrison);

    city.capture(enemy, incite);

    expect(city.destroyed()).to.false;
    expect(cityGrowthRegistry.getByCity(city).size()).to.equal(1);
    expect(city.player()).to.equal(enemy);
    expect(garrison.destroyed()).to.false;
    expect(garrison.player()).to.equal(enemy);
    // Where they are homed is civ1-unit's `city/captured/defecting-units` (in the city, from civ-clone/civ1-unit#47);
    //  either way, not destroyed.

    unitRegistry.unregister(garrison);
  };

  it('should keep an incited city of size 1, at size 1, and the units it brings over, as v474.05 (civ-clone/web-renderer#969)', async (): Promise<void> =>
    keptAtSizeOne(InciteRevolt));

  it('should keep a city of size 1 that goes over of its own accord, likewise (civ-clone/web-renderer#123)', async (): Promise<void> =>
    keptAtSizeOne(Revolt));

  const boxAfter = async (
    size: number,
    cause?: { prototype: object }
  ): Promise<number> => {
    const rules = new RuleRegistry(),
      growths = new CityGrowthRegistry(),
      difficulty = new GameDifficultyRegistry(),
      clients = new ClientRegistry(),
      worlds = new PlayerWorldRegistry(),
      worked = new WorkedTileRegistry(rules),
      units = new UnitRegistry(),
      builds = new CityBuildRegistry(),
      city = await setUpCity({
        size,
        ruleRegistry: rules,
        cityGrowthRegistry: growths,
        playerWorldRegistry: worlds,
        workedTileRegistry: worked,
      }),
      enemy = new Player();

    clients.register(new Client(city.player()), new AIClient(enemy));
    difficulty.set(Emperor);
    builds.register(
      new CityBuild(city, new AvailableCityBuildItemsRegistry(), rules)
    );
    worlds.register(new PlayerWorld(enemy, city.tile().map(), rules));
    rules.register(
      ...growthCost(difficulty, clients),
      ...shrink(growths, worlds, worked),
      ...captured(
        new CityRegistry(),
        units,
        growths,
        builds,
        undefined,
        worlds,
        worked,
        undefined,
        undefined,
        clients
      )
    );
    growths.getByCity(city).setCost();
    expect(growths.getByCity(city).cost().value()).to.equal((size + 1) * 10);

    city.capture(enemy, cause && Object.create(cause.prototype));

    return growths.getByCity(city).cost().value();
  };

  it('should have the food box of the new owner, whether it shrinks or not', async (): Promise<void> => {
    expect(await boxAfter(3)).to.equal(24);
    expect(await boxAfter(1, InciteRevolt)).to.equal(16);
  });

  it('should not give a destroyed `City` a tile when a new `City` is founded on its site', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        tileImprovementRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
        workedTileRegistry,
      }),
      world = city.tile().map();

    city.destroy();

    // The centre tile a destroyed `City` was left holding before the fix
    // above, as it would still be in an existing save.
    workedTileRegistry.register(new WorkedTile(city.tile(), city));

    const newCity = await setUpCity({
      ruleRegistry,
      tileImprovementRegistry,
      cityGrowthRegistry,
      playerWorldRegistry,
      workedTileRegistry,
      world,
      tile: city.tile(),
    });

    // Founding takes the centre back and processes `TileReassigned` for the
    // destroyed `City`, which used to give it the best tile that was left.
    expect(workedTileRegistry.getByCity(city)).to.be.empty;
    expect(workedTileRegistry.getByTile(city.tile())?.city()).to.equal(newCity);
  });
});

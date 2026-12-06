import {
  Anarchy,
  Communism,
  Democracy,
  Despotism,
  Monarchy,
  Republic,
} from '@civ-clone/civ1-government/Governments';
import {
  Corruption,
  PopulationSupportFood,
  Trade,
  UnitSupportFood,
  UnitSupportProduction,
} from '../Yields';
import {
  Caravan,
  Diplomat,
  Settlers,
  Warrior,
} from '@civ-clone/civ1-unit/Units';
import {
  generateGenerator,
  generateWorld,
} from '@civ-clone/core-world/tests/lib/buildWorld';
import AvailableGovernmentRegistry from '@civ-clone/core-government/AvailableGovernmentRegistry';
import CityBuildRegistry from '@civ-clone/core-city-build/CityBuildRegistry';
import CityGrowthRegistry from '@civ-clone/core-city-growth/CityGrowthRegistry';
import CityImprovementRegistry from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import CityRegistry from '@civ-clone/core-city/CityRegistry';
import Effect from '@civ-clone/core-rule/Effect';
import Government from '@civ-clone/core-government/Government';
import { Grassland } from '@civ-clone/civ1-world/Terrains';
import Palace from '@civ-clone/base-city-improvement-palace/Palace';
import PlayerGovernmentRegistry from '@civ-clone/core-government/PlayerGovernmentRegistry';
import PlayerWorldRegistry from '@civ-clone/core-player-world/PlayerWorldRegistry';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import TileImprovementRegistry from '@civ-clone/core-tile-improvement/TileImprovementRegistry';
import UnitRegistry from '@civ-clone/core-unit/UnitRegistry';
import Yield from '@civ-clone/core-yield/Yield';
import YieldRule from '@civ-clone/core-city/Rules/Yield';
import * as Units from '@civ-clone/civ1-unit/Units';
import {
  Air,
  Diplomatic,
  Fortifiable,
  Naval,
  Worker,
} from '@civ-clone/civ1-unit/Types';
import cityCost, { supported } from '../Rules/City/cost';
import Unit from '@civ-clone/core-unit/Unit';
import cityCreated from '../Rules/City/created';
import cityYield from '../Rules/City/yield';
import { expect } from 'chai';
import playerAdded from '@civ-clone/civ1-government/Rules/Player/added';
import { reduceYield } from '@civ-clone/core-yield/lib/reduceYields';
import setUpCity from './lib/setUpCity';
import unitCreated from '@civ-clone/civ1-unit/Rules/Unit/created';
import Priority from '@civ-clone/core-rule/Priority';
import traits from '@civ-clone/civ1-unit/Rules/Unit/traits';

describe('city:cost', (): void => {
  const ruleRegistry = new RuleRegistry(),
    availableGovernmentRegistry = new AvailableGovernmentRegistry(),
    playerGovernmentRegistry = new PlayerGovernmentRegistry(),
    unitRegistry = new UnitRegistry(),
    cityRegistry = new CityRegistry(),
    tileImprovementRegistry = new TileImprovementRegistry(),
    cityBuildRegistry = new CityBuildRegistry(),
    cityGrowthRegistry = new CityGrowthRegistry(),
    playerWorldRegistry = new PlayerWorldRegistry(),
    cityImprovementRegistry = new CityImprovementRegistry();

  ruleRegistry.register(
    // civ1-unit's unit traits, registered first as in a game: `cost` asks which units are `NonCombatant`.
    ...traits(),
    ...playerAdded(
      availableGovernmentRegistry,
      playerGovernmentRegistry,
      ruleRegistry
    ),
    new YieldRule(new Priority(0), new Effect(() => new Trade(8))),
    ...cityYield(cityImprovementRegistry, playerGovernmentRegistry),
    ...cityCost(cityGrowthRegistry, playerGovernmentRegistry, unitRegistry),
    ...cityCreated(
      tileImprovementRegistry,
      cityBuildRegistry,
      cityGrowthRegistry,
      cityRegistry,
      playerWorldRegistry,
      ruleRegistry
    ),
    ...unitCreated(unitRegistry)
  );

  it('should cost 2 Food to feed each population point', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
      }),
      cityGrowth = cityGrowthRegistry.getByCity(city),
      cityYields = city.yields(),
      [cityFood] = cityYields.filter(
        (cityYield: Yield): boolean =>
          cityYield instanceof PopulationSupportFood
      );

    expect(cityFood.value()).to.equal(-2);

    [4, 6, 8, 10, 12, 14, 16, 18, 20].forEach((value: number): void => {
      cityGrowth.grow();

      const [updatedCityFood] = city
        .yields()
        .filter(
          (cityYield: Yield): boolean =>
            cityYield instanceof PopulationSupportFood
        );

      expect(updatedCityFood.value()).to.equal(-value);
    });
  });

  it('should cost Food to support each Settlers', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
      }),
      playerGovernment = playerGovernmentRegistry.getByPlayer(city.player());

    new Settlers(city, city.player(), city.tile(), ruleRegistry);

    // -2 for food cost and -1/-2 for each unit cost
    (
      [
        [Anarchy, 1],
        [Communism, 2],
        [Democracy, 2],
        [Despotism, 1],
        [Monarchy, 2],
        [Republic, 2],
      ] as [typeof Government, number][]
    ).forEach(([TargetGovernment, expectedCost]): void => {
      playerGovernment.set(new TargetGovernment());

      const [unitFoodSupport] = city
        .yields()
        .filter((cityYield) => cityYield instanceof UnitSupportFood);

      expect(unitFoodSupport.value()).to.equal(-expectedCost);
    });
  });

  it('should cost nothing for units with no home, even standing in the city (civ-clone/web-renderer#969)', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
      }),
      playerGovernment = playerGovernmentRegistry.getByPlayer(city.player());

    // As Settlers that outlive their city with another player's city nearest are, and a bribed unit can be.
    new Settlers(null, city.player(), city.tile(), ruleRegistry);
    new Warrior(null, city.player(), city.tile(), ruleRegistry);
    new Warrior(null, city.player(), city.tile(), ruleRegistry);

    [Anarchy, Communism, Democracy, Despotism, Monarchy, Republic].forEach(
      (TargetGovernment: typeof Government): void => {
        playerGovernment.set(new TargetGovernment());

        expect(
          city
            .yields()
            .filter(
              (cityYield) =>
                cityYield instanceof UnitSupportFood ||
                cityYield instanceof UnitSupportProduction
            )
            .filter((cityYield) => cityYield.value() !== 0),
          TargetGovernment.name
        ).to.have.length(0);
      }
    );
  });

  it('should cost Production to support military units', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
      }),
      playerGovernment = playerGovernmentRegistry.getByPlayer(city.player());

    new Warrior(city, city.player(), city.tile(), ruleRegistry);
    new Warrior(city, city.player(), city.tile(), ruleRegistry);

    (
      [
        [Anarchy, 1],
        [Communism, 2],
        [Democracy, 2],
        [Despotism, 1],
        [Monarchy, 2],
        [Republic, 2],
      ] as [typeof Government, number][]
    ).forEach(([TargetGovernment, expectedCost]): void => {
      playerGovernment.set(new TargetGovernment());

      const unitSupportProduction = city
        .yields()
        .filter((cityYield) => cityYield instanceof UnitSupportProduction)
        .reduce((baseYield, cityYield) => {
          baseYield.add(cityYield.value());

          return baseYield;
        }, new Yield());

      expect(
        unitSupportProduction.value(),
        `expected to cost ${expectedCost} for 2 Warriors under ${TargetGovernment.name}`
      ).to.equal(-expectedCost);
    });
  });

  it('should not cost Production to support Caravans or Diplomats, or count them against free units', async (): Promise<void> => {
    const city = await setUpCity({
        ruleRegistry,
        cityGrowthRegistry,
        playerWorldRegistry,
      }),
      playerGovernment = playerGovernmentRegistry.getByPlayer(city.player());

    // Size 1, so under Anarchy and Despotism the Warrior is the city's one free unit.
    new Warrior(city, city.player(), city.tile(), ruleRegistry);
    new Caravan(city, city.player(), city.tile(), ruleRegistry);
    new Diplomat(city, city.player(), city.tile(), ruleRegistry);

    (
      [
        [Anarchy, 0],
        [Communism, 1],
        [Democracy, 1],
        [Despotism, 0],
        [Monarchy, 1],
        [Republic, 1],
      ] as [typeof Government, number][]
    ).forEach(([TargetGovernment, expectedCost]): void => {
      playerGovernment.set(new TargetGovernment());

      const unitSupportProduction = city
        .yields()
        .filter((cityYield) => cityYield instanceof UnitSupportProduction);

      expect(
        unitSupportProduction.reduce(
          (total, cityYield) => total + cityYield.value(),
          0
        ),
        `expected to cost ${expectedCost} under ${TargetGovernment.name}`
      ).to.equal(-expectedCost);
      expect(
        unitSupportProduction.every(
          (cityYield) =>
            (cityYield as UnitSupportProduction).unit() instanceof Warrior
        )
      ).to.true;
      expect(
        city
          .yields()
          .filter((cityYield) => cityYield instanceof UnitSupportFood)
      ).to.be.empty;
    });
  });

  (
    [
      // Each city has 8 trade, 21, 21 and 30 squares from the capital, or 32 with none: 8 × distance × 3 / (`civ_gov` ×
      //  20 + 80), rounded down and never more than the trade, as v474.05 (civ-clone/web-renderer#1617). Communism's
      //  distance is 10 everywhere.
      [Anarchy, 0, 6, 6, 8, true],
      [Communism, 1, 1, 1, 1, true],
      [Democracy, 0, 0, 0, 0, true],
      [Despotism, 0, 5, 5, 7, true],
      [Monarchy, 0, 4, 4, 6, true],
      [Republic, 0, 3, 3, 4, true],

      [Anarchy, 8, 8, 8, 8, false],
      [Communism, 1, 1, 1, 1, false],
      [Democracy, 0, 0, 0, 0, false],
      [Despotism, 7, 7, 7, 7, false],
      [Monarchy, 6, 6, 6, 6, false],
      [Republic, 4, 4, 4, 4, false],
    ] as [typeof Government, number, number, number, number, boolean][]
  ).forEach(
    ([
      GovernmentType,
      capitalCorruption,
      city1Corruption,
      city2Corruption,
      city3Corruption,
      hasCapital,
    ]) =>
      it(`should yield expected Corruption under ${GovernmentType.name}${
        hasCapital ? '' : ' without a capital city'
      }`, async (): Promise<void> => {
        const world = await generateWorld(
            generateGenerator(50, 50, Grassland),
            ruleRegistry
          ),
          capital = await setUpCity({
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(2, 2),
            world,
          }),
          otherCity1 = await setUpCity({
            player: capital.player(),
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(22, 4),
            world,
          }),
          otherCity2 = await setUpCity({
            player: capital.player(),
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(4, 22),
            world,
          }),
          otherCity3 = await setUpCity({
            player: capital.player(),
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(22, 22),
            world,
          }),
          playerGovernment = playerGovernmentRegistry.getByPlayer(
            capital.player()
          );

        if (hasCapital) {
          cityImprovementRegistry.register(new Palace(capital, ruleRegistry));
        }

        playerGovernment.set(new GovernmentType());

        const actualCapitalCorruption = reduceYield(
            capital.yields(),
            Corruption
          ),
          actualCity1Corruption = reduceYield(otherCity1.yields(), Corruption),
          actualCity2Corruption = reduceYield(otherCity2.yields(), Corruption),
          actualCity3Corruption = reduceYield(otherCity3.yields(), Corruption);

        expect(actualCapitalCorruption).equal(-capitalCorruption);
        expect(actualCity1Corruption).equal(-city1Corruption);
        expect(actualCity2Corruption).equal(-city2Corruption);
        expect(actualCity3Corruption).equal(-city3Corruption);
      })
  );

  // v474.05 measures no further than 32 squares (`palace_remote`, civ-clone/web-renderer#1617).
  it('should count a city more than 32 squares from the capital as 32 away', async (): Promise<void> => {
    const world = await generateWorld(
        generateGenerator(100, 100, Grassland),
        ruleRegistry
      ),
      capital = await setUpCity({
        playerWorldRegistry,
        ruleRegistry,
        tile: world.get(2, 2),
        world,
      }),
      farCity = await setUpCity({
        player: capital.player(),
        playerWorldRegistry,
        ruleRegistry,
        tile: world.get(2, 42),
        world,
      });

    cityImprovementRegistry.register(new Palace(capital, ruleRegistry));
    playerGovernmentRegistry.getByPlayer(capital.player()).set(new Monarchy());

    // 8 × 32 × 3 ÷ 120, where 40 squares would give 8.
    expect(reduceYield(farCity.yields(), Corruption)).equal(-6);
  });

  (
    [
      // A destroyed Palace in a captured city is no one's capital, even when it's the first Palace registered.
      [false, 7, 7, 7, 7],
      [true, 0, 5, 5, 7],
    ] as [boolean, number, number, number, number][]
  ).forEach(
    ([
      hasCapital,
      capitalCorruption,
      city1Corruption,
      city2Corruption,
      city3Corruption,
    ]) =>
      it(`should ignore a destroyed Palace ${
        hasCapital ? 'alongside a capital city' : 'without a capital city'
      }`, async (): Promise<void> => {
        const world = await generateWorld(
            generateGenerator(50, 50, Grassland),
            ruleRegistry
          ),
          capital = await setUpCity({
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(2, 2),
            world,
          }),
          otherCity1 = await setUpCity({
            player: capital.player(),
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(22, 4),
            world,
          }),
          otherCity2 = await setUpCity({
            player: capital.player(),
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(4, 22),
            world,
          }),
          otherCity3 = await setUpCity({
            player: capital.player(),
            playerWorldRegistry,
            ruleRegistry,
            tile: world.get(22, 22),
            world,
          }),
          capturedPalace = new Palace(otherCity3, ruleRegistry);

        capturedPalace.destroy();
        cityImprovementRegistry.register(capturedPalace);

        if (hasCapital) {
          cityImprovementRegistry.register(new Palace(capital, ruleRegistry));
        }

        playerGovernmentRegistry
          .getByPlayer(capital.player())
          .set(new Despotism());

        expect(reduceYield(capital.yields(), Corruption)).equal(
          -capitalCorruption
        );
        expect(reduceYield(otherCity1.yields(), Corruption)).equal(
          -city1Corruption
        );
        expect(reduceYield(otherCity2.yields(), Corruption)).equal(
          -city2Corruption
        );
        expect(reduceYield(otherCity3.yields(), Corruption)).equal(
          -city3Corruption
        );
      })
  );

  // Which units need support was `[Air, Fortifiable, Naval, Worker]` but not `Diplomatic`, before it was "not
  //  `NonCombatant`": the same answer for each of the 28 types, asked of a unit in these rules.
  it('should support the same unit types as the class lists did', (): void => {
    const UnitTypes = Object.values(Units) as unknown as (typeof Unit)[],
      old = (unit: Unit): boolean =>
        ([Air, Fortifiable, Naval, Worker] as (typeof Unit)[]).some(
          (UnitType) => unit instanceof UnitType
        ) && !(unit instanceof Diplomatic);

    expect(UnitTypes).length(28);

    const units = UnitTypes.map(
      (UnitType): Unit =>
        Object.assign(Object.create(UnitType.prototype), {
          _ruleRegistry: ruleRegistry,
        })
    );

    units.forEach((unit): void => {
      expect(supported(unit), unit.constructor.name).equal(old(unit));
    });

    expect(units.filter(supported)).length(26);
  });
});

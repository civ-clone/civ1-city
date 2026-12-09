import CityGrowthRegistry from '@civ-clone/core-city-growth/CityGrowthRegistry';
import CityRegistry from '@civ-clone/core-city/CityRegistry';
import {
  Carrier,
  Fighter,
  Settlers,
  Trireme,
  Warrior,
} from '@civ-clone/civ1-unit/Units';
import City from '@civ-clone/core-city/City';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import FillGenerator from '@civ-clone/core-world/tests/lib/FillGenerator';
import FoodExhausted from '@civ-clone/core-city-growth/Rules/FoodExhausted';
import { Game } from '@civ-clone/core-game/Game';
import { Grassland } from '@civ-clone/civ1-world/Terrains';
import Player from '@civ-clone/core-player/Player';
import PlayerWorld from '@civ-clone/core-player-world/PlayerWorld';
import Unit from '@civ-clone/core-unit/Unit';
import World from '@civ-clone/core-world/World';
import canStow from '@civ-clone/civ1-unit/Rules/Unit/canStow';
import captured from '../Rules/City/captured';
import destroyed from '../Rules/City/destroyed';
import cityLost from '../Rules/City/lost';
import { expect } from 'chai';
import foodExhausted from '../Rules/City/food-exhausted';
import shrink from '../Rules/City/shrink';
import tiles from '../Rules/City/tiles';
import { Attack } from '@civ-clone/civ1-unit/Actions';
import Defeated from '@civ-clone/core-unit/Rules/Defeated';
import { Tank } from '@civ-clone/civ1-unit/Units';
import defeated from '../Rules/Unit/defeated';
import unitDefeated from '@civ-clone/civ1-unit/Rules/Unit/defeated';
import unitDestroyed from '@civ-clone/civ1-unit/Rules/Unit/destroyed';
import unitStowed from '@civ-clone/civ1-unit/Rules/Unit/stowed';
import unitYield from '@civ-clone/civ1-unit/Rules/Unit/yield';
import { InciteRevolt } from '@civ-clone/civ1-unit/Actions';
import defectingUnits from '@civ-clone/civ1-unit/Rules/City/captured';
import playerCityLost from '@civ-clone/civ1-player/Rules/City/lost';
import Effect from '@civ-clone/core-rule/Effect';
import UnitDestroyed from '@civ-clone/core-unit/Rules/Destroyed';
import playerDefeated from '@civ-clone/civ1-player/Rules/Player/defeated';
import playerUnitDestroyed from '@civ-clone/civ1-player/Rules/Unit/destroyed';
import traits from '@civ-clone/civ1-unit/Rules/Unit/traits';

// Ids, not the objects: chai prints what it compares when an assertion fails, and a unit leads to the whole game.
const ids = (units: Unit[]): string[] => units.map((unit) => unit.id());

// What goes with a destroyed city (civ-clone/web-renderer#969), as v474.05 `vanish` (`ECONOMY.C`): the units it
//  supported, wherever they are, and the ships and aircraft on its square, wherever their home; not the land units on
//  its square from elsewhere, nor those aboard a ship there.
describe('The units in a destroyed city (civ-clone/web-renderer#969)', (): void => {
  // A size-1 city (or of `size`) with units on its square, its player's only one with `lastCity`, the units "from
  //  elsewhere" then homed nowhere. The rules are registered in the order a game loads their packages: civ1-city's,
  //  civ1-player's, civ1-unit's.
  const setUp = async ({
    lastCity = false,
    size = 1,
  }: { lastCity?: boolean; size?: number } = {}) => {
    const game = new Game();

    game.rules.register(
      // civ1-unit's unit traits, registered first as in a game: what a transport carries is its `Carries`.
      ...traits(),
      // What a transport can carry, and how much.
      ...canStow(),
      ...unitStowed(),
      // A city that is kept has its tiles worked again.
      ...tiles(),
      ...captured(
        game.cities,
        game.units,
        game.cityGrowth,
        game.cityBuilds,
        game.engine,
        game.playerWorlds,
        game.workedTiles,
        game.specialists,
        game.availableSpecialists,
        game.clients
      ),
      ...destroyed(
        game.tileImprovements,
        game.cities,
        game.engine,
        game.units,
        game.workedTiles,
        game.specialists,
        game.tradeRoutes,
        game.rules
      ),
      // The ships and aircraft on its square go once the city is lost.
      ...cityLost(game.engine, game.units),
      // A defender's defeat: civ1-unit's destroys it (it's High), then this package's shrinks its city.
      ...defeated(game.cities, game.cityGrowth),
      ...unitDefeated(
        game.cities,
        game.rules,
        game.tileImprovements,
        game.units,
        game.engine
      ),
      ...foodExhausted(game.engine),
      ...shrink(
        game.cityGrowth,
        game.playerWorlds,
        game.workedTiles,
        game.specialists,
        game.engine
      ),
      // A player losing its last city is defeated, and its units with it.
      ...playerCityLost(
        game.cities,
        game.rules,
        game.units,
        game.clients,
        game.players
      ),
      ...playerUnitDestroyed(
        game.cities,
        game.rules,
        game.units,
        game.clients,
        game.players
      ),
      ...playerDefeated(
        game.currentPlayers,
        game.players,
        game.rules,
        game.units,
        game.engine
      ),
      // The units an incited city takes with it.
      ...defectingUnits(game.cities, game.units, game.cityGrowth),
      ...unitDestroyed(
        game.units,
        game.unitImprovements,
        game.engine,
        game.transports,
        game.unitLosses
      ),
      // A transport's capacity.
      ...unitYield(game.unitImprovements, game.rules, game.transports)
    );

    const world = new World(new FillGenerator(10, 10, Grassland), game.rules),
      player = new Player(game.rules),
      enemy = new Player(game.rules);

    await world.build();

    [player, enemy].forEach((each: Player): void => {
      game.players.register(each);
      game.playerWorlds.register(new PlayerWorld(each, world, game.rules));
    });

    const found = (owner: Player, x: number, y: number): City => {
        const city = new City(owner, world.get(x, y), `${x},${y}`, game.rules);

        game.cities.register(city);
        game.cityBuilds.register(
          new CityBuild(city, game.availableCityBuildItems, game.rules)
        );
        game.cityGrowth.register(new CityGrowth(city, game.rules));

        return city;
      },
      city = found(player, 4, 4),
      elsewhere = lastCity ? null : found(player, 8, 8),
      // So that taking the city doesn't leave the other player with none, and defeat it, when the city goes.
      enemyCity = found(enemy, 1, 8),
      make = <T extends Unit>(
        UnitType: new (...args: any[]) => T,
        home: City | null,
        owner: Player = player
      ): T => {
        const unit = new UnitType(
          home,
          owner,
          city.tile(),
          game.rules,
          game.transports
        );

        game.units.register(unit);

        return unit;
      },
      // A ship and an aircraft from elsewhere and from nowhere, the city's own ship, land units from elsewhere and from
      //  nowhere, and a loaded transport: a Trireme with a Warrior and Settlers aboard, and a Carrier with a Fighter.
      ship = make(Trireme, elsewhere),
      homelessShip = make(Trireme, null),
      // None homed in a player's last city, whose loss would defeat the player first (civ-clone/web-renderer#1000).
      ownShip = make(Trireme, lastCity ? null : city),
      aircraft = make(Fighter, elsewhere),
      homelessAircraft = make(Fighter, null),
      land = make(Warrior, elsewhere),
      homelessLand = make(Warrior, null),
      transport = make(Trireme, elsewhere),
      // No Settlers for a player losing its last city, which would keep it in the game (`civ1-player`'s `isDefeated`).
      cargo = [
        make(Warrior, elsewhere),
        make(lastCity ? Warrior : Settlers, null),
      ],
      carrier = make(Carrier, elsewhere),
      carried = make(Fighter, elsewhere),
      ownLand = make(Warrior, lastCity ? null : city),
      lost: [Unit, Player | null][] = [];

    for (let grown = 1; grown < size; grown++) {
      game.cityGrowth.getByCity(city).grow();
    }

    cargo.forEach((unit: Unit): void => {
      expect(transport.stow(unit)).true;
      expect(unit.busy()?.constructor.name).equal('Sleeping');
    });
    expect(carrier.stow(carried)).true;

    game.engine.on('unit:destroyed', (unit: Unit, by: Player | null) =>
      lost.push([unit, by])
    );

    return {
      game,
      city,
      enemy,
      player,
      lost,
      gone: [
        ship,
        homelessShip,
        ownShip,
        aircraft,
        homelessAircraft,
        transport,
        carrier,
        carried,
        ownLand,
      ],
      stay: [land, homelessLand, ...cargo],
      cargo,
    };
  };

  const expectVanished = (
    { city, game, lost, gone, stay, cargo }: Awaited<ReturnType<typeof setUp>>,
    by: Player | null = null,
    losses: number = 0
  ): void => {
    expect(city.destroyed()).true;
    expect(ids(gone.filter((unit) => !unit.destroyed()))).eql([]);
    expect(ids(stay.filter((unit) => unit.destroyed()))).eql([]);
    // Each once, lost to no one, so none is counted as a loss.
    expect(ids(lost.map(([unit]) => unit)).sort()).eql(ids(gone).sort());
    expect(lost.filter(([, player]) => player !== by)).length(0);
    expect(
      game.unitLosses.entries().reduce((total, loss) => total + loss.count(), 0)
    ).equal(losses);
    // The cargo is ashore, on the city's square, aboard nothing, still asleep as it was aboard (as v474.05's `drop_u_stack`
    //  leaves the units in the stack as they were).
    cargo.forEach((unit: Unit): void => {
      expect(unit.tile() === city.tile()).true;
      expect(unit.busy()?.constructor.name).equal('Sleeping');
      expect(game.transports.hasUnit(unit)).false;
    });
  };

  it('should take the ships and aircraft on its square with it, and leave the units on land', async (): Promise<void> => {
    const setting = await setUp();

    setting.city.destroy();

    expectVanished(setting);
  });

  it('should do so for a city that starves', async (): Promise<void> => {
    const setting = await setUp();

    setting.game.rules.process(
      FoodExhausted,
      setting.game.cityGrowth.getByCity(setting.city)
    );

    expectVanished(setting);
  });

  it('should do so for a city of size 1 that is taken, sparing the land unit that took it', async (): Promise<void> => {
    const setting = await setUp(),
      { city, enemy, game } = setting,
      captor = new Warrior(null, enemy, city.tile(), game.rules);

    game.units.register(captor);

    city.capture(enemy);

    expectVanished(setting);
    expect(captor.destroyed()).false;
  });

  it('should do so for a city of size 1 whose defender is defeated, leaving the defender to the attacker', async (): Promise<void> => {
    const setting = await setUp(),
      { city, enemy, game, gone, lost, player } = setting,
      [defender] = gone.filter(
        (unit: Unit): boolean => unit instanceof Fighter
      ),
      from = game.cities.getByTile(city.tile())!.tile().getNeighbour('e'),
      tank = new Tank(null, enemy, from, game.rules);

    game.units.register(tank);

    game.rules.process(
      Defeated,
      defender,
      tank,
      new Attack(from, city.tile(), tank, game.rules)
    );

    expect(city.destroyed()).true;
    // The defender once, lost to the attacker, and counted as a loss, as v474.05's `battle` drops it before `vanish`.
    expect(
      lost.filter(([unit]) => unit === defender).map(([, by]) => by === enemy)
    ).eql([true]);
    expect(
      game.unitLosses
        .getByPlayer(player)
        .map((loss) => [loss.unit().name, loss.count()])
    ).eql([['Fighter', 1]]);

    // The rest as for any other way the city goes.
    setting.lost.splice(
      setting.lost.findIndex(([unit]) => unit === defender),
      1
    );
    expectVanished(
      { ...setting, gone: gone.filter((unit) => unit !== defender) },
      null,
      1
    );
  });

  it('should leave every unit with the player that incites a city of size 1 to revolt, which keeps it, as v474.05', async (): Promise<void> => {
    const { city, enemy, game, gone, lost, stay } = await setUp(),
      diplomat = new Warrior(null, enemy, city.tile(), game.rules);

    city.capture(
      enemy,
      new InciteRevolt(city.tile(), city.tile(), diplomat, city, 0, game.rules)
    );

    expect(city.destroyed()).false;
    expect(city.player() === enemy).true;
    expect(game.cityGrowth.getByCity(city).size()).equal(1);
    expect(lost).length(0);
    [...gone, ...stay].forEach((unit: Unit): void => {
      expect(unit.destroyed(), unit.constructor.name).false;
      expect(unit.player() === enemy, unit.constructor.name).true;
    });
  });

  it('should take a citizen from a larger city incited to revolt, as v474.05', async (): Promise<void> => {
    const { city, enemy, game, lost } = await setUp({ size: 2 }),
      diplomat = new Warrior(null, enemy, city.tile(), game.rules);

    city.capture(
      enemy,
      new InciteRevolt(city.tile(), city.tile(), diplomat, city, 0, game.rules)
    );

    expect(city.destroyed()).false;
    expect(game.cityGrowth.getByCity(city).size()).equal(1);
    expect(lost).length(0);
  });

  it("should destroy and announce each unit once when it was its player's last city", async (): Promise<void> => {
    const { city, game, gone, lost, player, stay } = await setUp({
        lastCity: true,
      }),
      // Every unit `Destroyed` processing, not only those that announce: none is run twice (civ-clone/web-renderer#627).
      processed: Unit[] = [];

    game.rules.register(
      new UnitDestroyed(
        new Effect((unit: Unit): void => {
          processed.push(unit);
        })
      )
    );

    game.rules.process(FoodExhausted, game.cityGrowth.getByCity(city));

    expect(city.destroyed()).true;
    // The player is defeated, and every unit of its goes with it.
    expect(game.players.includes(player)).false;
    expect(
      [...gone, ...stay].filter((unit: Unit): boolean => !unit.destroyed())
    ).length(0);
    // Each once: none is destroyed here before the defeat, which would destroy it again from inside its own
    //  destruction.
    const announced = lost.map(([unit]) => unit);

    gone.concat(stay).forEach((unit: Unit): void => {
      expect(
        announced.filter((other) => other === unit),
        unit.constructor.name
      ).length(1);
      expect(
        processed.filter((other) => other === unit),
        unit.constructor.name
      ).length(1);
    });
  });

  it('should leave a city that only shrinks as it was', async (): Promise<void> => {
    const setting = await setUp(),
      { city, game, lost } = setting;

    game.cityGrowth.getByCity(city).grow();

    game.rules.process(FoodExhausted, game.cityGrowth.getByCity(city));

    expect(city.destroyed()).false;
    expect(lost).length(0);
  });

  // The attacker's win destroys a beaten defender, and counts it, before its city of size 1 goes, wherever the defender
  //  is homed, as v474.05's `battle` drops it before `vanish` (civ-clone/web-renderer#1000).
  describe('A beaten defender in a city of size 1 (civ-clone/web-renderer#1000)', (): void => {
    const attack = (
      { city, enemy, game }: Awaited<ReturnType<typeof setUp>>,
      defender: Unit
    ): Unit[] => {
      const from = city.tile().getNeighbour('e'),
        tank = new Tank(null, enemy, from, game.rules),
        defeats: Unit[] = [];

      game.units.register(tank);
      game.engine.on('unit:defeated', (unit: Unit) => defeats.push(unit));

      game.rules.process(
        Defeated,
        defender,
        tank,
        new Attack(from, city.tile(), tank, game.rules)
      );

      return defeats;
    };

    it('should leave announcing the defeat to civ1-unit', (): void => {
      expect(
        defeated(new CityRegistry(), new CityGrowthRegistry()).map((rule) =>
          rule.id()
        )
      ).eql(['civ1-city:unit/defeated/shrink-defended-city']);
    });

    (
      [
        ['homed in the city', (setting) => setting.gone.at(-1)!],
        ['homed elsewhere', (setting) => setting.stay[0]],
        ['homed nowhere', (setting) => setting.stay[1]],
      ] as [string, (setting: Awaited<ReturnType<typeof setUp>>) => Unit][]
    ).forEach(([home, pick]): void => {
      it(`should be destroyed once, by the attacker, and counted, when ${home}`, async (): Promise<void> => {
        const setting = await setUp(),
          { city, enemy, game, lost, player } = setting,
          defender = pick(setting),
          defeats = attack(setting, defender);

        expect(defender.constructor.name).equal('Warrior');
        expect(city.destroyed()).true;
        expect(defender.destroyed()).true;
        expect(
          lost
            .filter(([unit]) => unit === defender)
            .map(([, by]) => by === enemy)
        ).eql([true]);
        expect(
          game.unitLosses
            .getByPlayer(player)
            .map((loss) => [loss.unit().name, loss.count()])
        ).eql([['Warrior', 1]]);
        // Announced once, by `civ1-unit`.
        expect(defeats.filter((unit) => unit === defender)).length(1);
      });
    });

    it("should be destroyed once, by the attacker, and counted, in its player's last city", async (): Promise<void> => {
      const setting = await setUp({ lastCity: true }),
        { city, enemy, game, lost, player } = setting,
        [defender] = setting.stay,
        defeats = attack(setting, defender);

      expect(city.destroyed()).true;
      expect(game.players.includes(player)).false;
      expect(
        lost.filter(([unit]) => unit === defender).map(([, by]) => by === enemy)
      ).eql([true]);
      // The defender alone counted, once: the defeat destroys the rest by no one, as the city is destroyed by no one.
      expect(
        game.unitLosses
          .getByPlayer(player)
          .map((loss) => [loss.unit().name, loss.count()])
      ).eql([['Warrior', 1]]);
      expect(defeats.filter((unit) => unit === defender)).length(1);
    });
  });
});

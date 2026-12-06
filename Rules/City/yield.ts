import {
  Anarchy,
  Communism,
  Democracy,
  Despotism,
  Monarchy,
  Republic,
} from '@civ-clone/civ1-government/Governments';
import {
  CityImprovementRegistry,
  instance as cityImprovementRegistryInstance,
} from '@civ-clone/core-city-improvement/CityImprovementRegistry';
import { Corruption, Gold, Luxuries, Research, Trade } from '../../Yields';
import {
  Entertainer,
  Scientist,
  TaxCollector,
} from '@civ-clone/library-city/Specialists';
import {
  PlayerGovernmentRegistry,
  instance as playerGovernmentRegistryInstance,
} from '@civ-clone/core-government/PlayerGovernmentRegistry';
import City from '@civ-clone/core-city/City';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Government from '@civ-clone/core-government/Government';
import Description from '@civ-clone/core-rule/Description';
import { High } from '@civ-clone/core-rule/Priorities';
import { Courthouse, Palace } from '@civ-clone/library-city/CityImprovements';
import Priority from '@civ-clone/core-rule/Priority';
import Yield from '@civ-clone/core-yield/Yield';
import {
  SpecialistRegistry,
  instance as specialistRegistryInstance,
} from '@civ-clone/core-city/SpecialistRegistry';
import {
  TradeRouteRegistry,
  instance as tradeRouteRegistryInstance,
} from '@civ-clone/core-city/TradeRouteRegistry';
import {
  baseTrade,
  computingBaseTrade,
} from '@civ-clone/civ1-unit/lib/baseTrade';
import Specialist from '@civ-clone/core-city/Specialist';
import YieldRule from '@civ-clone/core-city/Rules/Yield';
import tradeRouteYields from '@civ-clone/base-city-trade-route/lib/tradeRouteYields';
import civ1Distance from '@civ-clone/civ1-world/lib/civ1Distance';
import { reduceYield } from '@civ-clone/core-yield/lib/reduceYields';

export const getRules: (
  cityImprovementRegistry?: CityImprovementRegistry,
  playerGovernmentRegistry?: PlayerGovernmentRegistry,
  specialistRegistry?: SpecialistRegistry,
  tradeRouteRegistry?: TradeRouteRegistry
) => YieldRule[] = (
  cityImprovementRegistry: CityImprovementRegistry = cityImprovementRegistryInstance,
  playerGovernmentRegistry: PlayerGovernmentRegistry = playerGovernmentRegistryInstance,
  specialistRegistry: SpecialistRegistry = specialistRegistryInstance,
  tradeRouteRegistry: TradeRouteRegistry = tradeRouteRegistryInstance
): YieldRule[] => [
  new YieldRule(
    'civ1-city:city/yield/corruption',
    new High(),
    new Effect((city: City, yields: Yield[]) => {
      // v474.05's corruption (`CITYMGT.C` ~841-860, civ-clone/web-renderer#1617): trade × distance × 3 /
      //  (`civ_gov` × 20 + 80), rounded down, Democracy none, Communism's distance 10. The book's (Rome on 640K a Day,
      //  p223-224) divides by 10 × a modifier, which is the same only under Anarchy.
      const playerGovernment = playerGovernmentRegistry.getByPlayer(
          city.player()
        ),
        [capital] = cityImprovementRegistry
          .filter(
            (cityImprovement) =>
              cityImprovement instanceof Palace &&
              // A Palace is destroyed when its city is captured, but stays registered: it's no one's capital.
              !cityImprovement.destroyed() &&
              city.player() === cityImprovement.city().player()
          )
          .map((cityImprovement) => cityImprovement.city()),
        currentTrade = reduceYield(yields, Trade),
        distanceFromCapital = playerGovernment.is(Communism)
          ? 10
          : playerGovernment.is(Democracy)
          ? 0
          : capital
          ? // v474.05 measures no further than 32 (`palace_remote`, `CITYMGT.C` ~167 and ~183).
            Math.min(civ1Distance(capital.tile(), city.tile()), 32)
          : 32,
        // These values could be provided by `Rule`s to allow other government types to be created: `civ_gov` × 20 + 80.
        [divisor] = (
          [
            [Anarchy, 80],
            [Communism, 140],
            [Democracy, 0],
            [Despotism, 100],
            [Monarchy, 120],
            [Republic, 160],
          ] as [typeof Government, number][]
        )
          .filter(([GovernmentType]) => playerGovernment.is(GovernmentType))
          .map(([, value]) => value),
        // Never more than the city's trade: v474.05's Anarchy at 27 or more squares takes more than there is, leaving
        //  the city with negative trade, which nothing here can hold.
        corruption = divisor
          ? Math.min(
              Math.floor((currentTrade * distanceFromCapital * 3) / divisor),
              currentTrade
            )
          : 0;

      return new Corruption(
        // The trade a partner's route reads (`computingBaseTrade`, v474.05's `townbuf.trade`) is worked out with the
        //  corruption halved in the capital too, unless a Courthouse halves it already (`CITYMGT.C` ~842). Only a
        //  Communist capital has any.
        computingBaseTrade() &&
        city === capital &&
        !cityImprovementRegistry
          .getByCity(city)
          .some(
            (improvement) =>
              improvement instanceof Courthouse && !improvement.destroyed()
          )
          ? Math.floor(corruption / 2)
          : corruption,
        distanceFromCapital.toFixed(2)
      );
    }),
    // What the Palace does, for the Civilopedia (civ-clone/web-renderer#1196): a city's corruption is measured by its
    //  distance from it.
    new Description({ type: 'capital', subject: Palace, yield: Corruption })
  ),

  // What each worked square gives the city (`City#tileYields`): the tile's own yields, as no Civ1 rule changes them for
  //  a city.
  new YieldRule(
    'civ1-city:city/yield/worked-tiles',
    new Priority(0), // X High
    new Effect((city: City) => {
      const rules = city.tileYieldRules();

      return city
        .tilesWorked()
        .entries()
        .flatMap((tile) =>
          city.tileYields(tile, rules).flatMap(
            (tileYield: Yield) =>
              new (tileYield.constructor as typeof Yield)(
                tileYield.value(),
                tile.id() +
                  ': ' +
                  tileYield
                    .values()
                    .map(([, provider]) => provider)
                    .join('-')
              )
          )
        );
    })
  ),

  // Each trade route adds (the partner's base trade + the city's trade so far + 4) / 8, or / 16 when the partner has
  //  the same owner, in route order, so each builds on the last (v474.05 `CityWorker.cs` L1268-L1300,
  //  civ-clone/web-renderer#57). After the worked tiles and before corruption, which is then worked out on the total.
  //  Left out while a partner's `baseTrade` is being worked out, so two cities routed to each other don't recurse.
  new YieldRule(
    'civ1-city:city/yield/trade-routes',
    new Priority(500),
    new Criterion((): boolean => !computingBaseTrade()),
    new Criterion(
      (city: City): boolean => tradeRouteRegistry.getByCity(city).length > 0
    ),
    new Effect((city: City, yields: Yield[]): Yield[] =>
      tradeRouteYields(
        city,
        yields,
        Trade,
        (partner: City, total: number): number =>
          Math.floor(
            (baseTrade(partner) + total + 4) /
              (partner.player() === city.player() ? 16 : 8)
          ),
        tradeRouteRegistry
      )
    )
  ),

  // Each specialist gives 2 of its yield, before improvements: p46 (Table 4-1), Wilson, J.L & Emrich A. (1992). Sid
  // Meier's Civilization, or Rome on 640K a Day. Rocklin, CA: Prima Publishing. The Marketplace, Bank, Library and
  // University modifiers then take them to 3 and 4, as the table has it.
  ...(
    [
      [Entertainer, Luxuries],
      [TaxCollector, Gold],
      [Scientist, Research],
    ] as [typeof Specialist, typeof Yield][]
  ).map(
    ([SpecialistType, YieldType]) =>
      new YieldRule(
        `civ1-city:city/yield/specialist/${SpecialistType.name}`,
        new Criterion((city: City): boolean =>
          specialistRegistry
            .getByCity(city)
            .some((specialist) => specialist instanceof SpecialistType)
        ),
        new Effect(
          (city: City): Yield =>
            new YieldType(
              specialistRegistry
                .getByCity(city)
                .filter((specialist) => specialist instanceof SpecialistType)
                .length * 2,
              SpecialistType.name
            )
        )
      )
  ),
];

export default getRules;

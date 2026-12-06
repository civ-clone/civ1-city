"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = void 0;
const Governments_1 = require("@civ-clone/civ1-government/Governments");
const CityImprovementRegistry_1 = require("@civ-clone/core-city-improvement/CityImprovementRegistry");
const Yields_1 = require("../../Yields");
const Specialists_1 = require("@civ-clone/library-city/Specialists");
const PlayerGovernmentRegistry_1 = require("@civ-clone/core-government/PlayerGovernmentRegistry");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Description_1 = require("@civ-clone/core-rule/Description");
const Priorities_1 = require("@civ-clone/core-rule/Priorities");
const CityImprovements_1 = require("@civ-clone/library-city/CityImprovements");
const Priority_1 = require("@civ-clone/core-rule/Priority");
const SpecialistRegistry_1 = require("@civ-clone/core-city/SpecialistRegistry");
const TradeRouteRegistry_1 = require("@civ-clone/core-city/TradeRouteRegistry");
const baseTrade_1 = require("@civ-clone/civ1-unit/lib/baseTrade");
const Yield_1 = require("@civ-clone/core-city/Rules/Yield");
const tradeRouteYields_1 = require("@civ-clone/base-city-trade-route/lib/tradeRouteYields");
const civ1Distance_1 = require("@civ-clone/civ1-world/lib/civ1Distance");
const reduceYields_1 = require("@civ-clone/core-yield/lib/reduceYields");
const getRules = (cityImprovementRegistry = CityImprovementRegistry_1.instance, playerGovernmentRegistry = PlayerGovernmentRegistry_1.instance, specialistRegistry = SpecialistRegistry_1.instance, tradeRouteRegistry = TradeRouteRegistry_1.instance) => [
    new Yield_1.default('civ1-city:city/yield/corruption', new Priorities_1.High(), new Effect_1.default((city, yields) => {
        // v474.05's corruption (`CITYMGT.C` ~841-860, civ-clone/web-renderer#1617): trade × distance × 3 /
        //  (`civ_gov` × 20 + 80), rounded down, Democracy none, Communism's distance 10. The book's (Rome on 640K a Day,
        //  p223-224) divides by 10 × a modifier, which is the same only under Anarchy.
        const playerGovernment = playerGovernmentRegistry.getByPlayer(city.player()), [capital] = cityImprovementRegistry
            .filter((cityImprovement) => cityImprovement instanceof CityImprovements_1.Palace &&
            // A Palace is destroyed when its city is captured, but stays registered: it's no one's capital.
            !cityImprovement.destroyed() &&
            city.player() === cityImprovement.city().player())
            .map((cityImprovement) => cityImprovement.city()), currentTrade = (0, reduceYields_1.reduceYield)(yields, Yields_1.Trade), distanceFromCapital = playerGovernment.is(Governments_1.Communism)
            ? 10
            : playerGovernment.is(Governments_1.Democracy)
                ? 0
                : capital
                    ? // v474.05 measures no further than 32 (`palace_remote`, `CITYMGT.C` ~167 and ~183).
                        Math.min((0, civ1Distance_1.default)(capital.tile(), city.tile()), 32)
                    : 32, 
        // These values could be provided by `Rule`s to allow other government types to be created: `civ_gov` × 20 + 80.
        [divisor] = [
            [Governments_1.Anarchy, 80],
            [Governments_1.Communism, 140],
            [Governments_1.Democracy, 0],
            [Governments_1.Despotism, 100],
            [Governments_1.Monarchy, 120],
            [Governments_1.Republic, 160],
        ]
            .filter(([GovernmentType]) => playerGovernment.is(GovernmentType))
            .map(([, value]) => value), 
        // Never more than the city's trade: v474.05's Anarchy at 27 or more squares takes more than there is, leaving
        //  the city with negative trade, which nothing here can hold.
        corruption = divisor
            ? Math.min(Math.floor((currentTrade * distanceFromCapital * 3) / divisor), currentTrade)
            : 0;
        return new Yields_1.Corruption(
        // The trade a partner's route reads (`computingBaseTrade`, v474.05's `townbuf.trade`) is worked out with the
        //  corruption halved in the capital too, unless a Courthouse halves it already (`CITYMGT.C` ~842). Only a
        //  Communist capital has any.
        (0, baseTrade_1.computingBaseTrade)() &&
            city === capital &&
            !cityImprovementRegistry
                .getByCity(city)
                .some((improvement) => improvement instanceof CityImprovements_1.Courthouse && !improvement.destroyed())
            ? Math.floor(corruption / 2)
            : corruption, distanceFromCapital.toFixed(2));
    }), 
    // What the Palace does, for the Civilopedia (civ-clone/web-renderer#1196): a city's corruption is measured by its
    //  distance from it.
    new Description_1.default({ type: 'capital', subject: CityImprovements_1.Palace, yield: Yields_1.Corruption })),
    // What each worked square gives the city (`City#tileYields`): the tile's own yields, as no Civ1 rule changes them for
    //  a city.
    new Yield_1.default('civ1-city:city/yield/worked-tiles', new Priority_1.default(0), // X High
    new Effect_1.default((city) => {
        const rules = city.tileYieldRules();
        return city
            .tilesWorked()
            .entries()
            .flatMap((tile) => city.tileYields(tile, rules).flatMap((tileYield) => new tileYield.constructor(tileYield.value(), tile.id() +
            ': ' +
            tileYield
                .values()
                .map(([, provider]) => provider)
                .join('-'))));
    })),
    // Each trade route adds (the partner's base trade + the city's trade so far + 4) / 8, or / 16 when the partner has
    //  the same owner, in route order, so each builds on the last (v474.05 `CityWorker.cs` L1268-L1300,
    //  civ-clone/web-renderer#57). After the worked tiles and before corruption, which is then worked out on the total.
    //  Left out while a partner's `baseTrade` is being worked out, so two cities routed to each other don't recurse.
    new Yield_1.default('civ1-city:city/yield/trade-routes', new Priority_1.default(500), new Criterion_1.default(() => !(0, baseTrade_1.computingBaseTrade)()), new Criterion_1.default((city) => tradeRouteRegistry.getByCity(city).length > 0), new Effect_1.default((city, yields) => (0, tradeRouteYields_1.default)(city, yields, Yields_1.Trade, (partner, total) => Math.floor(((0, baseTrade_1.baseTrade)(partner) + total + 4) /
        (partner.player() === city.player() ? 16 : 8)), tradeRouteRegistry))),
    // Each specialist gives 2 of its yield, before improvements: p46 (Table 4-1), Wilson, J.L & Emrich A. (1992). Sid
    // Meier's Civilization, or Rome on 640K a Day. Rocklin, CA: Prima Publishing. The Marketplace, Bank, Library and
    // University modifiers then take them to 3 and 4, as the table has it.
    ...[
        [Specialists_1.Entertainer, Yields_1.Luxuries],
        [Specialists_1.TaxCollector, Yields_1.Gold],
        [Specialists_1.Scientist, Yields_1.Research],
    ].map(([SpecialistType, YieldType]) => new Yield_1.default(`civ1-city:city/yield/specialist/${SpecialistType.name}`, new Criterion_1.default((city) => specialistRegistry
        .getByCity(city)
        .some((specialist) => specialist instanceof SpecialistType)), new Effect_1.default((city) => new YieldType(specialistRegistry
        .getByCity(city)
        .filter((specialist) => specialist instanceof SpecialistType)
        .length * 2, SpecialistType.name)))),
];
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=yield.js.map
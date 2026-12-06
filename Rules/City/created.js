"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = void 0;
const AvailableCityBuildItemsRegistry_1 = require("@civ-clone/core-city-build/AvailableCityBuildItemsRegistry");
const CityBuildRegistry_1 = require("@civ-clone/core-city-build/CityBuildRegistry");
const CityGrowthRegistry_1 = require("@civ-clone/core-city-growth/CityGrowthRegistry");
const CityRegistry_1 = require("@civ-clone/core-city/CityRegistry");
const Engine_1 = require("@civ-clone/core-engine/Engine");
const TileImprovements_1 = require("@civ-clone/civ1-world/TileImprovements");
const PlayerWorldRegistry_1 = require("@civ-clone/core-player-world/PlayerWorldRegistry");
const RuleRegistry_1 = require("@civ-clone/core-rule/RuleRegistry");
const TileImprovementRegistry_1 = require("@civ-clone/core-tile-improvement/TileImprovementRegistry");
const WorkedTileRegistry_1 = require("@civ-clone/core-city/WorkedTileRegistry");
const Available_1 = require("@civ-clone/core-tile-improvement/Rules/Available");
const CityBuild_1 = require("@civ-clone/core-city-build/CityBuild");
const CityGrowth_1 = require("@civ-clone/core-city-growth/CityGrowth");
const Created_1 = require("@civ-clone/core-city/Rules/Created");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Removed_1 = require("@civ-clone/core-tile-improvement/Rules/Removed");
const TileReassigned_1 = require("@civ-clone/core-city/Rules/TileReassigned");
const WorkedTile_1 = require("@civ-clone/core-city/WorkedTile");
const assignWorkers_1 = require("../../lib/assignWorkers");
const AvailableSpecialistRegistry_1 = require("@civ-clone/core-city/AvailableSpecialistRegistry");
const SpecialistRegistry_1 = require("@civ-clone/core-city/SpecialistRegistry");
const getRules = (tileImprovementRegistry = TileImprovementRegistry_1.instance, cityBuildRegistry = CityBuildRegistry_1.instance, cityGrowthRegistry = CityGrowthRegistry_1.instance, cityRegistry = CityRegistry_1.instance, playerWorldRegistry = PlayerWorldRegistry_1.instance, ruleRegistry = RuleRegistry_1.instance, availableBuildItemsRegistry = AvailableCityBuildItemsRegistry_1.instance, engine = Engine_1.instance, workedTileRegistry = WorkedTileRegistry_1.instance, specialistRegistry = SpecialistRegistry_1.instance, availableSpecialistRegistry = AvailableSpecialistRegistry_1.instance) => [
    // A Fortress or a Mine on the square goes when a city is founded there (v474.05 `CITY.C`, `unflag(36)`: 32 is the
    //  Fortress, 4 the Mine; civ-clone/web-renderer#388, #1350), taken away through the `Removed` rules so the square is
    //  redrawn.
    new Created_1.default('civ1-city:city/created/remove-fortress-and-mine', new Effect_1.default((city) => tileImprovementRegistry
        .getByTile(city.tile())
        .filter((tileImprovement) => tileImprovement instanceof TileImprovements_1.Fortress ||
        tileImprovement instanceof TileImprovements_1.Mine)
        .forEach((tileImprovement) => {
        ruleRegistry.process(Removed_1.default, city.tile(), tileImprovement);
    }))),
    ...[
        // A new city's square is irrigated only where its terrain can be irrigated, as the rule set's `Available` rules
        //  have it (civ1-world's: Desert, Grassland, Hills, Plains and River), without the water nearby a worker would
        //  need (v474.05 `CITY.C`, `work_rules[terrain][0] < -1`, civ-clone/web-renderer#1029)...
        [
            TileImprovements_1.Irrigation,
            new Criterion_1.default((city) => ruleRegistry
                .get(Available_1.default)
                .some((rule) => rule.validate(city.tile(), TileImprovements_1.Irrigation, city.player()))),
        ],
        // ...and it has a Road whatever its terrain.
        [TileImprovements_1.Road],
    ].map(([TileImprovementType, ...criteria]) => new Created_1.default(`civ1-city:city/created/add-improvement/${TileImprovementType.name}`, new Criterion_1.default((city) => tileImprovementRegistry
        .getByTile(city.tile())
        .every((tileImprovement) => !(tileImprovement instanceof TileImprovementType))), ...criteria, new Effect_1.default((city) => tileImprovementRegistry.register(new TileImprovementType(city.tile()))))),
    new Created_1.default('civ1-city:city/created/register-city-build', new Effect_1.default((city) => {
        const cityBuild = new CityBuild_1.default(city, availableBuildItemsRegistry, ruleRegistry);
        // Its first build is asked for as a new city's (civ-clone/web-renderer#716).
        cityBuild.setCleared('created');
        cityBuildRegistry.register(cityBuild);
    })),
    new Created_1.default('civ1-city:city/created/register-city-growth', new Effect_1.default((city) => cityGrowthRegistry.register(new CityGrowth_1.default(city, ruleRegistry)))),
    new Created_1.default('civ1-city:city/created/register', new Effect_1.default((city) => cityRegistry.register(city))),
    new Created_1.default('civ1-city:city/created/emit', new Effect_1.default((city) => {
        engine.emit('city:created', city);
    })),
    new Created_1.default('civ1-city:city/created/work-city-tile', new Effect_1.default((city) => {
        const existingWorkedTile = workedTileRegistry.getByTile(city.tile());
        if (existingWorkedTile !== null) {
            workedTileRegistry.unregister(existingWorkedTile);
        }
        workedTileRegistry.register(new WorkedTile_1.default(city.tile(), city));
        // Give the existing City the chance to reassign its worker before...
        if (existingWorkedTile !== null) {
            ruleRegistry.process(TileReassigned_1.default, existingWorkedTile.city(), existingWorkedTile.tile());
        }
        // ...assigning the remaining workers.
        (0, assignWorkers_1.default)(city, playerWorldRegistry, cityGrowthRegistry, workedTileRegistry, specialistRegistry, availableSpecialistRegistry);
    })),
];
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=created.js.map
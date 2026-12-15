"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = void 0;
const CityGrowthRegistry_1 = require("@civ-clone/core-city-growth/CityGrowthRegistry");
const CityImprovementRegistry_1 = require("@civ-clone/core-city-improvement/CityImprovementRegistry");
const CityRegistry_1 = require("@civ-clone/core-city/CityRegistry");
const ClientRegistry_1 = require("@civ-clone/core-client/ClientRegistry");
const GameDifficultyRegistry_1 = require("@civ-clone/core-difficulty/GameDifficultyRegistry");
const Actions_1 = require("@civ-clone/civ1-unit/Actions");
const Difficulties_1 = require("@civ-clone/civ1-difficulty/Difficulties");
const CityImprovements_1 = require("@civ-clone/library-city/CityImprovements");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Defeated_1 = require("@civ-clone/core-unit/Rules/Defeated");
const Description_1 = require("@civ-clone/core-rule/Description");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const isHuman_1 = require("@civ-clone/civ1-difficulty/isHuman");
const level_1 = require("@civ-clone/civ1-difficulty/level");
const getRules = (cityRegistry = CityRegistry_1.instance, cityGrowthRegistry = CityGrowthRegistry_1.instance, cityImprovementRegistry = CityImprovementRegistry_1.instance, gameDifficultyRegistry = GameDifficultyRegistry_1.instance, clientRegistry = ClientRegistry_1.instance) => [
    // After `civ1-unit`'s `unit/defeated/emit-and-destroy`, which is High: the attacker's win destroys the defender, and
    //  counts it as a loss, before the city shrinks, as v474.05's `battle` (`BATTLE.C`) drops the defender before `vanish`
    //  (`CONTROL.C`) removes a city of size 1 (civ-clone/web-renderer#1000). Not Low: other packages' `Defeated` rules
    //  (the computer player's, which may buy a defender for an empty city) should still see a city of size 1 gone.
    //  `civ1-unit`'s rule also announces the defeat (`unit:defeated`).
    //
    // As v474.05 (civd `CONTROL.C` ~795, civ-clone/web-renderer#1279), the city doesn't shrink when it has City Walls,
    //  when the attacker is at sea (`iw`, the attacker's square, is Ocean), or at Chieftain when it's the human's
    //  (`cur_tier != 0 || stk_plr != civnow`):
    //
    //    if (U.type != -1 && !(townbuf[uk].buildings & HAS_CITY_WALLS) && iw != 10 && (cur_tier != 0 || stk_plr != civnow))
    //        --townbuf[uk].size;
    new Defeated_1.default('civ1-city:unit/defeated/shrink-defended-city', new Criterion_1.default((defeated, by, action) => action instanceof Actions_1.Attack &&
        action.to() === defeated.tile() &&
        cityRegistry.getByTile(action.to()) !== null), new Criterion_1.default((defeated) => !cityImprovementRegistry
        .getByCity(cityRegistry.getByTile(defeated.tile()))
        .some((improvement) => improvement instanceof CityImprovements_1.CityWalls)), new Criterion_1.default((defeated, by) => !by.tile().isWater()), new Criterion_1.default((defeated) => (0, level_1.levelOf)(gameDifficultyRegistry) !== Difficulties_1.Chieftain.level() ||
        !(0, isHuman_1.default)(cityRegistry.getByTile(defeated.tile()).player(), clientRegistry)), new Effect_1.default((defeated, by, action) => {
        const city = cityRegistry.getByTile(defeated.tile());
        // Gone already, should an earlier rule have taken it.
        if (city === null) {
            return;
        }
        cityGrowthRegistry.getByCity(city).shrink(action);
    }), 
    // For the Civilopedia (civ-clone/web-renderer#1604): City Walls keep the city's size, as the second criterion
    //  says.
    new Description_1.default({
        type: 'protects_from',
        subject: CityImprovements_1.CityWalls,
        event: 'defeat',
        what: 'size',
    })),
];
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=defeated.js.map
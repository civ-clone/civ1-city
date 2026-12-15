"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = exports.plunderShare = exports.PLUNDER_RULE = void 0;
const CityGrowthRegistry_1 = require("@civ-clone/core-city-growth/CityGrowthRegistry");
const CityRegistry_1 = require("@civ-clone/core-city/CityRegistry");
const Engine_1 = require("@civ-clone/core-engine/Engine");
const PlayerTreasuryRegistry_1 = require("@civ-clone/core-treasury/PlayerTreasuryRegistry");
const Captured_1 = require("@civ-clone/core-city/Rules/Captured");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Yields_1 = require("@civ-clone/library-city/Yields");
const High_1 = require("@civ-clone/core-rule/Priorities/High");
const isBarbarian_1 = require("@civ-clone/base-civilization-barbarian/isBarbarian");
exports.PLUNDER_RULE = 'civ1-city:city/captured/plunder';
/**
 * The gold a city of `size` is worth to its owner, who has `gold` and `citizens` in all (civd `CAPTURE.C`
 *  `unrest_chance`): the treasury's share by the city's size, worked out in whichever order keeps it within 16 bits.
 */
const plunderShare = (size, gold, citizens) => Math.trunc(32000 / size) > gold
    ? Math.trunc((gold * size) / (citizens + 1))
    : Math.trunc(gold / (citizens + 1)) * size;
exports.plunderShare = plunderShare;
/**
 * A captured city's loser gives up the city's share of its treasury, on every capture, conquest or incitement, as
 *  v474.05 (civd `CAPTURE.C` `capunit`, civ-clone/web-renderer#1004):
 *
 *      val = clamp(unrest_chance(b), 0, money[old]);
 *      ...
 *      money[old] -= val;
 *      if (a)
 *          money[a] += val;
 *
 * Barbarians take it but don't keep it. At `High`, before civ1-city's `shrink`, so the share is the city's size before
 *  the capture costs it a citizen, and its loser's citizens with the city's still counted, as v474.05 has them.
 *  `city:plundered` tells both sides, as for Civilization II, with the capture's cause, so a listener can tell an
 *  incitement from a conquest (civ-clone/web-renderer#1612).
 */
const getRules = ({ cityGrowthRegistry = CityGrowthRegistry_1.instance, cityRegistry = CityRegistry_1.instance, engine = Engine_1.instance, playerTreasuryRegistry = PlayerTreasuryRegistry_1.instance, } = {}) => {
    const goldOf = (player) => {
        var _a;
        return (_a = playerTreasuryRegistry
            .getByPlayer(player)
            .find((treasury) => treasury.yield() === Yields_1.Gold)) !== null && _a !== void 0 ? _a : null;
    }, sizeOf = (city) => cityGrowthRegistry.getByCity(city).size();
    return [
        new Captured_1.default(exports.PLUNDER_RULE, new High_1.default(), new Effect_1.default((city, captor, loser, cause) => {
            var _a;
            const loserGold = goldOf(loser);
            if (loserGold === null) {
                return;
            }
            const gold = loserGold.value(), 
            // The city is already the captor's (`City#capture`): v474.05 still counts it as the loser's.
            citizens = cityRegistry
                .getByPlayer(loser)
                .filter((other) => other !== city)
                .reduce((total, other) => total + sizeOf(other), sizeOf(city)), amount = Math.min(Math.max((0, exports.plunderShare)(sizeOf(city), gold, citizens), 0), gold);
            if (amount <= 0) {
                return;
            }
            loserGold.subtract(amount);
            if (!(0, isBarbarian_1.default)(captor)) {
                (_a = goldOf(captor)) === null || _a === void 0 ? void 0 : _a.add(amount);
            }
            engine.emit('city:plundered', city, captor, loser, amount, cause);
        })),
    ];
};
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=plunder.js.map
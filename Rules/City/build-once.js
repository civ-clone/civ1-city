"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = exports.IMPROVEMENTS_GO_IN_ONCE = void 0;
const BuildOnce_1 = require("@civ-clone/core-city-build/Rules/BuildOnce");
const CityImprovement_1 = require("@civ-clone/core-city-improvement/CityImprovement");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
exports.IMPROVEMENTS_GO_IN_ONCE = 'civ1-city:city/build-once/improvements';
const isImprovement = (item) => item.prototype instanceof
    CityImprovement_1.default;
/**
 * A city has one of each improvement, and a Wonder is one too, so each goes in its build line once: it can't be
 *  queued while it is being built or already queued (civ-clone/web-renderer#949). Civ1 has no queue, so this follows
 *  its rule that a city can't hold two of the same improvement. Units and spaceship parts can be lined up as often as
 *  the player likes.
 */
const getRules = () => [
    new BuildOnce_1.default(exports.IMPROVEMENTS_GO_IN_ONCE, new Criterion_1.default(isImprovement), new Effect_1.default(() => true)),
];
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=build-once.js.map
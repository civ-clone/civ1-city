"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = void 0;
const ClientRegistry_1 = require("@civ-clone/core-client/ClientRegistry");
const GameDifficultyRegistry_1 = require("@civ-clone/core-difficulty/GameDifficultyRegistry");
const computerRatio_1 = require("@civ-clone/civ1-difficulty/lib/computerRatio");
const Cost_1 = require("@civ-clone/core-city-growth/Rules/Cost");
const Effect_1 = require("@civ-clone/core-rule/Effect");
// A city grows at (size + 1) × the player's production ratio: 10 for the human, and 16 down to 8 for the computer
//  players, Chieftain to Emperor, and 2 less from AD on Prince and above while a human leads (v474.05 `CityWorker.cs`,
//  `difficultyProductionRatio`; civ1-difficulty's `computerRatio`).
const getRules = (gameDifficultyRegistry = GameDifficultyRegistry_1.instance, clientRegistry = ClientRegistry_1.instance, dependencies = {}) => {
    const { ratio } = (0, computerRatio_1.default)({
        ...dependencies,
        clientRegistry,
        gameDifficultyRegistry,
    });
    return [
        new Cost_1.default('civ1-city:city/growth-cost/by-size', new Effect_1.default((cityGrowth) => ratio(cityGrowth.city().player()) * (cityGrowth.size() + 1))),
    ];
};
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=growth-cost.js.map
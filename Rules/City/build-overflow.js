"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = exports.COMPUTER_PLAYERS_KEEP_SPARE_SHIELDS = void 0;
const ClientRegistry_1 = require("@civ-clone/core-client/ClientRegistry");
const BuildOverflow_1 = require("@civ-clone/core-city-build/Rules/BuildOverflow");
const Units_1 = require("@civ-clone/civ1-unit/Units");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Wonder_1 = require("@civ-clone/core-wonder/Wonder");
const isHuman_1 = require("@civ-clone/civ1-difficulty/isHuman");
exports.COMPUTER_PLAYERS_KEEP_SPARE_SHIELDS = 'civ1-city:city/build-overflow/computer-players';
const isWonder = (item) => item === Wonder_1.default ||
    item.prototype instanceof Wonder_1.default;
/**
 * A computer player's city keeps the shields left over once it completes a unit or an improvement, towards its next
 *  build, as v474.05 (civd `CITYMGT.C` ~587 and ~694, which subtract the cost from the box). The human's box goes back to
 *  0, as it does after a Wonder for everyone (`if ((human_set & (1 << selected_owner)) || scratch_i > 24)`), which is
 *  what core-city-build does with no rule (civ-clone/web-renderer#1065). So does a computer player's after a Diplomat:
 *  v474.05 makes none in the city for one (`if (selected_owner == civnow || townbuf[city].production != UTYPE_DIPLOMAT)
 *  unit = create_unit(...)`), so it falls to the branch that empties the box.
 */
const getRules = (clientRegistry = ClientRegistry_1.instance) => [
    new BuildOverflow_1.default(exports.COMPUTER_PLAYERS_KEEP_SPARE_SHIELDS, new Criterion_1.default((cityBuild) => !(0, isHuman_1.default)(cityBuild.city().player(), clientRegistry)), new Criterion_1.default((cityBuild, item) => !isWonder(item)), new Criterion_1.default((cityBuild, item) => item !== Units_1.Diplomat), new Effect_1.default((cityBuild, item, progress, cost) => Math.max(progress - cost, 0))),
];
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=build-overflow.js.map
import cityBuildOnce from './Rules/City/build-once';
import cityBuildOverflow from './Rules/City/build-overflow';
import cityBuildingCancelled from './Rules/City/building-cancelled';
import cityBuildingComplete from './Rules/City/building-complete';
import cityBuildingHeld from './Rules/City/building-held';
import cityCanBeWorked from './Rules/City/can-be-worked';
import cityCaptured from './Rules/City/captured';
import cityCost from './Rules/City/cost';
import cityCreated from './Rules/City/created';
import cityDestroyed from './Rules/City/destroyed';
import cityLost from './Rules/City/lost';
import cityFoodExhausted from './Rules/City/food-exhausted';
import cityFoodStorage from './Rules/City/food-storage';
import cityGrow from './Rules/City/grow';
import cityGrowthCost from './Rules/City/growth-cost';
import cityPlunder from './Rules/City/plunder';
import cityProcessYield from './Rules/City/process-yield';
import cityRenamed from './Rules/City/renamed';
import cityShrink from './Rules/City/shrink';
import cityTileReassigned from './Rules/City/tile-reassigned';
import cityTileReleased from './Rules/City/tile-released';
import cityTileWorked from './Rules/City/tile-worked';
import cityTiles from './Rules/City/tiles';
import cityYield from './Rules/City/yield';
import playerAction from './Rules/Player/action';
import playerTurnStart from './Rules/Player/turn-start';
import unitDefeated from './Rules/Unit/defeated';
import unitMoved from './Rules/Unit/moved';
import unitUnsupported from './Rules/Unit/unsupported';
import tileImprovementBuilt from './Rules/TileImprovement/built';
import { Game, defaultGame } from '@civ-clone/core-game';
import registerAvailableSpecialists from './registerAvailableSpecialists';

export const register = (game: Game): void => {
  registerAvailableSpecialists(game.availableSpecialists);

  game.rules.register(
    ...cityBuildOnce(),
    ...cityBuildOverflow(game.clients),
    ...cityPlunder({
      cityGrowthRegistry: game.cityGrowth,
      cityRegistry: game.cities,
      engine: game.engine,
      playerTreasuryRegistry: game.playerTreasuries,
    }),
    ...cityBuildingCancelled(game.rules, game.engine),
    ...cityBuildingComplete(game.engine, game.rules),
    ...cityBuildingHeld(game.engine),
    ...cityCanBeWorked(game.cities, game.units, game.workedTiles),
    ...cityCaptured(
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
    ...cityCost(game.cityGrowth, game.playerGovernments, game.units),
    ...cityCreated(
      game.tileImprovements,
      game.cityBuilds,
      game.cityGrowth,
      game.cities,
      game.playerWorlds,
      game.rules,
      game.availableCityBuildItems,
      game.engine,
      game.workedTiles,
      game.specialists,
      game.availableSpecialists
    ),
    ...cityLost(game.engine, game.units),
    ...cityDestroyed(
      game.tileImprovements,
      game.cities,
      game.engine,
      game.units,
      game.workedTiles,
      game.specialists,
      game.tradeRoutes,
      game.rules
    ),
    ...cityFoodExhausted(game.engine),
    ...cityFoodStorage(game.rules),
    ...cityGrow(
      game.cityGrowth,
      game.playerWorlds,
      game.workedTiles,
      game.specialists,
      game.availableSpecialists,
      game.engine
    ),
    ...cityGrowthCost(game.difficulty, game.clients, {
      playerRegistry: game.players,
      ruleRegistry: game.rules,
      turn: game.turn,
      year: game.year,
    }),
    ...cityRenamed(game.cityNames),
    ...cityProcessYield(
      game.cityBuilds,
      game.cityGrowth,
      game.units,
      game.rules
    ),
    ...cityShrink(
      game.cityGrowth,
      game.playerWorlds,
      game.workedTiles,
      game.specialists,
      game.engine
    ),
    ...cityTiles(),
    ...cityTileReassigned(
      game.playerWorlds,
      game.cityGrowth,
      game.workedTiles,
      game.specialists,
      game.availableSpecialists
    ),
    ...cityTileReleased(game.engine),
    ...cityTileWorked(game.engine),
    ...cityYield(
      game.cityImprovements,
      game.playerGovernments,
      game.specialists,
      game.tradeRoutes
    ),
    ...playerAction(game.cityBuilds, game.cities, game.specialists),
    ...playerTurnStart(
      game.cities,
      game.units,
      game.workedTiles,
      game.rules,
      game.cityBuilds
    ),
    ...unitDefeated(
      game.cities,
      game.cityGrowth,
      game.cityImprovements,
      game.difficulty,
      game.clients
    ),
    ...unitMoved(game.rules, game.workedTiles),
    ...unitUnsupported(),
    ...tileImprovementBuilt(game.cities, game.rules, game.tileImprovements)
  );
};

// The plugin loader imports each package for this side effect. Until it passes
// a `Game` of its own, dropping it would produce a game with silently absent
// rules — no error, just wrong behaviour.
register(defaultGame);

export default register;

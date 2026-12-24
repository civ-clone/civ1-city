import { ClientRegistry } from '@civ-clone/core-client/ClientRegistry';
import { GameDifficultyRegistry } from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import { RatioDependencies } from '@civ-clone/civ1-difficulty/lib/computerRatio';
import Cost from '@civ-clone/core-city-growth/Rules/Cost';
export declare const getRules: (
  gameDifficultyRegistry?: GameDifficultyRegistry,
  clientRegistry?: ClientRegistry,
  dependencies?: RatioDependencies
) => Cost[];
export default getRules;

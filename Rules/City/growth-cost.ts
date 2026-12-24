import {
  ClientRegistry,
  instance as clientRegistryInstance,
} from '@civ-clone/core-client/ClientRegistry';
import {
  GameDifficultyRegistry,
  instance as gameDifficultyRegistryInstance,
} from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import computerRatio, {
  RatioDependencies,
} from '@civ-clone/civ1-difficulty/lib/computerRatio';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import Cost from '@civ-clone/core-city-growth/Rules/Cost';
import Effect from '@civ-clone/core-rule/Effect';

// A city grows at (size + 1) × the player's production ratio: 10 for the human, and 16 down to 8 for the computer
//  players, Chieftain to Emperor, and 2 less from AD on Prince and above while a human leads (v474.05 `CityWorker.cs`,
//  `difficultyProductionRatio`; civ1-difficulty's `computerRatio`).
export const getRules: (
  gameDifficultyRegistry?: GameDifficultyRegistry,
  clientRegistry?: ClientRegistry,
  dependencies?: RatioDependencies
) => Cost[] = (
  gameDifficultyRegistry: GameDifficultyRegistry = gameDifficultyRegistryInstance,
  clientRegistry: ClientRegistry = clientRegistryInstance,
  dependencies: RatioDependencies = {}
): Cost[] => {
  const { ratio } = computerRatio({
    ...dependencies,
    clientRegistry,
    gameDifficultyRegistry,
  });

  return [
    new Cost(
      'civ1-city:city/growth-cost/by-size',
      new Effect(
        (cityGrowth: CityGrowth): number =>
          ratio(cityGrowth.city().player()) * (cityGrowth.size() + 1)
      )
    ),
  ];
};

export default getRules;

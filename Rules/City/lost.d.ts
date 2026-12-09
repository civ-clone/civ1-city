import { Engine } from '@civ-clone/core-engine/Engine';
import { UnitRegistry } from '@civ-clone/core-unit/UnitRegistry';
import Lost from '@civ-clone/core-city/Rules/Lost';
export declare const getRules: (
  engine?: Engine,
  unitRegistry?: UnitRegistry
) => Lost[];
export default getRules;

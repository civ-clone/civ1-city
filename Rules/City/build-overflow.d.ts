import { ClientRegistry } from '@civ-clone/core-client/ClientRegistry';
import BuildOverflow from '@civ-clone/core-city-build/Rules/BuildOverflow';
export declare const COMPUTER_PLAYERS_KEEP_SPARE_SHIELDS =
  'civ1-city:city/build-overflow/computer-players';
/**
 * A computer player's city keeps the shields left over once it completes a unit or an improvement, towards its next
 *  build, as v474.05 (civd `CITYMGT.C` ~587 and ~694, which subtract the cost from the box). The human's box goes back to
 *  0, as it does after a Wonder for everyone (`if ((human_set & (1 << selected_owner)) || scratch_i > 24)`), which is
 *  what core-city-build does with no rule (civ-clone/web-renderer#1065).
 */
export declare const getRules: (
  clientRegistry?: ClientRegistry
) => BuildOverflow[];
export default getRules;

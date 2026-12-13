import { bars, THEMES } from './bars.js';
import { approach } from './approach.js';
import { park } from './park.js';
import { wargames } from './war.js';
import { trench, glide, tracker } from './retro.js';
import { classic, milkdrop, avs } from './winamp.js';
import { spinner } from './spinner.js';
import { glide2 } from './glide2.js';

export { THEMES };

/// Every mode, in the order `m` steps through them.
export const MODES = [
  bars(false),
  bars(true),
  approach(),
  park(),
  wargames(),
  trench(),
  glide(),
  glide2(),
  tracker(),
  classic(),
  milkdrop(),
  avs(),
  spinner(),
];

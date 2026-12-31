// Balance numbers for the panipuri stop and the traffic signals. Change them here; nothing else needs editing.
export const PANIPURI = {
  dismount: 1.3, prepare: 2.0, puris: 6, perPuri: .85, remount: 1.5, // seconds; with the pull-over this comes to about 12
  shownCost: 12,            // what the prompt tells the player
  promptAt: 170,            // metres before the thela at which the prompt appears
  reach: [50, 5],           // may stop from this many metres before it to this many after
  maxSpeed: 14,             // m/s; the speedometer shows three times this, so 42
  acceleration: 1.15, topSpeed: 1.10, stamina: 1.20, combat: 1.10, duration: 30, // Panipuri Power
};
// after a fall, in seconds: how long you lie there, getting to your feet, running to the bike (m/s), getting on. The rivals lie longer.
export const FALL = { lie: .8, lieMost: 1.6, rival: 2.6, rivalMost: 2.8, up: .28, run: 11, runMost: 1.8, mount: .38 };
export const SIGNAL = {
  green: 15, yellow: 3, red: 14, clear: 1.2, // seconds; 'clear' is the pause before cross traffic starts
  penalty: 10, repeatStep: 5,  // first red costs 10 s, the second 15 s, the third 20 s ...
  crashPenalty: 5, crashWindow: 5, // extra seconds for hitting something within this long of jumping
  koFine: 500,                 // knock-out races have no finishing time, so they cost rupees instead
  warnAt: 150, reaction: .6, braking: 14, // m, s, m/s2: anyone who could not have stopped at this rate is let off
  // red-light cameras reported at these chowks by Prabhat Khabar; the signal at Albert Ekka Chowk by The Photon News
  reported: ['ekka', 'sarjana', 'sujata', 'lalpur', 'hinoo', 'birsa', 'kutchery', 'karamtoli', 'booty', 'chandni', 'harmu'],
  // major junctions given a signal for the game
  added: ['rimsgate', 'kokar', 'mecon'],
};
// how each kind of rider treats a red light: chance of going through it
export const SIGNAL_MANNERS = { stop: 0, gamble: .45, jump: .75, reckless: .95 };

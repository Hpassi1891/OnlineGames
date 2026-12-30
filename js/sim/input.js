// One player's input for one frame, packed in an integer.
export const L = 1, R = 2, U = 4, D = 8, J = 16, A = 32, RESET = 64;
export const EMOTE_SHIFT = 7;   // 3 bits: 0 none, 1..4
export const AIM_SHIFT = 10;    // 6 bits: 0 none, 1..32 = direction / 32 turn
export const emoteOf = (i) => (i >> EMOTE_SHIFT) & 7;
export const aimOf = (i) => (i >> AIM_SHIFT) & 63;

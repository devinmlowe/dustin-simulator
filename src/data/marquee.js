// What is on the marquee tonight. A new bill every time the game loads: a show
// that has given up on itself, and a headliner named after a soup or a pasta.
// One pick drives both the sign out front and the star herself, so whatever the
// marquee says, that is who is in the lobby asking where the slot machines are.
//
// Add ?bill=anything to the address to pin tonight's bill to that seed.
// Food only: the jokes are on the noodles, never on the lady.

import { hashRnd } from '../assets/brand.js';

export const SHOWS = [
  'BRIGADOOM',
  'CABARET (CANCELLED)',
  'NEW YORK, NEWARK',
  'SITTING DOWN',
  'THE RIFT',
  'FLORA THE BEIGE CONCERN',
  'ON A CLEAR DAY YOU CAN SEE THE BUDGET',
];

// her first name stays put; the second one is whatever is in the pot tonight
export const FIRST = 'Lyza';
export const LASTS = ['Minestrone', 'Cannelli', 'Vermicelli', 'Tagliatelli', 'Mozzarelli', 'Nelli'];

const pick = (rnd, a) => a[Math.floor(rnd() * a.length) % a.length];

/** One night's bill. rnd: a function returning 0..1. */
export function makeBill(rnd = Math.random) {
  const show = pick(rnd, SHOWS);
  const last = pick(rnd, LASTS);
  const star = `${FIRST} ${last}`;
  // a long title gets the top line to itself, so it stays big enough to read from the street
  const top = `NOW LOADING IN: ${show}!`;
  return { show, last, star, lines: [top.length <= 34 ? top : `${show}!`, `ONE NIGHT ONLY: ${star.toUpperCase()}`] };
}

function fromAddress() {
  try {
    const q = new URLSearchParams(location.search).get('bill');
    return q ? makeBill(hashRnd(q)) : null;
  } catch {
    return null;
  }
}

export const BILL = fromAddress() || makeBill();

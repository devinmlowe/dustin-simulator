// The publisher. It began as a knock-off of a good knife company's name, on a
// bad wooden knife, and it has never been spelled the same way twice since:
// Bonchmate, Blenchmant, Bonk Monk. So the game makes a new one every time it
// loads, and everything that mentions the company (the splash screen, the
// posters, the rats, the list, the credits) uses whatever it is today.
//
// Add ?brand=Whatever to the address to pin it.

const ONSET = ['B', 'B', 'B', 'B', 'Bl', 'Bl', 'Br', 'Bw'];
const V1 = ['o', 'o', 'o', 'e', 'e', 'a', 'u', 'i', 'oo', 'ou'];
const CODA = ['nch', 'nch', 'nch', 'nch', 'nk', 'nk', 'nsh', 'mch', 'ntch', 'lch'];
const TAIL = ['aid', 'aid', 'ade', 'ate', 'ate', 'ayd', 'ant', 'aint', 'onk', 'onk', 'unk', 'ode', 'ood', 'ead', 'eed', 'ald', 'oid', 'ake', 'ait', 'ond', 'aide', 'ump'];
const ACCENTS = ['#e0607a', '#e0607a', '#3fb7c8', '#e8a020', '#7fc050'];
const PRESENTS = ['presents', 'presents', 'presents', 'regrets to present', 'presents, apparently', 'is proud to have been involved in', 'presents (quality since Tuesday)'];
const NOT = ['benchmade']; // the one spelling it must never land on

const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];

export function hashRnd(str) {
  let a = 2166136261;
  for (const c of str) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One spelling. rnd: a function returning 0..1. */
export function makeBrand(rnd = Math.random) {
  let first, second;
  do {
    first = pick(rnd, ONSET) + pick(rnd, V1) + pick(rnd, CODA);
    second = 'm' + pick(rnd, TAIL);
  } while (NOT.includes((first + second).toLowerCase()));
  const r = rnd();
  // mostly one word; sometimes two; sometimes it forgets its capital
  const name = r < 0.2 ? `${first} ${second[0].toUpperCase()}${second.slice(1)}` : r < 0.36 ? (first + second).toLowerCase() : first + second;
  return {
    name,
    first: first.toLowerCase(), // what a rat says: "bonch."
    accent: pick(rnd, ACCENTS),
    presents: pick(rnd, PRESENTS),
  };
}

/** The spelling somebody asked for (?brand=...), or null if they asked for nothing. */
export function pinBrand(q) {
  const name = String(q || '').replace(/[^A-Za-z '-]/g, '').slice(0, 24).trim();
  // Asking for the real company's name gets today's spelling instead.
  if (!name || NOT.includes(name.toLowerCase().replace(/[^a-z]/g, ''))) return null;
  // What a rat says is the first word, up to its m: "Bonchmaid" -> "bonch."
  // A word that starts with its m ("Monk Monk") is said whole: "monk."
  const word = (name.split(/[\s-]+/).find(Boolean) || name).toLowerCase();
  return { ...makeBrand(hashRnd(name)), name, first: word.replace(/m[a-z]*$/, '') || word };
}

function fromAddress() {
  try {
    return pinBrand(new URLSearchParams(location.search).get('brand'));
  } catch {
    return null;
  }
}

export const BRAND = fromAddress() || makeBrand();

import type { Plaque } from './types';

/**
 * Museum plaques, in journey order. Quotes marked verbatim in docs/LORE.md;
 * the Torchbearer's final line is reported speech, phrased as such.
 */
export const PLAQUES: Plaque[] = [
  // ---- ACT 01 — VESSEL ----
  {
    t: 0.035,
    eyebrow: 'COLUMBUS, OHIO, 2009',
    body: 'Before the walls, there was a basement: a piano, a drum kit, and songs about staying alive. Twenty One Pilots played to near-empty rooms and called their listeners the few, the proud, and the emotional.',
    align: 'left',
  },
  {
    t: 0.068,
    quote: 'Stay alive, stay alive for me.',
    cite: '“Truce” · Vessel, 2013',
    align: 'right',
  },
  {
    t: 0.102,
    eyebrow: 'FILE 013 01MOON 08 · “SEVERING TIES”',
    body: 'Years later, hidden text was found stitched through these early files: get out. the compass lies. they don’t control you. The story had already begun. No one knew yet.',
    align: 'left',
  },

  // ---- ACT 02 — BLURRYFACE ----
  {
    t: 0.158,
    eyebrow: '2015 · THE CHARACTER',
    body: 'Tyler Joseph performed with black paint on his hands and throat: the hands for what he creates, the throat for what he says. He gave his insecurity a name, and let it sing.',
    align: 'right',
  },
  {
    t: 0.19,
    quote: 'My name’s Blurryface and I care what you think.',
    cite: '“Stressed Out” · Blurryface, 2015',
    align: 'left',
  },
  {
    t: 0.226,
    eyebrow: 'NINE CIRCLES',
    body: 'The album cover holds nine patterned circles. Fans would spend three years learning what they counted: nine bishops. Nine districts. One city.',
    align: 'right',
  },
  {
    t: 0.256,
    eyebrow: 'GRID SECTION 9C · FIRST ESCAPE',
    body: 'A car burns at night in the “HeavyDirtySoul” video. Ten years later, an investigative summary mailed from the Sacred Municipality of Dema canonized it: a state transport destroyed, a fugitive fleeing east on foot.',
    align: 'left',
  },

  // ---- ACT 03 — DEMA ----
  {
    t: 0.298,
    eyebrow: 'DMAORG.INFO · APRIL 2018',
    body: 'A hidden webpage surfaced, a case file against a citizen named Clancy: journals smuggled out of a walled city ruled by nine bishops, under a religion called Vialism that glorifies self-destruction.',
    align: 'left',
  },
  {
    t: 0.328,
    quote: 'It was upon my ninth year that I learned that Dema wasn’t my home. This village, after all of this time, was my trap.',
    cite: 'Clancy · Journal 1',
    align: 'right',
  },
  {
    t: 0.358,
    quote: 'A lifeless light surrounds us each night. Never could I imagine that something so luminous could feel so dark.',
    cite: 'Clancy, on the neon gravestones · Journal 3',
    align: 'left',
  },
  {
    t: 0.392,
    quote: 'We know that we must go lower, and wait for the torches.',
    cite: 'Journal 4 · the night before the escape',
    align: 'right',
  },
  {
    t: 0.408,
    eyebrow: 'HANDWRITTEN IN THE MARGIN',
    title: 'EAST IS UP',
    body: 'West wall blocked. The compass lies. Climb.',
    align: 'center',
  },

  // ---- ACT 04 — TRENCH ----
  {
    t: 0.452,
    quote: 'I’ve made it out. I feel weightless. I am out here and I am very alive.',
    cite: 'Clancy’s first note from Trench · 018 07MOON 08',
    align: 'right',
  },
  {
    t: 0.478,
    eyebrow: 'THE BANDITOS',
    body: 'The rebels of the wilderness mark themselves in yellow, the one color the bishops cannot see. Yellow tape, yellow petals raining from the cliffs, torches on the hilltops. Cover me.',
    align: 'right',
  },
  {
    t: 0.512,
    eyebrow: 'THE VULTURES',
    body: 'Dema takes its name from the dakhma, the Tower of Silence, where the dead are left to the birds. The vultures circle Trench, and they report what they see.',
    align: 'left',
  },
  {
    t: 0.546,
    quote: '“Clancy, child, let’s go home.” … Did I just call this place home?',
    cite: 'The recapture · Journal 5',
    align: 'right',
  },

  // ---- ACT 05 — SCALED AND ICY ----
  {
    t: 0.602,
    eyebrow: 'MAY 2021 · A PRODUCTION OF DMA ORG',
    body: 'After the recapture: an album of impossible cheerfulness, broadcast from a television studio inside Dema. The hosts’ painted smiles decayed on air. The title reads Scaled And Icy. The letters spell Clancy Is Dead.',
    align: 'right',
  },
  {
    t: 0.638,
    eyebrow: 'TRASH THE DRAGON',
    body: 'A teal sea-dragon sold the propaganda, until it attacked the broadcast’s submarine. The attack was a rescue: Bishop Keons had defected and seized the dead creature to pull Clancy out. The other bishops executed him for it.',
    align: 'left',
  },
  {
    t: 0.676,
    quote: 'This small eerie island has made me a weapon.',
    cite: 'Clancy’s note from Voldsøy · 022 03MOON 18',
    align: 'right',
  },

  // ---- ACT 06 — CLANCY ----
  {
    t: 0.728,
    eyebrow: 'FEBRUARY 2024 · RED ENVELOPES',
    body: 'Fifteen hundred letters from the Sacred Municipality of Dema arrived in fans’ mailboxes: violation notices, maps of Trench, and a note in Clancy’s hand.',
    align: 'left',
  },
  {
    t: 0.757,
    quote: 'I’m not as scared as I used to be… I no longer feel powerless. I can outsmart them.',
    cite: 'Clancy · 024 02MOON 09',
    align: 'right',
  },
  {
    t: 0.792,
    eyebrow: 'NED',
    body: 'On the island of Voldsøy live the Neds, the Neuro Expansion Devices. An elder Ned gifted Clancy its antlers, and with them the bishops’ own power: seizing, the piloting of the dead. His eyes glow red when he uses it.',
    align: 'left',
  },
  {
    t: 0.828,
    quote: 'So few. So proud. So emotional. Hello, Clancy.',
    cite: 'Nico · “Paladin Strait”, 2024',
    align: 'center',
  },

  // ---- ACT 07 — BREACH ----
  {
    t: 0.878,
    eyebrow: 'BREACH · SEPTEMBER 2025 · THE FINALE',
    body: 'In the tower, every failed escape looks back at you with glowing eyes. Nico snaps Clancy’s antlers. Dying, Clancy performs one final seizing. He pours himself into Nico.',
    align: 'left',
  },
  {
    t: 0.912,
    eyebrow: 'THE MERGE',
    body: 'You cannot kill your insecurity. Clancy and Blurryface become one being, and the liberators put on the bishops’ robes. Winning the wrong way is how the city continues.',
    align: 'right',
  },
  {
    t: 0.944,
    eyebrow: 'THE REFUSAL',
    body: 'One person walks out. The Torchbearer refuses the robe. Clancy is still out there somewhere, he says. They will try again.',
    align: 'left',
  },
  {
    t: 0.972,
    eyebrow: '“INTENTIONS”',
    body: 'The final track of Breach, the final album, is “Truce”, the first era’s promise, played in reverse. The story ends where it began: stay alive.',
    align: 'center',
  },
];

/** The epilogue card content (rendered by the overlay at journey's end). */
export const EPILOGUE = {
  title: 'EAST IS UP',
  line: 'The city stands. The compass still lies. But out in the dark, a torch has already answered.',
  action: 'TRY AGAIN',
  credit: [
    'ASSEMBLED IN THE WILDERNESS BY ONE OF THE FEW · UNSANCTIONED BY THE SACRED MUNICIPALITY',
    'THE STORY AND ITS SONGS BELONG TO TWENTY ONE PILOTS · DMAORG.INFO',
    'VIOLATION FORGIVEN · YOU WERE NEVER HERE',
  ],
};

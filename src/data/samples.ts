import type { Card, Part, PartType, Stack } from '../types'
import { createCard, createPart, type PartOverrides } from '../lib/model'

/** Build a part with a stable id so sample stacks are identical on every load. */
function part(
  card: string,
  type: PartType,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  content: string,
  extra: PartOverrides = {},
): Part {
  return createPart(type, { id: `${card}-${name}`, name, x, y, w, h, content, ...extra })
}

function card(id: string, name: string, background: string, script: string, parts: Part[]): Card {
  return createCard(name, { id, background, script, parts })
}

const lines = (...l: string[]) => l.join('\n')

const goTo = (name: string, before: string[] = []) =>
  lines('on click', ...before.map((l) => `  ${l}`), `  go to card "${name}"`, 'end click')

// ---------------------------------------------------------------------------
// The Hollow House: seven cards, a candle, the word HOLLOW, two endings.
// ---------------------------------------------------------------------------

const porch = card('hh-porch', 'Porch', 'night', '', [
  part('hh-porch', 'art', 'moon', 40, 28, 72, 72, 'moon'),
  part('hh-porch', 'text', 'title', 140, 44, 330, 24, 'THE HOLLOW HOUSE', { style: { border: 'none' } }),
  part('hh-porch', 'text', 'story', 40, 122, 432, 96, 'The door hangs open. The house has been waiting for you.\n\nSomewhere inside, something is humming.', {
    style: { border: 'line' },
  }),
  part('hh-porch', 'button', 'enter', 176, 252, 160, 36, 'Step inside', {
    script: goTo('Hall', ['play "creak"']),
  }),
])

const hall = card(
  'hh-hall',
  'Hall',
  'stripes',
  lines(
    'on openCard',
    '  add 1 to var "visits"',
    '  if var "visits" is 4 then',
    '    answer "You have walked this hall before. The wallpaper has not changed. You have."',
    '  end if',
    'end openCard',
  ),
  [
    part('hh-hall', 'text', 'intro', 24, 20, 330, 92, 'THE HALL\n\nA study to the left. Stairs down to a cellar. Above you, a sealed attic door with words carved in it: SPEAK THE WORD.', {
      style: { border: 'line' },
    }),
    part('hh-hall', 'art', 'attic', 400, 24, 72, 72, 'door'),
    part('hh-hall', 'button', 'study', 24, 150, 120, 34, 'The study', { script: goTo('Study') }),
    part('hh-hall', 'button', 'cellar', 24, 198, 120, 34, 'The cellar', { script: goTo('Cellar') }),
    part('hh-hall', 'text', 'prompt', 200, 150, 272, 24, 'Say the word to the attic door:', { style: { border: 'line' } }),
    part('hh-hall', 'field', 'word', 200, 184, 170, 30, '', { style: { border: 'line' } }),
    part('hh-hall', 'button', 'speak', 380, 184, 92, 30, 'Speak', {
      script: lines(
        'on click',
        '  if field "word" is "HOLLOW" then',
        '    play "chime"',
        '    go to card "Attic"',
        '  else',
        '    play "thud"',
        '    answer "Nothing answers. The house keeps its secrets."',
        '  end if',
        'end click',
      ),
    }),
  ],
)

const study = card('hh-study', 'Study', 'plain', '', [
  part('hh-study', 'text', 'desk', 24, 20, 330, 110, 'THE STUDY\n\nDust, and a desk, and a dead moth pinning a note: "Do not go down without light."', {
    style: { border: 'line' },
  }),
  part('hh-study', 'art', 'candle', 400, 120, 56, 88, 'candle', {
    script: lines(
      'on click',
      '  put "yes" into var "candle"',
      '  hide part "candle"',
      '  play "chime"',
      '  answer "You take the candle. The wick is already warm."',
      'end click',
    ),
  }),
  part('hh-study', 'text', 'hint', 24, 160, 330, 44, 'A candle stands on the corner of the desk.', { style: { border: 'line' } }),
  part('hh-study', 'button', 'back', 24, 270, 140, 34, 'Back to the hall', { script: goTo('Hall') }),
])

const cellar = card(
  'hh-cellar',
  'Cellar',
  'night',
  lines(
    'on openCard',
    '  if var "candle" is not "yes" then',
    '    answer "The stairs drop into black. You cannot see your own hand. You climb back up."',
    '    go to card "Hall"',
    '  else',
    '    play "whisper"',
    '  end if',
    'end openCard',
  ),
  [
    part('hh-cellar', 'text', 'wall', 24, 20, 330, 130, 'THE CELLAR\n\nBy candlelight you read the scratches in the stone, over and over:\n\nHOLLOW. HOLLOW. HOLLOW.', {
      style: { border: 'line' },
    }),
    part('hh-cellar', 'art', 'skull', 400, 30, 72, 72, 'skull'),
    part('hh-cellar', 'button', 'up', 24, 270, 140, 34, 'Up the stairs', { script: goTo('Hall') }),
  ],
)

const attic = card('hh-attic', 'Attic', 'dots-dark', 'on openCard\n  play "creak"\nend openCard', [
  part('hh-attic', 'text', 'room', 24, 20, 330, 110, 'THE ATTIC\n\nA coffin with its lid ajar. Beyond it, a round window and a long drop to the garden. The humming stops, waiting for you.', {
    style: { border: 'line' },
  }),
  part('hh-attic', 'art', 'bat', 400, 30, 72, 72, 'bat'),
  part('hh-attic', 'button', 'window', 24, 200, 220, 40, 'Climb out the window', { script: goTo('Escape') }),
  part('hh-attic', 'button', 'coffin', 24, 252, 220, 40, 'Lie down in the coffin', { script: goTo('Haunted') }),
  part('hh-attic', 'art', 'casket', 330, 190, 90, 90, 'coffin'),
])

const escape = card('hh-escape', 'Escape', 'plain', 'on openCard\n  play "chime"\nend openCard', [
  part('hh-escape', 'art', 'moon', 40, 40, 72, 72, 'moon'),
  part('hh-escape', 'text', 'ending', 130, 40, 342, 130, 'THE END\n\nYou drop into wet grass and run. Behind you the house exhales and settles. By morning it will look empty. It always does.', {
    style: { border: 'line' },
  }),
  part('hh-escape', 'button', 'again', 176, 252, 160, 36, 'Begin again', { script: 'on click\n  go first\nend click' }),
])

const haunted = card('hh-haunted', 'Haunted', 'night', 'on openCard\n  play "whisper"\nend openCard', [
  part('hh-haunted', 'art', 'ghost', 40, 40, 72, 72, 'ghost'),
  part('hh-haunted', 'text', 'ending', 130, 40, 342, 130, 'THE END\n\nThe lid closes gently. The humming is a lullaby now. You are the house\'s new hollow, and it is glad of the company.', {
    style: { border: 'line' },
  }),
  part('hh-haunted', 'button', 'again', 176, 252, 160, 36, 'Begin again', { script: 'on click\n  go first\nend click' }),
])

export const HOLLOW_HOUSE: Stack = {
  id: 'sample-hollow-house',
  title: 'The Hollow House',
  blurb: 'A seven-card haunted house. Find the candle, read the cellar wall, speak the word.',
  author: 'HyperCrypt',
  startCardId: porch.id,
  cards: [porch, hall, study, cellar, attic, escape, haunted],
}

// ---------------------------------------------------------------------------
// The Locked Door: a two-card tutorial. The password is RAVEN.
// ---------------------------------------------------------------------------

const door = card('ld-door', 'The Door', 'dots', '', [
  part('ld-door', 'art', 'door', 40, 30, 80, 80, 'door'),
  part('ld-door', 'text', 'lesson', 140, 30, 332, 130, 'THE LOCKED DOOR\n\nA tutorial. The door opens when you type the password into the field and press Open.\n\nHint: a black bird that quotes Poe.', {
    style: { border: 'line' },
  }),
  part('ld-door', 'field', 'password', 140, 188, 200, 30, '', { style: { border: 'line' } }),
  part('ld-door', 'button', 'open', 352, 188, 120, 30, 'Open', {
    script: lines(
      'on click',
      '  if field "password" is "RAVEN" then',
      '    play "chime"',
      '    go to card "Inside"',
      '  else',
      '    play "thud"',
      '    answer "The door stays shut. Try again."',
      '  end if',
      'end click',
    ),
  }),
  part('ld-door', 'text', 'tip', 24, 262, 448, 56, 'Every button holds a small script. Open the editor to read this one.', { style: { border: 'line' } }),
])

const inside = card('ld-inside', 'Inside', 'plain', '', [
  part('ld-inside', 'art', 'key', 40, 40, 72, 72, 'key'),
  part('ld-inside', 'text', 'lesson', 140, 40, 332, 130, 'YOU ARE INSIDE\n\nThe script on the Open button checked the field, played a sound, and went to this card. Scripts can also keep variables, show and hide parts, and ask questions.', {
    style: { border: 'line' },
  }),
  part('ld-inside', 'button', 'lock', 176, 252, 160, 36, 'Lock it again', { script: 'on click\n  go first\nend click' }),
])

export const LOCKED_DOOR: Stack = {
  id: 'sample-locked-door',
  title: 'The Locked Door',
  blurb: 'A two-card tutorial. Learn how a password door works. The word is RAVEN.',
  author: 'HyperCrypt',
  startCardId: door.id,
  cards: [door, inside],
}

export const SAMPLES: Stack[] = [HOLLOW_HOUSE, LOCKED_DOOR]
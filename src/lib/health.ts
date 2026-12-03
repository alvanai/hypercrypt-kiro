import { CANVAS_HEIGHT, CANVAS_WIDTH, type Card, type Part, type Stack } from '../types'
import { BACKGROUNDS } from './backgrounds'
import { parse, type Stmt } from './script'
import { SPRITES } from './sprites'

export type Severity = 'error' | 'warning'

export interface HealthIssue {
  severity: Severity
  /** Stable machine-readable id, e.g. `bad-go-target`. */
  code: string
  message: string
  cardId?: string
  partId?: string
  /** 1-based script line, when the issue comes from a script. */
  line?: number
}

export interface HealthReport {
  issues: HealthIssue[]
  errors: number
  warnings: number
  checkedAt: number
}

const cardLabel = (c: Card) => `Card "${c.name}"`
const partLabel = (c: Card, p: Part) => `${cardLabel(c)}, ${p.type} "${p.name}"`

/** Every `go to card "literal"` in a statement list, including inside if/else. */
function goTargets(stmts: Stmt[], out: { name: string; line: number }[] = []) {
  for (const s of stmts) {
    if (s.type === 'go' && s.card?.type === 'lit' && typeof s.card.value === 'string') {
      out.push({ name: s.card.value, line: s.line })
    } else if (s.type === 'if') {
      goTargets(s.thenBody, out)
      goTargets(s.elseBody, out)
    }
  }
  return out
}

/** Check a stack for problems. Pure and never throws; `now` is injectable for tests. */
export function checkStack(stack: Stack, now: number = Date.now()): HealthReport {
  const issues: HealthIssue[] = []
  const add = (i: HealthIssue) => issues.push(i)

  // ----- structure -----
  if (stack.cards.length === 0) {
    add({ severity: 'error', code: 'no-cards', message: 'The stack has no cards.' })
  } else if (!stack.cards.some((c) => c.id === stack.startCardId)) {
    add({ severity: 'error', code: 'bad-start-card', message: 'The start card does not exist. Pick one in the Stack inspector.' })
  }

  const cardIds = new Set<string>()
  for (const card of stack.cards) {
    if (cardIds.has(card.id)) {
      add({ severity: 'error', code: 'duplicate-card-id', message: `${cardLabel(card)} shares an id with another card.`, cardId: card.id })
    }
    cardIds.add(card.id)

    if (!(card.background in BACKGROUNDS)) {
      add({ severity: 'error', code: 'bad-background', message: `${cardLabel(card)} uses an unknown background "${card.background}".`, cardId: card.id })
    }

    const ids = new Set<string>()
    const names = new Map<string, Part>()
    for (const part of card.parts) {
      const at = { cardId: card.id, partId: part.id }
      if (ids.has(part.id)) {
        add({ severity: 'error', code: 'duplicate-part-id', message: `${partLabel(card, part)} shares an id with another part.`, ...at })
      }
      ids.add(part.id)

      const key = part.name.toLowerCase()
      if (part.name.trim() === '') {
        add({ severity: 'error', code: 'empty-part-name', message: `${cardLabel(card)} has a ${part.type} with no name.`, ...at })
      } else if (names.has(key)) {
        add({ severity: 'error', code: 'duplicate-part-name', message: `${partLabel(card, part)} has the same name as another part. Scripts cannot tell them apart.`, ...at })
      }
      names.set(key, part)

      if (part.x < 0 || part.y < 0 || part.x + part.w > CANVAS_WIDTH || part.y + part.h > CANVAS_HEIGHT) {
        add({ severity: 'error', code: 'out-of-bounds', message: `${partLabel(card, part)} extends past the ${CANVAS_WIDTH}x${CANVAS_HEIGHT} canvas.`, ...at })
      }
      if (part.type === 'art' && !(part.content in SPRITES)) {
        add({ severity: 'error', code: 'bad-sprite', message: `${partLabel(card, part)} uses an unknown sprite "${part.content}".`, ...at })
      }
    }
  }

  // ----- scripts -----
  const cardsByName = new Set(stack.cards.map((c) => c.name.toLowerCase()))
  const checkScript = (source: string, label: string, at: { cardId: string; partId?: string }) => {
    if (source.trim() === '') return
    const { program, errors } = parse(source)
    for (const e of errors) {
      add({ severity: 'error', code: 'script-error', message: `${label} script, line ${e.line}: ${e.message}`, line: e.line, ...at })
    }
    for (const handler of program.handlers) {
      for (const t of goTargets(handler.body)) {
        if (!cardsByName.has(t.name.toLowerCase()) && !cardIds.has(t.name)) {
          add({ severity: 'error', code: 'bad-go-target', message: `${label} script, line ${t.line}: there is no card "${t.name}" to go to.`, line: t.line, ...at })
        }
      }
    }
  }
  for (const card of stack.cards) {
    checkScript(card.script, cardLabel(card), { cardId: card.id })
    for (const part of card.parts) checkScript(part.script, partLabel(card, part), { cardId: card.id, partId: part.id })
  }

  // ----- warnings -----
  if (stack.blurb.trim() === '') {
    add({ severity: 'warning', code: 'empty-blurb', message: 'The stack has no blurb. It shows in the library.' })
  }

  const nameCounts = new Map<string, number>()
  for (const c of stack.cards) nameCounts.set(c.name.toLowerCase(), (nameCounts.get(c.name.toLowerCase()) ?? 0) + 1)

  for (const card of stack.cards) {
    if (card.parts.length === 0) {
      add({ severity: 'warning', code: 'empty-card', message: `${cardLabel(card)} has no parts.`, cardId: card.id })
    }
    const same = nameCounts.get(card.name.toLowerCase()) ?? 0
    if (same > 1) {
      add({ severity: 'warning', code: 'duplicate-card-name', message: `${cardLabel(card)} shares its name with ${same - 1} other card${same > 2 ? 's' : ''}. "go to card" picks the first.`, cardId: card.id })
    }
    for (const part of card.parts) {
      if (part.type === 'button' && part.visible && part.script.trim() === '') {
        add({ severity: 'warning', code: 'silent-button', message: `${partLabel(card, part)} is visible but has no script, so clicking it does nothing.`, cardId: card.id, partId: part.id })
      }
    }
  }

  const errors = issues.filter((i) => i.severity === 'error').length
  return { issues, errors, warnings: issues.length - errors, checkedAt: now }
}
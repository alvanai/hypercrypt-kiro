import type { Card } from '../../types'
import type { ScriptError } from './lexer'
import type { BinOp, Expr, HandlerName, Program, Stmt, Value } from './parser'

export interface Session {
  cardId: string
  /** Variables, keyed by lowercase name. */
  vars: Record<string, Value>
  /** Field text overrides, keyed by part id. */
  fields: Record<string, string>
  /** Visibility overrides, keyed by part id. */
  visibility: Record<string, boolean>
}

export interface Services {
  cards: readonly { id: string; name: string }[]
  soundExists(name: string): boolean
}

export type Effect =
  | { type: 'go'; cardId: string }
  | { type: 'setField'; partId: string; name: string; value: string }
  | { type: 'setVar'; name: string; value: Value }
  | { type: 'show'; partId: string; name: string }
  | { type: 'hide'; partId: string; name: string }
  | { type: 'answer'; text: string }
  | { type: 'play'; sound: string }

export interface RunResult {
  /** Effects produced before any error, in order. */
  effects: Effect[]
  error: ScriptError | null
}

export function createSession(cardId: string): Session {
  return { cardId, vars: {}, fields: {}, visibility: {} }
}

/** Apply effects to a session, returning a new one. `answer` and `play` are for the UI. */
export function applyEffects(session: Session, effects: readonly Effect[]): Session {
  const s: Session = {
    cardId: session.cardId,
    vars: { ...session.vars },
    fields: { ...session.fields },
    visibility: { ...session.visibility },
  }
  for (const e of effects) {
    if (e.type === 'go') s.cardId = e.cardId
    else if (e.type === 'setVar') s.vars[e.name] = e.value
    else if (e.type === 'setField') s.fields[e.partId] = e.value
    else if (e.type === 'show') s.visibility[e.partId] = true
    else if (e.type === 'hide') s.visibility[e.partId] = false
  }
  return s
}

class Fail extends Error {
  line: number
  constructor(message: string, line: number) {
    super(message)
    this.line = line
  }
}

class Halt extends Error {}

const NUMERIC = /^\s*-?\d+(\.\d+)?\s*$/

function isNumeric(v: Value): boolean {
  return typeof v === 'number' || (typeof v === 'string' && NUMERIC.test(v))
}

function toStr(v: Value): string {
  return String(v)
}

function toNum(v: Value, line: number): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && NUMERIC.test(v)) return Number(v)
  throw new Fail(`Can't use ${typeof v === 'boolean' ? String(v) : `"${v}"`} as a number.`, line)
}

function toBool(v: Value, line: number): boolean {
  if (typeof v === 'boolean') return v
  if (v === 'true') return true
  if (v === 'false') return false
  throw new Fail(`Can't use ${typeof v === 'number' ? v : `"${v}"`} as true or false.`, line)
}

function checkNum(n: number, line: number): number {
  if (!Number.isFinite(n)) throw new Fail('The result is not a finite number.', line)
  return n
}

class Run {
  effects: Effect[] = []
  private vars: Record<string, Value>
  private fields: Record<string, string>
  private it: Value = ''
  private index: number

  constructor(
    private card: Card,
    session: Session,
    private services: Services,
  ) {
    this.vars = { ...session.vars }
    this.fields = { ...session.fields }
    this.index = services.cards.findIndex((c) => c.id === card.id)
  }

  private findPart(name: string, line: number, type?: 'field') {
    const lower = name.toLowerCase()
    const part = this.card.parts.find((p) => p.name.toLowerCase() === lower && (!type || p.type === type))
    if (!part) throw new Fail(`There is no ${type ?? 'part'} named "${name}" on this card.`, line)
    return part
  }

  private name(e: Expr): string {
    return toStr(this.eval(e))
  }

  block(stmts: Stmt[]): void {
    for (const s of stmts) this.stmt(s)
  }

  private stmt(s: Stmt): void {
    switch (s.type) {
      case 'go': {
        const cards = this.services.cards
        let target: string | undefined
        if (s.card) {
          const raw = this.name(s.card)
          const lower = raw.toLowerCase()
          target = (cards.find((c) => c.name.toLowerCase() === lower) ?? cards.find((c) => c.id === raw))?.id
          if (!target) throw new Fail(`There is no card named "${raw}".`, s.line)
        } else if (cards.length > 0) {
          const last = cards.length - 1
          const i = this.index < 0 ? 0 : this.index
          const idx = { next: Math.min(i + 1, last), prev: Math.max(i - 1, 0), first: 0, last }[s.relative!]
          target = cards[idx].id
        }
        if (!target) throw new Fail('There are no cards to go to.', s.line)
        this.effects.push({ type: 'go', cardId: target })
        // Navigation ends the handler; later statements would act on the wrong card.
        throw new Halt()
      }
      case 'put': {
        const value = this.eval(s.value)
        const name = this.name(s.name)
        if (s.target === 'field') {
          const part = this.findPart(name, s.line, 'field')
          const text = toStr(value)
          this.fields[part.id] = text
          this.effects.push({ type: 'setField', partId: part.id, name: part.name, value: text })
        } else {
          this.setVar(name, value)
        }
        this.it = value
        return
      }
      case 'add':
      case 'subtract': {
        const delta = toNum(this.eval(s.value), s.line)
        const name = this.name(s.name)
        const cur = this.vars[name.toLowerCase()]
        const base = cur === undefined || cur === '' ? 0 : toNum(cur, s.line)
        const result = checkNum(s.type === 'add' ? base + delta : base - delta, s.line)
        this.setVar(name, result)
        this.it = result
        return
      }
      case 'show':
      case 'hide': {
        const part = this.findPart(this.name(s.name), s.line)
        this.effects.push({ type: s.type, partId: part.id, name: part.name })
        return
      }
      case 'answer':
        this.effects.push({ type: 'answer', text: toStr(this.eval(s.text)) })
        return
      case 'play': {
        const sound = toStr(this.eval(s.sound))
        if (!this.services.soundExists(sound)) throw new Fail(`Unknown sound "${sound}".`, s.line)
        this.effects.push({ type: 'play', sound })
        return
      }
      case 'if':
        this.block(toBool(this.eval(s.cond), s.line) ? s.thenBody : s.elseBody)
        return
    }
  }

  private setVar(name: string, value: Value) {
    const key = name.toLowerCase()
    this.vars[key] = value
    this.effects.push({ type: 'setVar', name: key, value })
  }

  private eval(e: Expr): Value {
    switch (e.type) {
      case 'lit':
        return e.value
      case 'it':
        return this.it
      case 'var':
        return this.vars[this.name(e.name).toLowerCase()] ?? ''
      case 'field': {
        const part = this.findPart(this.name(e.name), e.line, 'field')
        return this.fields[part.id] ?? part.content
      }
      case 'the':
        if (e.prop === 'card') return this.card.name
        if (e.prop === 'cardnumber') return this.index + 1
        if (e.prop === 'cardcount') return this.services.cards.length
        throw new Fail(`Unknown property "the ${e.prop}". Try card, cardNumber or cardCount.`, e.line)
      case 'unary': {
        const v = this.eval(e.operand)
        return e.op === 'not' ? !toBool(v, e.line) : -toNum(v, e.line)
      }
      case 'bin':
        return this.binary(e.op, e)
    }
  }

  private binary(op: BinOp, e: Extract<Expr, { type: 'bin' }>): Value {
    const line = e.line
    if (op === 'and' || op === 'or') {
      const l = toBool(this.eval(e.left), line)
      if (op === 'and' ? !l : l) return l
      return toBool(this.eval(e.right), line)
    }
    const a = this.eval(e.left)
    const b = this.eval(e.right)
    switch (op) {
      case '&':
        return toStr(a) + toStr(b)
      case '+':
        return checkNum(toNum(a, line) + toNum(b, line), line)
      case '-':
        return checkNum(toNum(a, line) - toNum(b, line), line)
      case '*':
        return checkNum(toNum(a, line) * toNum(b, line), line)
      case '/': {
        const d = toNum(b, line)
        if (d === 0) throw new Fail('Division by zero.', line)
        return checkNum(toNum(a, line) / d, line)
      }
      case 'mod': {
        const d = toNum(b, line)
        if (d === 0) throw new Fail('Division by zero.', line)
        return checkNum(toNum(a, line) % d, line)
      }
      case 'is':
        return this.compare(a, b) === 0
      case 'isnot':
        return this.compare(a, b) !== 0
      case '<':
        return this.compare(a, b) < 0
      case '>':
        return this.compare(a, b) > 0
      case '<=':
        return this.compare(a, b) <= 0
      case '>=':
        return this.compare(a, b) >= 0
    }
  }

  /** Numeric when both sides look numeric, otherwise case-insensitive text. */
  private compare(a: Value, b: Value): number {
    if (isNumeric(a) && isNumeric(b)) return Math.sign(Number(a) - Number(b))
    const x = toStr(a).toLowerCase()
    const y = toStr(b).toLowerCase()
    return x < y ? -1 : x > y ? 1 : 0
  }
}

/**
 * Run the handler `event` from `program` against `card`. Pure: the session is not modified;
 * apply the returned effects with `applyEffects`. A missing handler is not an error.
 */
export function run(
  program: Program,
  event: HandlerName,
  card: Card,
  session: Session,
  services: Services,
): RunResult {
  const handler = program.handlers.find((h) => h.name === event)
  if (!handler) return { effects: [], error: null }
  const r = new Run(card, session, services)
  try {
    r.block(handler.body)
  } catch (e) {
    if (e instanceof Fail) return { effects: r.effects, error: { message: e.message, line: e.line } }
    if (!(e instanceof Halt)) {
      return { effects: r.effects, error: { message: 'The script could not be run.', line: handler.line } }
    }
  }
  return { effects: r.effects, error: null }
}
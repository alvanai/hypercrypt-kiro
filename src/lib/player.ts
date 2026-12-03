import type { Card, Part, Stack } from '../types'
import { applyEffects, createSession, runScript, type HandlerName, type Services, type Session } from './script'
import { SOUNDS } from './sound'

const MAX_REDIRECTS = 8

export interface PlayError {
  message: string
  line: number
  /** Where the script lives, e.g. `button “door”`. */
  where: string
}

export interface PlayState {
  session: Session
  /** Card ids visited before the current card, oldest first. */
  history: string[]
  /** Pending `answer` dialogs. The first is shown. */
  answers: string[]
  /** Sounds requested by the most recent action. */
  sounds: string[]
  error: PlayError | null
}

export type Direction = 'next' | 'prev' | 'first' | 'last'

function services(stack: Stack): Services {
  return { cards: stack.cards, soundExists: (n) => n in SOUNDS }
}

export function findCard(stack: Stack, id: string): Card {
  return stack.cards.find((c) => c.id === id) ?? stack.cards[0]
}

export function currentCard(stack: Stack, state: PlayState): Card {
  return findCard(stack, state.session.cardId)
}

export function isPartVisible(part: Part, session: Session): boolean {
  return session.visibility[part.id] ?? part.visible
}

export function fieldText(part: Part, session: Session): string {
  return session.fields[part.id] ?? part.content
}

/** Run a handler on the working state. Returns the card id a `go` asked for, if any. */
function exec(
  stack: Stack,
  w: PlayState,
  card: Card,
  source: string,
  event: HandlerName,
  where: string,
): string | null {
  if (source.trim() === '') return null
  const res = runScript(source, event, card, w.session, services(stack))
  let target: string | null = null
  for (const e of res.effects) {
    if (e.type === 'answer') w.answers = [...w.answers, e.text]
    else if (e.type === 'play') w.sounds = [...w.sounds, e.sound]
    else if (e.type === 'go') target = e.cardId
  }
  const cardId = w.session.cardId
  w.session = applyEffects(w.session, res.effects)
  w.session = { ...w.session, cardId }
  if (res.error) w.error = { ...res.error, where }
  return target
}

/** Enter a card and run its openCard handler, following `go` redirects. */
function enter(stack: Stack, w: PlayState, cardId: string, depth = 0): void {
  const card = findCard(stack, cardId)
  w.session = { ...w.session, cardId: card.id }
  const where = `card “${card.name}”`
  if (depth > MAX_REDIRECTS) {
    w.error = { message: 'Too many automatic card changes in a row.', line: 1, where }
    return
  }
  const target = exec(stack, w, card, card.script, 'opencard', where)
  if (target && target !== card.id) enter(stack, w, target, depth + 1)
}

function moveTo(stack: Stack, w: PlayState, cardId: string, push: boolean): void {
  const from = w.session.cardId
  if (push && from !== cardId) w.history = [...w.history, from]
  enter(stack, w, cardId)
  // A card that redirected straight back must not leave itself on the history.
  if (w.history.at(-1) === w.session.cardId) w.history = w.history.slice(0, -1)
}

function fresh(state: PlayState): PlayState {
  return { ...state, sounds: [], error: null }
}

export function startPlay(stack: Stack): PlayState {
  const w: PlayState = {
    session: createSession(stack.startCardId),
    history: [],
    answers: [],
    sounds: [],
    error: null,
  }
  enter(stack, w, stack.startCardId)
  return w
}

export function clickPart(stack: Stack, state: PlayState, partId: string): PlayState {
  const card = currentCard(stack, state)
  const part = card.parts.find((p) => p.id === partId)
  if (!part || !isPartVisible(part, state.session)) return state
  const w = fresh(state)
  const target = exec(stack, w, card, part.script, 'click', `${part.type} “${part.name}”`)
  if (target) moveTo(stack, w, target, true)
  return w
}

export function navigate(stack: Stack, state: PlayState, dir: Direction): PlayState {
  const i = Math.max(0, stack.cards.findIndex((c) => c.id === state.session.cardId))
  const last = stack.cards.length - 1
  const idx = { next: Math.min(i + 1, last), prev: Math.max(i - 1, 0), first: 0, last }[dir]
  const target = stack.cards[idx]
  if (target.id === state.session.cardId) return state
  const w = fresh(state)
  moveTo(stack, w, target.id, true)
  return w
}

export function goBack(stack: Stack, state: PlayState): PlayState {
  const prev = state.history.at(-1)
  if (!prev) return state
  const w = fresh(state)
  w.history = w.history.slice(0, -1)
  moveTo(stack, w, prev, false)
  return w
}

export function setFieldText(state: PlayState, partId: string, text: string): PlayState {
  return { ...state, session: { ...state.session, fields: { ...state.session.fields, [partId]: text } } }
}

export function dismissAnswer(state: PlayState): PlayState {
  return { ...state, answers: state.answers.slice(1) }
}
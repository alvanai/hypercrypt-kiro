import type { Card } from '../../types'
import { run, type RunResult, type Services, type Session } from './interpreter'
import { parse } from './parser'
import type { HandlerName } from './parser'

export * from './lexer'
export * from './parser'
export * from './interpreter'

/** Parse `source` and run `event`. Syntax errors are returned as the result's error. */
export function runScript(
  source: string,
  event: HandlerName,
  card: Card,
  session: Session,
  services: Services,
): RunResult {
  const { program, errors } = parse(source)
  if (errors.length > 0) return { effects: [], error: errors[0] }
  return run(program, event, card, session, services)
}
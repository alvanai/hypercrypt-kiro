import { tokenize, type ScriptError, type Token } from './lexer'

export type Value = string | number | boolean

export type BinOp =
  | '&' | '+' | '-' | '*' | '/' | 'mod'
  | 'is' | 'isnot' | '<' | '>' | '<=' | '>='
  | 'and' | 'or'

export type Expr =
  | { type: 'lit'; value: Value; line: number }
  | { type: 'field'; name: Expr; line: number }
  | { type: 'var'; name: Expr; line: number }
  | { type: 'the'; prop: string; line: number }
  | { type: 'it'; line: number }
  | { type: 'bin'; op: BinOp; left: Expr; right: Expr; line: number }
  | { type: 'unary'; op: '-' | 'not'; operand: Expr; line: number }

export type GoTarget = 'next' | 'prev' | 'first' | 'last'

export type Stmt =
  | { type: 'go'; line: number; card?: Expr; relative?: GoTarget }
  | { type: 'put'; line: number; value: Expr; target: 'field' | 'var'; name: Expr }
  | { type: 'add'; line: number; value: Expr; name: Expr }
  | { type: 'subtract'; line: number; value: Expr; name: Expr }
  | { type: 'show'; line: number; name: Expr }
  | { type: 'hide'; line: number; name: Expr }
  | { type: 'answer'; line: number; text: Expr }
  | { type: 'play'; line: number; sound: Expr }
  | { type: 'if'; line: number; cond: Expr; thenBody: Stmt[]; elseBody: Stmt[] }

export type HandlerName = 'click' | 'opencard'

export interface Handler {
  name: HandlerName
  line: number
  body: Stmt[]
}

export interface Program {
  handlers: Handler[]
}

export interface ParseResult {
  program: Program
  errors: ScriptError[]
}

const HANDLERS: Record<string, HandlerName> = { click: 'click', opencard: 'opencard' }
const MAX_DEPTH = 64

class ParseFail extends Error {
  line: number
  constructor(message: string, line: number) {
    super(message)
    this.line = line
  }
}

class Parser {
  private pos = 0
  private depth = 0
  constructor(private toks: Token[]) {}

  private get tok(): Token {
    return this.toks[this.pos]
  }
  private next(): Token {
    const t = this.tok
    if (t.kind !== 'eof') this.pos++
    return t
  }
  private fail(msg: string, t: Token = this.tok): never {
    throw new ParseFail(msg, t.line)
  }
  private isWord(w: string): boolean {
    return this.tok.kind === 'word' && this.tok.text.toLowerCase() === w
  }
  private isOp(o: string): boolean {
    return this.tok.kind === 'op' && this.tok.text === o
  }
  private eatWord(w: string): boolean {
    if (!this.isWord(w)) return false
    this.pos++
    return true
  }
  private expectWord(w: string): Token {
    if (!this.isWord(w)) this.fail(`Expected "${w}"${this.found()}.`)
    return this.next()
  }
  private found(): string {
    const t = this.tok
    return t.kind === 'eof' ? ' but the script ended' : t.kind === 'newline' ? ' but the line ended' : ` but found "${t.text}"`
  }
  private skipNewlines() {
    while (this.tok.kind === 'newline') this.pos++
  }
  private enter(): void {
    if (++this.depth > MAX_DEPTH) this.fail('Script is nested too deeply.')
  }
  private leave(): void {
    this.depth--
  }

  parseProgram(): ParseResult {
    const handlers: Handler[] = []
    const errors: ScriptError[] = []
    for (;;) {
      this.skipNewlines()
      if (this.tok.kind === 'eof') break
      try {
        handlers.push(this.parseHandler())
      } catch (e) {
        if (!(e instanceof ParseFail)) throw e
        errors.push({ message: e.message, line: e.line })
        this.depth = 0
        this.recover()
      }
    }
    return { program: { handlers }, errors }
  }

  /** Skip to the next line that starts with `on`. */
  private recover() {
    if (this.tok.kind !== 'eof') this.pos++
    while (this.tok.kind !== 'eof') {
      const prev = this.toks[this.pos - 1]
      if (prev?.kind === 'newline' && this.isWord('on')) return
      this.pos++
    }
  }

  private parseHandler(): Handler {
    const on = this.expectWord('on')
    const nameTok = this.tok
    if (nameTok.kind !== 'word') this.fail(`Expected a handler name after "on"${this.found()}.`)
    const name = HANDLERS[nameTok.text.toLowerCase()]
    if (!name) this.fail(`Unknown handler "${nameTok.text}". Use click or openCard.`)
    this.next()
    const body = this.parseBlock(['end'])
    this.expectWord('end')
    if (!this.isWord(nameTok.text.toLowerCase())) this.fail(`Expected "end ${nameTok.text}"${this.found()}.`)
    this.next()
    return { name, line: on.line, body }
  }

  /** Parse statements until one of `stops` (not consumed). */
  private parseBlock(stops: string[]): Stmt[] {
    const out: Stmt[] = []
    for (;;) {
      this.skipNewlines()
      if (this.tok.kind === 'eof') this.fail('Script ended before the block was closed.')
      if (this.tok.kind === 'word' && stops.includes(this.tok.text.toLowerCase())) return out
      out.push(this.parseStmt())
    }
  }

  private parseStmt(): Stmt {
    const t = this.tok
    if (t.kind !== 'word') this.fail(`Expected a statement${this.found()}.`)
    const line = t.line
    const kw = t.text.toLowerCase()
    this.next()
    switch (kw) {
      case 'go': {
        if (this.eatWord('to')) {
          this.expectWord('card')
          return { type: 'go', line, card: this.parseExpr() }
        }
        for (const rel of ['next', 'prev', 'first', 'last'] as const) {
          if (this.eatWord(rel)) return { type: 'go', line, relative: rel }
        }
        return this.fail(`Expected "to card", next, prev, first or last${this.found()}.`)
      }
      case 'put': {
        const value = this.parseExpr()
        this.expectWord('into')
        const kind = this.tok
        if (this.eatWord('field')) return { type: 'put', line, value, target: 'field', name: this.parsePrimary() }
        if (this.eatWord('var')) return { type: 'put', line, value, target: 'var', name: this.parsePrimary() }
        return this.fail(`Expected field or var${this.found()}.`, kind)
      }
      case 'add': {
        const value = this.parseExpr()
        this.expectWord('to')
        this.expectWord('var')
        return { type: 'add', line, value, name: this.parsePrimary() }
      }
      case 'subtract': {
        const value = this.parseExpr()
        this.expectWord('from')
        this.expectWord('var')
        return { type: 'subtract', line, value, name: this.parsePrimary() }
      }
      case 'show':
      case 'hide':
        this.expectWord('part')
        return { type: kw, line, name: this.parsePrimary() }
      case 'answer':
        return { type: 'answer', line, text: this.parseExpr() }
      case 'play':
        return { type: 'play', line, sound: this.parseExpr() }
      case 'if': {
        this.enter()
        const cond = this.parseExpr()
        this.expectWord('then')
        const thenBody = this.parseBlock(['else', 'end'])
        let elseBody: Stmt[] = []
        if (this.eatWord('else')) elseBody = this.parseBlock(['end'])
        this.expectWord('end')
        this.expectWord('if')
        this.leave()
        return { type: 'if', line, cond, thenBody, elseBody }
      }
      default:
        return this.fail(`Unknown command "${t.text}".`, t)
    }
  }

  parseExpr(): Expr {
    this.enter()
    const e = this.parseOr()
    this.leave()
    return e
  }

  private bin(op: BinOp, left: Expr, right: Expr, line: number): Expr {
    return { type: 'bin', op, left, right, line }
  }

  private parseOr(): Expr {
    let l = this.parseAnd()
    while (this.isWord('or')) {
      const line = this.next().line
      l = this.bin('or', l, this.parseAnd(), line)
    }
    return l
  }

  private parseAnd(): Expr {
    let l = this.parseNot()
    while (this.isWord('and')) {
      const line = this.next().line
      l = this.bin('and', l, this.parseNot(), line)
    }
    return l
  }

  private parseNot(): Expr {
    if (this.isWord('not')) {
      const line = this.next().line
      this.enter()
      const operand = this.parseNot()
      this.leave()
      return { type: 'unary', op: 'not', operand, line }
    }
    return this.parseComparison()
  }

  private parseComparison(): Expr {
    const l = this.parseConcat()
    const t = this.tok
    if (this.isWord('is')) {
      this.next()
      const op: BinOp = this.eatWord('not') ? 'isnot' : 'is'
      return this.bin(op, l, this.parseConcat(), t.line)
    }
    if (t.kind === 'op' && ['<', '>', '<=', '>='].includes(t.text)) {
      this.next()
      return this.bin(t.text as BinOp, l, this.parseConcat(), t.line)
    }
    return l
  }

  private parseConcat(): Expr {
    let l = this.parseAdd()
    while (this.isOp('&')) {
      const line = this.next().line
      l = this.bin('&', l, this.parseAdd(), line)
    }
    return l
  }

  private parseAdd(): Expr {
    let l = this.parseMul()
    while (this.isOp('+') || this.isOp('-')) {
      const t = this.next()
      l = this.bin(t.text as BinOp, l, this.parseMul(), t.line)
    }
    return l
  }

  private parseMul(): Expr {
    let l = this.parseUnary()
    for (;;) {
      if (this.isOp('*') || this.isOp('/')) {
        const t = this.next()
        l = this.bin(t.text as BinOp, l, this.parseUnary(), t.line)
      } else if (this.isWord('mod')) {
        const t = this.next()
        l = this.bin('mod', l, this.parseUnary(), t.line)
      } else return l
    }
  }

  private parseUnary(): Expr {
    if (this.isOp('-')) {
      const line = this.next().line
      this.enter()
      const operand = this.parseUnary()
      this.leave()
      return { type: 'unary', op: '-', operand, line }
    }
    return this.parsePrimary()
  }

  parsePrimary(): Expr {
    const t = this.tok
    const line = t.line
    if (t.kind === 'string') {
      this.next()
      return { type: 'lit', value: t.text, line }
    }
    if (t.kind === 'number') {
      this.next()
      return { type: 'lit', value: Number(t.text), line }
    }
    if (this.isOp('(')) {
      this.next()
      const e = this.parseExpr()
      if (!this.isOp(')')) this.fail(`Expected ")"${this.found()}.`)
      this.next()
      return e
    }
    if (t.kind === 'word') {
      const w = t.text.toLowerCase()
      if (w === 'true' || w === 'false') {
        this.next()
        return { type: 'lit', value: w === 'true', line }
      }
      if (w === 'it') {
        this.next()
        return { type: 'it', line }
      }
      if (w === 'field' || w === 'var') {
        this.next()
        this.enter()
        const name = this.parsePrimary()
        this.leave()
        return { type: w, name, line }
      }
      if (w === 'the') {
        this.next()
        const p = this.tok
        if (p.kind !== 'word') this.fail(`Expected a property name after "the"${this.found()}.`)
        this.next()
        return { type: 'the', prop: p.text.toLowerCase(), line }
      }
    }
    return this.fail(`Expected a value${this.found()}.`)
  }
}

/** Parse a script. Never throws; syntax problems are returned in `errors`. */
export function parse(source: string): ParseResult {
  const lex = tokenize(source)
  if (lex.errors.length > 0) return { program: { handlers: [] }, errors: lex.errors }
  try {
    return new Parser(lex.tokens).parseProgram()
  } catch (e) {
    if (e instanceof ParseFail) return { program: { handlers: [] }, errors: [{ message: e.message, line: e.line }] }
    return { program: { handlers: [] }, errors: [{ message: 'Script could not be parsed.', line: 1 }] }
  }
}
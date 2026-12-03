export interface ScriptError {
  message: string
  line: number
}

export type TokenKind = 'word' | 'string' | 'number' | 'op' | 'newline' | 'eof'

export interface Token {
  kind: TokenKind
  /** Source text. For words this keeps the original case; strings hold the unquoted text. */
  text: string
  line: number
}

export interface LexResult {
  tokens: Token[]
  errors: ScriptError[]
}

const OPS2 = new Set(['<=', '>='])
const OPS1 = new Set(['&', '+', '-', '*', '/', '(', ')', '<', '>', ','])

const isDigit = (c: string) => c >= '0' && c <= '9'
const isWordStart = (c: string) => /[A-Za-z_]/.test(c)
const isWordChar = (c: string) => /[A-Za-z0-9_]/.test(c)

/** Split source into tokens. Never throws; problems are returned in `errors`. */
export function tokenize(source: string): LexResult {
  const tokens: Token[] = []
  const errors: ScriptError[] = []
  let i = 0
  let line = 1
  const n = source.length

  while (i < n) {
    const c = source[i]
    if (c === '\r') {
      i++
    } else if (c === '\n') {
      tokens.push({ kind: 'newline', text: '\n', line })
      line++
      i++
    } else if (c === ' ' || c === '\t') {
      i++
    } else if (c === '-' && source[i + 1] === '-') {
      while (i < n && source[i] !== '\n') i++
    } else if (c === '"') {
      let j = i + 1
      while (j < n && source[j] !== '"' && source[j] !== '\n') j++
      if (source[j] === '"') {
        tokens.push({ kind: 'string', text: source.slice(i + 1, j), line })
        i = j + 1
      } else {
        errors.push({ message: 'Unterminated string.', line })
        i = j
      }
    } else if (isDigit(c)) {
      let j = i
      while (j < n && isDigit(source[j])) j++
      if (source[j] === '.' && isDigit(source[j + 1] ?? '')) {
        j++
        while (j < n && isDigit(source[j])) j++
      }
      tokens.push({ kind: 'number', text: source.slice(i, j), line })
      i = j
    } else if (isWordStart(c)) {
      let j = i
      while (j < n && isWordChar(source[j])) j++
      tokens.push({ kind: 'word', text: source.slice(i, j), line })
      i = j
    } else if (OPS2.has(source.slice(i, i + 2))) {
      tokens.push({ kind: 'op', text: source.slice(i, i + 2), line })
      i += 2
    } else if (OPS1.has(c)) {
      tokens.push({ kind: 'op', text: c, line })
      i++
    } else {
      errors.push({ message: `Unexpected character "${c}".`, line })
      i++
    }
  }
  tokens.push({ kind: 'eof', text: '', line })
  return { tokens, errors }
}
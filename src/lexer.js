const { TT, KEYWORDS } = require('./token');

// The Lexer turns raw source text into a flat list of tokens.
class Lexer {
  constructor(source) {
    this.src = source;
    this.pos = 0;
    this.line = 1;
    this.tokens = [];
  }

  tokenize() {
    while (!this.atEnd()) {
      this.scanToken();
    }
    this.push(TT.EOF, null);
    return this.tokens;
  }

  atEnd() {
    return this.pos >= this.src.length;
  }

  peek(offset = 0) {
    return this.src[this.pos + offset];
  }

  advance() {
    return this.src[this.pos++];
  }

  push(type, value) {
    this.tokens.push({ type, value, line: this.line });
  }

  error(msg) {
    throw new Error(`Lex error (line ${this.line}): ${msg}`);
  }

  scanToken() {
    const c = this.advance();
    switch (c) {
      case ' ':
      case '\t':
      case '\r':
        return;
      case '\n':
        this.line++;
        return;
      case '#': // comment until end of line
        while (!this.atEnd() && this.peek() !== '\n') this.advance();
        return;
      case '(': return this.push(TT.LPAREN, c);
      case ')': return this.push(TT.RPAREN, c);
      case '{': return this.push(TT.LBRACE, c);
      case '}': return this.push(TT.RBRACE, c);
      case ',': return this.push(TT.COMMA, c);
      case ';': return this.push(TT.SEMICOLON, c);
      case '+': return this.push(TT.PLUS, c);
      case '-': return this.push(TT.MINUS, c);
      case '*': return this.push(TT.STAR, c);
      case '/': return this.push(TT.SLASH, c);
      case '%': return this.push(TT.PERCENT, c);
      case '=': return this.match('=') ? this.push(TT.EQ, '==') : this.push(TT.ASSIGN, '=');
      case '!': return this.match('=') ? this.push(TT.NEQ, '!=') : this.push(TT.BANG, '!');
      case '<': return this.match('=') ? this.push(TT.LTE, '<=') : this.push(TT.LT, '<');
      case '>': return this.match('=') ? this.push(TT.GTE, '>=') : this.push(TT.GT, '>');
      case '"': return this.string();
      default:
        if (this.isDigit(c)) return this.number(c);
        if (this.isAlpha(c)) return this.identifier(c);
        this.error(`unexpected character '${c}'`);
    }
  }

  // consume the next char only if it matches `expected`
  match(expected) {
    if (this.atEnd() || this.peek() !== expected) return false;
    this.pos++;
    return true;
  }

  isDigit(c) {
    return c >= '0' && c <= '9';
  }

  isAlpha(c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_';
  }

  isAlphaNum(c) {
    return this.isAlpha(c) || this.isDigit(c);
  }

  number(first) {
    let text = first;
    while (!this.atEnd() && this.isDigit(this.peek())) text += this.advance();
    if (this.peek() === '.' && this.isDigit(this.peek(1))) {
      text += this.advance(); // consume '.'
      while (!this.atEnd() && this.isDigit(this.peek())) text += this.advance();
    }
    this.push(TT.NUMBER, parseFloat(text));
  }

  string() {
    let text = '';
    while (!this.atEnd() && this.peek() !== '"') {
      let c = this.advance();
      if (c === '\n') this.line++;
      if (c === '\\') {
        const e = this.advance();
        c = e === 'n' ? '\n' : e === 't' ? '\t' : e === '"' ? '"' : e === '\\' ? '\\' : e;
      }
      text += c;
    }
    if (this.atEnd()) this.error('unterminated string');
    this.advance(); // closing quote
    this.push(TT.STRING, text);
  }

  identifier(first) {
    let text = first;
    while (!this.atEnd() && this.isAlphaNum(this.peek())) text += this.advance();
    const kw = KEYWORDS[text];
    this.push(kw || TT.IDENT, text);
  }
}

module.exports = { Lexer };

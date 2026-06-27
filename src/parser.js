const { TT } = require('./token');

// Recursive-descent parser. Turns a token list into an AST.
// Expression grammar (lowest to highest precedence):
//   assignment -> or -> and -> equality -> comparison
//               -> term -> factor -> unary -> call -> primary
class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  // ---- entry point ----
  parse() {
    const statements = [];
    while (!this.atEnd()) statements.push(this.declaration());
    return statements;
  }

  // ---- token helpers ----
  peek(offset = 0) { return this.tokens[this.pos + offset]; }
  previous() { return this.tokens[this.pos - 1]; }
  atEnd() { return this.peek().type === TT.EOF; }
  check(type) { return this.peek().type === type; }
  advance() { if (!this.atEnd()) this.pos++; return this.previous(); }

  match(...types) {
    for (const t of types) {
      if (this.check(t)) { this.advance(); return true; }
    }
    return false;
  }

  consume(type, msg) {
    if (this.check(type)) return this.advance();
    const tok = this.peek();
    throw new Error(`Parse error (line ${tok.line}): ${msg} (got '${tok.value ?? tok.type}')`);
  }

  // ---- statements ----
  declaration() {
    if (this.check(TT.LET)) return this.letDeclaration();
    if (this.check(TT.FN) && this.peek(1).type === TT.IDENT) return this.functionDeclaration();
    return this.statement();
  }

  letDeclaration() {
    this.advance(); // 'let'
    const name = this.consume(TT.IDENT, "expected variable name after 'let'").value;
    this.consume(TT.ASSIGN, "expected '=' in let declaration");
    const value = this.expression();
    this.consume(TT.SEMICOLON, "expected ';' after let declaration");
    return { type: 'Let', name, value };
  }

  functionDeclaration() {
    this.advance(); // 'fn'
    const name = this.consume(TT.IDENT, 'expected function name').value;
    const params = this.parseParams();
    const body = this.block();
    return { type: 'Function', name, params, body };
  }

  parseParams() {
    this.consume(TT.LPAREN, "expected '(' after function name");
    const params = [];
    if (!this.check(TT.RPAREN)) {
      do {
        params.push(this.consume(TT.IDENT, 'expected parameter name').value);
      } while (this.match(TT.COMMA));
    }
    this.consume(TT.RPAREN, "expected ')' after parameters");
    return params;
  }

  statement() {
    if (this.check(TT.IF)) return this.ifStatement();
    if (this.check(TT.WHILE)) return this.whileStatement();
    if (this.check(TT.RETURN)) return this.returnStatement();
    if (this.check(TT.LBRACE)) return { type: 'Block', statements: this.block() };
    return this.expressionStatement();
  }

  block() {
    this.consume(TT.LBRACE, "expected '{'");
    const statements = [];
    while (!this.check(TT.RBRACE) && !this.atEnd()) statements.push(this.declaration());
    this.consume(TT.RBRACE, "expected '}'");
    return statements;
  }

  ifStatement() {
    this.advance(); // 'if'
    this.consume(TT.LPAREN, "expected '(' after 'if'");
    const condition = this.expression();
    this.consume(TT.RPAREN, "expected ')' after condition");
    const thenBranch = this.block();
    let elseBranch = null;
    if (this.match(TT.ELSE)) {
      elseBranch = this.check(TT.IF) ? [this.ifStatement()] : this.block();
    }
    return { type: 'If', condition, thenBranch, elseBranch };
  }

  whileStatement() {
    this.advance(); // 'while'
    this.consume(TT.LPAREN, "expected '(' after 'while'");
    const condition = this.expression();
    this.consume(TT.RPAREN, "expected ')' after condition");
    const body = this.block();
    return { type: 'While', condition, body };
  }

  returnStatement() {
    this.advance(); // 'return'
    let value = null;
    if (!this.check(TT.SEMICOLON)) value = this.expression();
    this.consume(TT.SEMICOLON, "expected ';' after return");
    return { type: 'Return', value };
  }

  expressionStatement() {
    const expression = this.expression();
    this.consume(TT.SEMICOLON, "expected ';' after expression");
    return { type: 'ExpressionStatement', expression };
  }

  // ---- expressions ----
  expression() { return this.assignment(); }

  assignment() {
    const left = this.or();
    if (this.match(TT.ASSIGN)) {
      const value = this.assignment(); // right-associative
      if (left.type === 'Identifier') return { type: 'Assign', name: left.name, value };
      throw new Error('Parse error: invalid assignment target');
    }
    return left;
  }

  or() {
    let left = this.and();
    while (this.match(TT.OR)) {
      left = { type: 'Logical', op: 'or', left, right: this.and() };
    }
    return left;
  }

  and() {
    let left = this.equality();
    while (this.match(TT.AND)) {
      left = { type: 'Logical', op: 'and', left, right: this.equality() };
    }
    return left;
  }

  equality() {
    let left = this.comparison();
    while (this.match(TT.EQ, TT.NEQ)) {
      const op = this.previous().value;
      left = { type: 'Binary', op, left, right: this.comparison() };
    }
    return left;
  }

  comparison() {
    let left = this.term();
    while (this.match(TT.LT, TT.LTE, TT.GT, TT.GTE)) {
      const op = this.previous().value;
      left = { type: 'Binary', op, left, right: this.term() };
    }
    return left;
  }

  term() {
    let left = this.factor();
    while (this.match(TT.PLUS, TT.MINUS)) {
      const op = this.previous().value;
      left = { type: 'Binary', op, left, right: this.factor() };
    }
    return left;
  }

  factor() {
    let left = this.unary();
    while (this.match(TT.STAR, TT.SLASH, TT.PERCENT)) {
      const op = this.previous().value;
      left = { type: 'Binary', op, left, right: this.unary() };
    }
    return left;
  }

  unary() {
    if (this.match(TT.BANG, TT.MINUS)) {
      const op = this.previous().value;
      return { type: 'Unary', op, right: this.unary() };
    }
    return this.call();
  }

  call() {
    let expr = this.primary();
    while (this.match(TT.LPAREN)) {
      const args = [];
      if (!this.check(TT.RPAREN)) {
        do { args.push(this.expression()); } while (this.match(TT.COMMA));
      }
      this.consume(TT.RPAREN, "expected ')' after arguments");
      expr = { type: 'Call', callee: expr, args };
    }
    return expr;
  }

  primary() {
    if (this.match(TT.NUMBER)) return { type: 'Number', value: this.previous().value };
    if (this.match(TT.STRING)) return { type: 'String', value: this.previous().value };
    if (this.match(TT.TRUE)) return { type: 'Bool', value: true };
    if (this.match(TT.FALSE)) return { type: 'Bool', value: false };
    if (this.match(TT.NULL)) return { type: 'Null' };
    if (this.match(TT.IDENT)) return { type: 'Identifier', name: this.previous().value };
    if (this.check(TT.FN)) return this.functionLiteral();
    if (this.match(TT.LPAREN)) {
      const expr = this.expression();
      this.consume(TT.RPAREN, "expected ')' after expression");
      return expr;
    }
    const tok = this.peek();
    throw new Error(`Parse error (line ${tok.line}): unexpected '${tok.value ?? tok.type}'`);
  }

  functionLiteral() {
    this.advance(); // 'fn'
    const params = this.parseParams();
    const body = this.block();
    return { type: 'Function', name: null, params, body };
  }
}

module.exports = { Parser };

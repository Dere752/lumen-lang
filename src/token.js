// Token types for the Lumen language.
const TT = {
  // literals
  NUMBER: 'NUMBER',
  STRING: 'STRING',
  IDENT: 'IDENT',

  // keywords
  LET: 'LET',
  FN: 'FN',
  IF: 'IF',
  ELSE: 'ELSE',
  WHILE: 'WHILE',
  RETURN: 'RETURN',
  TRUE: 'TRUE',
  FALSE: 'FALSE',
  NULL: 'NULL',
  AND: 'AND',
  OR: 'OR',

  // operators
  PLUS: 'PLUS',
  MINUS: 'MINUS',
  STAR: 'STAR',
  SLASH: 'SLASH',
  PERCENT: 'PERCENT',
  ASSIGN: 'ASSIGN',
  EQ: 'EQ',
  NEQ: 'NEQ',
  LT: 'LT',
  LTE: 'LTE',
  GT: 'GT',
  GTE: 'GTE',
  BANG: 'BANG',

  // punctuation
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  LBRACE: 'LBRACE',
  RBRACE: 'RBRACE',
  COMMA: 'COMMA',
  SEMICOLON: 'SEMICOLON',

  EOF: 'EOF',
};

const KEYWORDS = {
  let: TT.LET,
  fn: TT.FN,
  if: TT.IF,
  else: TT.ELSE,
  while: TT.WHILE,
  return: TT.RETURN,
  true: TT.TRUE,
  false: TT.FALSE,
  null: TT.NULL,
  and: TT.AND,
  or: TT.OR,
};

module.exports = { TT, KEYWORDS };

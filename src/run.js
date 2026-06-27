const { Lexer } = require('./lexer');
const { Parser } = require('./parser');
const { Interpreter } = require('./interpreter');

// Lex -> parse -> interpret a source string.
// If `output` is omitted, printed lines are captured and returned as an array
// (handy for tests). Otherwise each printed line is passed to `output`.
function interpret(source, output) {
  const captured = [];
  const sink = output || ((line) => captured.push(line));
  const tokens = new Lexer(source).tokenize();
  const ast = new Parser(tokens).parse();
  new Interpreter(sink).run(ast);
  return captured;
}

module.exports = { interpret };

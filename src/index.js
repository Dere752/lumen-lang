#!/usr/bin/env node
const fs = require('fs');
const readline = require('readline');
const { Lexer } = require('./lexer');
const { Parser } = require('./parser');
const { Interpreter } = require('./interpreter');
const { interpret } = require('./run');

const file = process.argv[2];
if (file) {
  runFile(file);
} else {
  repl();
}

function runFile(path) {
  let source;
  try {
    source = fs.readFileSync(path, 'utf8');
  } catch {
    console.error(`Cannot read file: ${path}`);
    process.exit(1);
  }
  try {
    interpret(source, console.log);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

function repl() {
  console.log('Lumen REPL — type code, or Ctrl+C to exit.');
  const interp = new Interpreter(console.log);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'lumen> ' });
  rl.prompt();
  rl.on('line', (line) => {
    if (line.trim()) {
      try {
        const ast = new Parser(new Lexer(line).tokenize()).parse();
        for (const stmt of ast) {
          if (stmt.type === 'ExpressionStatement') {
            const value = interp.evaluate(stmt.expression);
            if (value !== null && value !== undefined) console.log(interp.stringify(value));
          } else {
            interp.executeIn(stmt, interp.globals);
          }
        }
      } catch (e) {
        console.error(e.message);
      }
    }
    rl.prompt();
  });
  rl.on('close', () => { console.log('bye'); process.exit(0); });
}

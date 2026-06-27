const { test } = require('node:test');
const assert = require('node:assert');
const { interpret } = require('../src/run');

// `interpret(src)` returns the list of printed lines.

test('arithmetic respects operator precedence', () => {
  assert.deepStrictEqual(interpret('print(1 + 2 * 3);'), ['7']);
  assert.deepStrictEqual(interpret('print((1 + 2) * 3);'), ['9']);
  assert.deepStrictEqual(interpret('print(10 % 3);'), ['1']);
});

test('unary minus and not', () => {
  assert.deepStrictEqual(interpret('print(-5 + 2);'), ['-3']);
  assert.deepStrictEqual(interpret('print(!true); print(!false);'), ['false', 'true']);
});

test('string concatenation coerces numbers', () => {
  assert.deepStrictEqual(interpret('print("a" + "b" + str(3));'), ['ab3']);
  assert.deepStrictEqual(interpret('print("n=" + 7);'), ['n=7']);
});

test('comparisons and equality', () => {
  assert.deepStrictEqual(interpret('print(3 > 2); print(2 == 2); print(1 != 1);'), ['true', 'true', 'false']);
});

test('variables and assignment', () => {
  assert.deepStrictEqual(interpret('let x = 5; x = x + 1; print(x);'), ['6']);
});

test('if / else if / else', () => {
  const src = 'let n = 9; if (n % 15 == 0) { print("fb"); } else if (n % 3 == 0) { print("f"); } else { print("x"); }';
  assert.deepStrictEqual(interpret(src), ['f']);
});

test('while loop accumulates', () => {
  assert.deepStrictEqual(interpret('let s = 0; let i = 1; while (i <= 5) { s = s + i; i = i + 1; } print(s);'), ['15']);
});

test('recursion (fibonacci)', () => {
  const src = 'fn fib(n) { if (n < 2) { return n; } return fib(n-1) + fib(n-2); } print(fib(10));';
  assert.deepStrictEqual(interpret(src), ['55']);
});

test('closures capture private state', () => {
  const src = `
    fn makeCounter() {
      let count = 0;
      return fn() { count = count + 1; return count; };
    }
    let next = makeCounter();
    print(next()); print(next());
    let other = makeCounter();
    print(other());
  `;
  assert.deepStrictEqual(interpret(src), ['1', '2', '1']);
});

test('functions are first-class values', () => {
  const src = 'fn apply(f, x) { return f(x); } let sq = fn(x) { return x * x; }; print(apply(sq, 9));';
  assert.deepStrictEqual(interpret(src), ['81']);
});

test('logical operators short-circuit and return operands', () => {
  assert.deepStrictEqual(interpret('print(false and 1); print(true or 2); print(null or "x");'), ['false', 'true', 'x']);
});

test('built-in functions', () => {
  assert.deepStrictEqual(interpret('print(len("hello"));'), ['5']);
  assert.deepStrictEqual(interpret('print(type(3)); print(type("a")); print(type(true)); print(type(null));'), ['number', 'string', 'bool', 'null']);
  assert.deepStrictEqual(interpret('fn f() {} print(type(f));'), ['function']);
  assert.deepStrictEqual(interpret('print(num("42") + 1);'), ['43']);
});

test('runtime errors are thrown', () => {
  assert.throws(() => interpret('print(1 / 0);'), /division by zero/);
  assert.throws(() => interpret('print(missing);'), /undefined variable/);
  assert.throws(() => interpret('print(1 + true);'), /expects numbers or strings/);
});

test('parse errors are thrown', () => {
  assert.throws(() => interpret('let x = ;'), /Parse error/);
  assert.throws(() => interpret('print(1 + );'), /Parse error/);
});

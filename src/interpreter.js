const { Environment } = require('./environment');

// Thrown to unwind the stack when a `return` is executed inside a function.
class ReturnSignal {
  constructor(value) { this.value = value; }
}

// A user-defined function carries its parameter list, body, and the
// environment in which it was defined (this is what makes closures work).
class LumenFunction {
  constructor(declaration, closure) {
    this.declaration = declaration; // { name, params, body }
    this.closure = closure;
  }
  toString() {
    return `<fn ${this.declaration.name || 'anonymous'}>`;
  }
}

class Interpreter {
  constructor(output = console.log) {
    this.globals = new Environment();
    this.output = output;
    this.defineBuiltins();
  }

  defineBuiltins() {
    const native = (name, arity, fn) => this.globals.define(name, { native: true, name, arity, fn });
    native('print', -1, (args) => { this.output(args.map((a) => this.stringify(a)).join(' ')); return null; });
    native('len', 1, (args) => {
      if (typeof args[0] !== 'string') throw new Error("Runtime error: len() expects a string");
      return args[0].length;
    });
    native('str', 1, (args) => this.stringify(args[0]));
    native('num', 1, (args) => {
      const n = Number(args[0]);
      if (Number.isNaN(n)) throw new Error(`Runtime error: cannot convert ${this.stringify(args[0])} to a number`);
      return n;
    });
    native('type', 1, (args) => this.typeName(args[0]));
    native('clock', 0, () => Date.now() / 1000);
  }

  // ---- public entry ----
  run(statements) {
    this.env = this.globals;
    for (const stmt of statements) this.executeIn(stmt, this.globals);
  }

  // The interpreter keeps a "current environment" pointer while executing.
  get env() { return this._env || this.globals; }
  set env(e) { this._env = e; }

  // ---- statements ----
  executeIn(stmt, env) {
    switch (stmt.type) {
      case 'Let':
        return env.define(stmt.name, this.evaluate(stmt.value));
      case 'Function': {
        const fn = new LumenFunction(stmt, env);
        env.define(stmt.name, fn);
        return;
      }
      case 'ExpressionStatement':
        this.evaluate(stmt.expression);
        return;
      case 'Block':
        return this.executeBlock(stmt.statements, new Environment(env));
      case 'If':
        if (this.isTruthy(this.evaluate(stmt.condition))) {
          this.executeBlock(stmt.thenBranch, new Environment(env));
        } else if (stmt.elseBranch) {
          this.executeBlock(stmt.elseBranch, new Environment(env));
        }
        return;
      case 'While':
        while (this.isTruthy(this.evaluate(stmt.condition))) {
          this.executeBlock(stmt.body, new Environment(env));
        }
        return;
      case 'Return': {
        const value = stmt.value ? this.evaluate(stmt.value) : null;
        throw new ReturnSignal(value);
      }
      default:
        throw new Error(`Runtime error: unknown statement '${stmt.type}'`);
    }
  }

  executeBlock(statements, env) {
    const previous = this.env;
    this.env = env;
    try {
      for (const stmt of statements) this.executeIn(stmt, env);
    } finally {
      this.env = previous;
    }
  }

  // ---- expressions ----
  evaluate(expr) {
    switch (expr.type) {
      case 'Number': return expr.value;
      case 'String': return expr.value;
      case 'Bool': return expr.value;
      case 'Null': return null;
      case 'Identifier': return this.env.get(expr.name);
      case 'Assign': {
        const value = this.evaluate(expr.value);
        this.env.assign(expr.name, value);
        return value;
      }
      case 'Function':
        return new LumenFunction(expr, this.env);
      case 'Unary': return this.evalUnary(expr);
      case 'Binary': return this.evalBinary(expr);
      case 'Logical': return this.evalLogical(expr);
      case 'Call': return this.evalCall(expr);
      default:
        throw new Error(`Runtime error: unknown expression '${expr.type}'`);
    }
  }

  evalUnary(expr) {
    const right = this.evaluate(expr.right);
    if (expr.op === '-') {
      this.checkNumber(right, '-');
      return -right;
    }
    if (expr.op === '!') return !this.isTruthy(right);
    throw new Error(`Runtime error: unknown unary operator '${expr.op}'`);
  }

  evalBinary(expr) {
    const a = this.evaluate(expr.left);
    const b = this.evaluate(expr.right);
    switch (expr.op) {
      case '+':
        if (typeof a === 'number' && typeof b === 'number') return a + b;
        if (typeof a === 'string' || typeof b === 'string') return this.stringify(a) + this.stringify(b);
        throw new Error("Runtime error: '+' expects numbers or strings");
      case '-': this.checkNumbers(a, b, '-'); return a - b;
      case '*': this.checkNumbers(a, b, '*'); return a * b;
      case '/': this.checkNumbers(a, b, '/'); if (b === 0) throw new Error('Runtime error: division by zero'); return a / b;
      case '%': this.checkNumbers(a, b, '%'); if (b === 0) throw new Error('Runtime error: modulo by zero'); return a % b;
      case '==': return this.isEqual(a, b);
      case '!=': return !this.isEqual(a, b);
      case '<': this.checkComparable(a, b); return a < b;
      case '<=': this.checkComparable(a, b); return a <= b;
      case '>': this.checkComparable(a, b); return a > b;
      case '>=': this.checkComparable(a, b); return a >= b;
      default:
        throw new Error(`Runtime error: unknown operator '${expr.op}'`);
    }
  }

  evalLogical(expr) {
    const left = this.evaluate(expr.left);
    if (expr.op === 'or') return this.isTruthy(left) ? left : this.evaluate(expr.right);
    // 'and'
    return this.isTruthy(left) ? this.evaluate(expr.right) : left;
  }

  evalCall(expr) {
    const callee = this.evaluate(expr.callee);
    const args = expr.args.map((a) => this.evaluate(a));

    if (callee && callee.native) {
      if (callee.arity >= 0 && args.length !== callee.arity) {
        throw new Error(`Runtime error: ${callee.name}() expects ${callee.arity} argument(s), got ${args.length}`);
      }
      return callee.fn(args);
    }

    if (callee instanceof LumenFunction) {
      const { params, body, name } = callee.declaration;
      if (args.length !== params.length) {
        throw new Error(`Runtime error: ${name || 'fn'}() expects ${params.length} argument(s), got ${args.length}`);
      }
      const env = new Environment(callee.closure);
      params.forEach((p, i) => env.define(p, args[i]));
      try {
        this.executeBlock(body, env);
      } catch (e) {
        if (e instanceof ReturnSignal) return e.value;
        throw e;
      }
      return null;
    }

    throw new Error(`Runtime error: '${this.stringify(callee)}' is not callable`);
  }

  // ---- helpers ----
  isTruthy(v) { return v !== false && v !== null; }

  isEqual(a, b) {
    if (a === null && b === null) return true;
    return a === b;
  }

  checkNumber(v, op) {
    if (typeof v !== 'number') throw new Error(`Runtime error: operator '${op}' expects a number`);
  }

  checkNumbers(a, b, op) {
    this.checkNumber(a, op);
    this.checkNumber(b, op);
  }

  checkComparable(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return;
    if (typeof a === 'string' && typeof b === 'string') return;
    throw new Error('Runtime error: comparison expects two numbers or two strings');
  }

  typeName(v) {
    if (v === null) return 'null';
    if (typeof v === 'number') return 'number';
    if (typeof v === 'string') return 'string';
    if (typeof v === 'boolean') return 'bool';
    if (v instanceof LumenFunction || (v && v.native)) return 'function';
    return 'unknown';
  }

  stringify(v) {
    if (v === null) return 'null';
    if (v === true) return 'true';
    if (v === false) return 'false';
    if (typeof v === 'number') return String(v);
    if (typeof v === 'string') return v;
    if (v instanceof LumenFunction) return v.toString();
    if (v && v.native) return `<native fn ${v.name}>`;
    return String(v);
  }
}

module.exports = { Interpreter, LumenFunction, ReturnSignal };

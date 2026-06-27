// A lexical scope: a set of variable bindings plus an optional enclosing
// scope. Closures keep a reference to the environment where they were defined.
class Environment {
  constructor(enclosing = null) {
    this.values = new Map();
    this.enclosing = enclosing;
  }

  define(name, value) {
    this.values.set(name, value);
  }

  get(name) {
    if (this.values.has(name)) return this.values.get(name);
    if (this.enclosing) return this.enclosing.get(name);
    throw new Error(`Runtime error: undefined variable '${name}'`);
  }

  assign(name, value) {
    if (this.values.has(name)) { this.values.set(name, value); return; }
    if (this.enclosing) return this.enclosing.assign(name, value);
    throw new Error(`Runtime error: cannot assign to undefined variable '${name}'`);
  }
}

module.exports = { Environment };

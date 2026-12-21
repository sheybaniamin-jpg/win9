// ============================================================
// BEHAVIOR TREE — composable BT nodes for enemy AI.
// Nodes: Sequence, Selector, Condition, Action, Inverter,
// Succeeder, RepeatUntilFail, Cooldown, RandomSelector.
// Each node.tick(agent, dt) -> 'success' | 'failure' | 'running'
// ============================================================

export class BTNode {
  tick(agent, dt) { return 'failure'; }
  reset() {}
}

export class Sequence extends BTNode {
  constructor(...children) { super(); this.children = children; this.runningIndex = -1; }
  tick(agent, dt) {
    const start = this.runningIndex >= 0 ? this.runningIndex : 0;
    for (let i = start; i < this.children.length; i++) {
      const r = this.children[i].tick(agent, dt);
      if (r === 'running') { this.runningIndex = i; return 'running'; }
      if (r === 'failure') { this.runningIndex = -1; return 'failure'; }
    }
    this.runningIndex = -1;
    return 'success';
  }
  reset() { this.runningIndex = -1; for (const c of this.children) c.reset(); }
}

export class Selector extends BTNode {
  constructor(...children) { super(); this.children = children; this.runningIndex = -1; }
  tick(agent, dt) {
    const start = this.runningIndex >= 0 ? this.runningIndex : 0;
    for (let i = start; i < this.children.length; i++) {
      const r = this.children[i].tick(agent, dt);
      if (r === 'running') { this.runningIndex = i; return 'running'; }
      if (r === 'success') { this.runningIndex = -1; return 'success'; }
    }
    this.runningIndex = -1;
    return 'failure';
  }
  reset() { this.runningIndex = -1; for (const c of this.children) c.reset(); }
}

export class Condition extends BTNode {
  constructor(fn) { super(); this.fn = fn; }
  tick(agent, dt) { return this.fn(agent, dt) ? 'success' : 'failure'; }
}

export class Action extends BTNode {
  constructor(fn) { super(); this.fn = fn; }
  tick(agent, dt) { return this.fn(agent, dt); }
}

export class Inverter extends BTNode {
  constructor(child) { super(); this.child = child; }
  tick(agent, dt) {
    const r = this.child.tick(agent, dt);
    return r === 'success' ? 'failure' : r === 'failure' ? 'success' : 'running';
  }
  reset() { this.child.reset(); }
}

export class Succeeder extends BTNode {
  constructor(child) { super(); this.child = child; }
  tick(agent, dt) { this.child.tick(agent, dt); return 'success'; }
  reset() { this.child.reset(); }
}

export class RepeatUntilFail extends BTNode {
  constructor(child) { super(); this.child = child; }
  tick(agent, dt) {
    const r = this.child.tick(agent, dt);
    if (r === 'failure') { this.child.reset(); return 'success'; }
    return 'running';
  }
  reset() { this.child.reset(); }
}

// Only allows child to run once every `seconds`
export class Cooldown extends BTNode {
  constructor(seconds, child) { super(); this.child = child; this.period = seconds; this.t = 0; }
  tick(agent, dt) {
    this.t -= dt;
    if (this.t > 0) return 'failure';
    const r = this.child.tick(agent, dt);
    if (r !== 'running') { this.t = this.period; this.child.reset(); }
    return r;
  }
  reset() { this.t = 0; this.child.reset(); }
}

// Picks a random child each evaluation cycle
export class RandomSelector extends BTNode {
  constructor(...children) { super(); this.children = children; this.choice = -1; }
  tick(agent, dt) {
    if (this.choice < 0) this.choice = Math.floor(Math.random() * this.children.length);
    const r = this.children[this.choice].tick(agent, dt);
    if (r !== 'running') this.choice = -1;
    return r;
  }
  reset() { this.choice = -1; for (const c of this.children) c.reset(); }
}

// Keeps memory of which child ran (mem selector) — skips re-testing guards while running
export class MemSelector extends Selector {}

"use strict";

const assert = require("node:assert/strict");
const { create, step, view } = require("./model.js");

const start = create();
const initial = view(start);
const statuses = ["running", "review", "input", "failed", "stopped", "done"];
const find = status => initial.find(t => t.status === status).id;
const get = (state, id) => view(state).find(t => t.id === id);

function check(state) {
  const rows = view(state);
  assert.equal(rows.length, 9);
  assert.equal(new Set(rows.map(t => t.id)).size, rows.length);
  for (const t of rows) {
    assert.ok(t.title && t.agent && Array.isArray(t.events));
    assert.ok(Number.isInteger(t.round) && t.round >= 1);
    assert.equal(t.reviewed, t.status === "done");
    if (state.online) {
      assert.ok(statuses.includes(t.status));
      assert.ok(Number.isInteger(t.progress) && t.progress >= 0 && t.progress <= 100);
    } else {
      assert.equal(t.status, "unknown");
      assert.equal(t.progress, null);
    }
  }
}

function apply(state, action, id) {
  const before = structuredClone(state);
  const next = step(state, action, id);
  assert.deepEqual(state, before, "操作不能改写旧快照");
  check(next);
  return next;
}

assert.equal(start.online, true);
assert.equal(start.tick, 0);
assert.deepEqual(create(), start);
assert.deepEqual(new Set(initial.map(t => t.status)), new Set(statuses));
assert.ok(new Set(initial.map(t => t.agent)).size >= 3);
assert.notEqual(view(start), initial);
check(start);

// 每种操作只改变目标任务。新一轮不能继承上一轮的复核结果。
const transitions = [
  ["running", "finish", "review"], ["running", "stop", "stopped"],
  ["input", "reply", "running"], ["review", "review", "done"],
  ["done", "undo", "review"], ["done", "restart", "running"],
  ["failed", "restart", "running"], ["stopped", "restart", "running"]
];
for (const [from, action, to] of transitions) {
  const id = find(from);
  const next = apply(start, action, id);
  assert.equal(get(next, id).status, to);
  assert.equal(get(next, id).round, get(start, id).round + Number(action === "restart"));
  const others = t => t.id !== id;
  assert.deepEqual(view(next).filter(others), initial.filter(others));
}

const id = find("review");
let state = start;
for (let i = 0; i < 3; i++) {
  state = apply(state, "review", id);
  assert.equal(get(state, id).reviewed, true);
  state = apply(state, "restart", id);
  assert.equal(get(state, id).reviewed, false);
  state = apply(state, "finish", id);
  assert.equal(get(state, id).status, "review");
  assert.equal(get(state, id).round, get(start, id).round + i + 1);
}

// 失去更新后，不把缓存进度当作当前状态，也不接受改变任务的操作。
const offline = apply(state, "toggle");
assert.equal(offline.online, false);
for (const [from, action] of transitions) {
  assert.deepEqual(apply(offline, action, find(from)), offline);
}
assert.deepEqual(apply(offline, "advance"), offline);
const restored = apply(offline, "toggle");
assert.equal(restored.online, true);
assert.deepEqual(view(restored), view(state));

assert.deepEqual(apply(start, "review", find("running")), start);
assert.deepEqual(apply(start, "finish", "missing-task"), start);
assert.deepEqual(apply(start, "invalid", id), start);

// 推进模拟时间只让运行中的任务前进，完成后停在待复核。
let clock = start;
for (let i = 0; i < 100 && view(clock).some(t => t.status === "running"); i++) {
  const next = apply(clock, "advance");
  assert.equal(next.tick, clock.tick + 1);
  clock = next;
}
for (const t of initial) {
  const after = get(clock, t.id);
  if (t.status === "running") assert.equal(after.status, "review");
  else assert.deepEqual(after, t);
}
console.log("通过任务状态切换、逐轮复核、断联恢复、快照隔离和模拟时间检查。");

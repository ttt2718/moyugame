import assert from 'node:assert/strict'
import { candidates, nextStep, solve } from '../engine.js'

const empty = Array(81).fill(0)
const puzzle = Array.from('530070000600195000098000060800060003400803001700020006060000280000419005000080079', Number)
const answer = Array.from('534678912672195348198342567859761423426853791713924856961537284287419635345286179', Number)
const b = d => 1 << (d - 1)
assert.deepEqual(solve(puzzle), {count: 1, solution: answer})
assert.deepEqual(solve(answer), {count: 1, solution: answer})
assert.equal(solve(empty).count, 2)
assert.equal(solve(puzzle.with(2, 1)).count, 0) // no direct conflict, but unsatisfiable
for (const bad of [puzzle.with(2, 3), [10, ...empty.slice(1)], empty.slice(1)]) {
  assert.deepEqual(solve(bad), {count: 0, solution: null})
}
assert.equal(candidates(puzzle)[0], 0)
assert.equal(candidates(puzzle)[2], b(1) | b(2) | b(4))
assert.deepEqual(nextStep(puzzle).place, [40, 5])
assert.equal(nextStep(answer), null)
assert.equal(nextStep(empty), null)

function example(technique, set) {
  const m = candidates(empty)
  set(m)
  const old = m.slice()
  const hint = nextStep(empty, m)
  assert.deepEqual(m, old)
  assert.equal(hint?.technique, technique)
  assert.ok(hint.lead && hint.detail && hint.focus.length)
  for (const [i, d] of hint.remove || [hint.place]) assert.ok(m[i] & b(d))
  return hint
}
const unique = example('唯一位置', m => {
  for (let i = 0; i < 8; ++i) m[i] &= ~b(9)
})
assert.deepEqual(unique.place, [8, 9])
const lock = example('区块排除', m => {
  for (let i = 2; i < 9; ++i) m[i] &= ~b(7)
})
assert.deepEqual(lock.remove, [9, 10, 11, 18, 19, 20].map(i => [i, 7]))

for (let n = 2; n <= 4; ++n) {
  const name = ['', '', '数对', '三数组', '四数组'][n]
  const selected = [0, 3, 6, 8].slice(0, n)
  const vals = (1 << n) - 1
  const naked = example('显性' + name, m => {
    for (const i of selected) m[i] = vals
  })
  const hidden = example('隐性' + name, m => {
    for (let i = 0; i < 9; ++i) if (!selected.includes(i)) m[i] &= ~vals
  })
  for (const step of [naked, hidden]) {
    assert.deepEqual(step.focus, selected)
    assert.equal(step.remove.length, n * (9 - n))
    for (const [i, d] of step.remove) {
      assert.equal(selected.includes(i), step === hidden)
      assert.equal(d <= n, step === naked)
    }
  }
}

for (const n of [2, 3]) for (const vertical of [false, true]) {
  const cell = (i, j) => vertical ? 9 * j + i : 9 * i + j
  const step = example(n === 2 ? 'X-Wing' : '剑鱼', m => {
    for (let i = 0; i < n; ++i) for (let j = 0; j < 9; ++j) {
      if (j !== 3 * i && j !== 3 * ((i + 1) % n)) m[cell(3 * i, j)] &= ~b(4)
    }
  })
  assert.equal(step.remove.length, (9 - n) * n)
  assert.ok(step.remove.some(([i, d]) => i === cell(1, 0) && d === 4))
}

const xy = example('XY-Wing', m => {
  m[0] = b(1) | b(2)
  m[3] = b(1) | b(3)
  m[27] = b(2) | b(3)
})
assert.deepEqual(xy.remove, [[30, 3]])
const xyz = example('XYZ-Wing', m => {
  m[0] = b(1) | b(2) | b(3)
  m[1] = b(1) | b(3)
  m[27] = b(2) | b(3)
})
assert.deepEqual(xyz.remove, [[9, 3], [18, 3]])

// A partially erased complete grid must keep at least that solution. Test both
// unique and ambiguous boards, including intermediate elimination steps.
let seed = 27
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
for (let k = 0; k < 128; k++) {
  const board = answer.map(d => random() < 0.18 + 0.005 * k ? d : 0)
  const solved = solve(board)
  assert.ok(solved.count > 0)
  if (solved.count === 1) assert.deepEqual(solved.solution, answer)
  let masks = candidates(board)
  for (let t = 0; ; t++) {
    assert.ok(t < 729)
    const hint = nextStep(board, masks)
    if (!hint) break
    if (hint.place) {
      const [i, d] = hint.place
      assert.equal(answer[i], d)
      assert.equal(board[i], 0)
      board[i] = d
      masks = candidates(board).map((m, j) => m & masks[j])
    } else {
      assert.ok(hint.remove.length > 0)
      for (const [i, d] of hint.remove) {
        assert.notEqual(answer[i], d)
        assert.ok(masks[i] & b(d))
        masks[i] &= ~b(d)
      }
    }
  }
}
console.log('Passed solver, candidate, technique and 128 grid checks.')

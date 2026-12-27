import assert from 'node:assert/strict'
import { puzzles } from '../puzzles.js'
import { parseGrid, checkGrid } from '../import.js'
import { solve } from '../engine.js'
import {
  applyHint, bit, digits, fresh, hintFor, input, legal, toggleAuto, undo, valid, visible
} from '../game.js'

function reload(s, grid) {
  const saved = JSON.parse(JSON.stringify(s))
  assert.ok(valid(saved, grid))
  return saved
}

// Use a blank board here to isolate the effect of each of the three peer rules.
const blank = '0'.repeat(81)
const peers = [4, 36, 10] // same row, same column, same box as r1c1
for (const auto of [false, true]) {
  let s = fresh(blank)
  s.pencil = true
  if (auto) toggleAuto(s)
  for (const i of [0, ...peers, 40]) {
    s.selected = i
    if (!auto) input(s, blank, 7)
    input(s, blank, 3)
    assert.equal(Boolean(visible(s)[i] & bit(3)), !auto)
    assert.ok(visible(s)[i] & bit(7))
  }
  s.selected = 0
  const notes = visible(s)
  input(s, blank, 0)
  assert.equal(visible(s)[0], 0)
  s = reload(s, blank)
  undo(s)
  assert.deepEqual(visible(s), notes)
  input(s, blank, 7)
  assert.equal(visible(s)[0] & bit(7), 0)
  undo(s)
  s.pencil = false
  input(s, blank, 7)
  assert.equal(visible(s)[0], 0)
  for (const i of peers) assert.equal(visible(s)[i] & bit(7), 0)
  assert.ok(visible(s)[40] & bit(7))
  s.pencil = true
  assert.ok(input(s, blank, 5)) // cannot draw on a filled cell
  s.selected = peers[0]
  assert.ok(input(s, blank, 7)) // cannot mark a digit already in this row
  s.selected = 0
  input(s, blank, 0)
  for (const i of peers) assert.ok(visible(s)[i] & bit(7))
  s = reload(s, blank)
  undo(s)
  assert.equal(s.values[0], 7)
  undo(s)
  assert.deepEqual(visible(s), notes)
  toggleAuto(s)
  assert.equal(s.auto, !auto)
  undo(s)
  assert.deepEqual(visible(s), notes)
}

const grid = puzzles[0].grid
const {solution} = checkGrid(grid)
{
  const s = fresh(grid)
  assert.equal(grid[s.selected], '0')
  s.selected = grid.search(/[1-9]/)
  assert.ok(input(s, grid, 0))
  assert.ok(input(s, grid, 1))
  assert.equal(s.history.length, 0)
  assert.equal(valid({...s, values: s.values.with(s.selected, 0)}, grid), false)
  assert.equal(valid({...s, selected: -1}, grid), false)
  assert.equal(valid({...s, notes: s.notes.with(0, 512)}, grid), false)
}

// Both a wrong but locally legal answer and a direct duplicate must be corrected
// before any deduction. Cell zero checks the clear: 0 case specifically.
assert.equal(grid[0], '0')
const wrong = digits.find(d => (legal(fresh(grid))[0] & bit(d)) && d !== solution[0])
assert.ok(wrong)
for (const d of [wrong, Number(grid[1])]) {
  let s = fresh(grid)
  s.selected = 0
  input(s, grid, d)
  s = reload(s, grid)
  const correction = hintFor(s, solution)
  assert.equal(correction.clear, 0)
  applyHint(s, correction)
  assert.equal(s.values[0], 0)
  undo(s)
  assert.equal(s.values[0], d)
  undo(s)
  assert.deepEqual(s.values, Array.from(grid, Number))
}

// Intentionally leave just one incorrect pencil digit in the first empty cell.
// A deduction must be exactly the same as on the clean board.
{
  let s = fresh(grid)
  const clean = hintFor(s, solution)
  s.selected = 0
  s.pencil = true
  input(s, grid, wrong)
  assert.equal(visible(s)[0], bit(wrong))
  assert.deepEqual(hintFor(s, solution), clean)
  toggleAuto(s)
  assert.deepEqual(visible(s), legal(s))
  for (const d of digits) if (d !== wrong && (legal(s)[0] & bit(d))) input(s, grid, d)
  s = reload(s, grid)
  assert.equal(visible(s)[0], bit(wrong))
  assert.ok(legal(s)[0] & bit(solution[0]))
  assert.deepEqual(hintFor(s, solution), clean)
  toggleAuto(s)
  assert.equal(visible(s)[0], bit(wrong))
}

function play(grid, imported = false) {
  const {solution} = checkGrid(grid)
  let s = fresh(grid)
  s.elapsed = 117
  s.pencil = true
  let fallback = 0, steps = 0
  while (s.values.includes(0)) {
    const h = hintFor(s, solution)
    assert.ok(h?.focus.length && h.lead && h.detail)
    assert.equal(h.clear, undefined)
    assert.ok(++steps < 250)
    const before = legal(s)
    if (h.place) {
      const [i, d] = h.place
      assert.ok(before[i] & bit(d))
      assert.equal(d, solution[i])
    } else {
      assert.ok(h.remove?.length)
      for (const [i, d] of h.remove) {
        assert.ok(before[i] & bit(d))
        assert.notEqual(d, solution[i])
        if (h.technique === '反证排除') {
          assert.ok(imported)
          assert.equal(solve(s.values.with(i, d)).count, 0)
          fallback++
        }
      }
    }
    applyHint(s, h)
    s = reload(s, grid)
    assert.equal(s.history.length, steps)
    assert.equal(s.elapsed, 117)
    assert.equal(s.pencil, true)
    if (h.place) {
      assert.equal(s.values[h.place[0]], h.place[1])
    } else {
      assert.equal(s.auto, true)
      const after = legal(s)
      for (const [i, d] of h.remove) {
        assert.equal(after[i] & bit(d), 0)
        assert.ok(after[i] & bit(solution[i]))
      }
    }
  }
  assert.deepEqual(s.values, solution)
  assert.equal(hintFor(s, solution), null)
  if (imported) assert.ok(fallback > 0)
  // The complete history, including eliminations across multiple cells, must
  // still be reversible after reloading the finished game.
  while (s.history.length) undo(s)
  assert.deepEqual(s, {...fresh(grid), elapsed: 117, pencil: true})
  return {steps, fallback}
}

assert.equal(puzzles.length, 150)
let steps = 0
for (const {grid} of puzzles) steps += play(grid).steps

// A hand-edited 21-clue puzzle outside the shipped collection.
const hard = parseGrid([
  '8........', '..36.....', '.7..9.2..',
  '.5...7...', '....4.7..', '...1..53.',
  '..1....68', '..85...1.', '.9....4..'
].join('\n'))
const result = play(hard, true)
console.log('Game tests passed', {puzzles: puzzles.length, steps, importedProofs: result.fallback})

// If the user already made a verifiable deletion, continue at the next proof.
{
  const p=puzzles[80]
  const a=solve(p.grid).solution
  const s=fresh(p.grid)
  for(let i=0;i<2;i++) applyHint(s,hintFor(s,a))
  toggleAuto(s)
  const h=hintFor(s,a)
  assert.equal(h.technique,'区块排除')
  for(const [i,d] of h.remove) s.hidden[i]|=bit(d)
  const next=hintFor(s,a)
  assert.deepEqual(next.known,h.remove)
  assert.equal(next.technique,'显性数对')
  const before=structuredClone(s)
  applyHint(s,next)
  undo(s)
  assert.deepEqual(s,before)
  assert.equal(valid({...s,history:[null]},p.grid),false)
  assert.equal(valid({...s,history:[{auto:true,selected:0,diff:[[9,40,2]]}]},p.grid),false)
}

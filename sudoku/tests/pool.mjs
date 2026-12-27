import assert from 'node:assert/strict'
import { puzzles } from '../puzzles.js'
import { candidates, nextStep, solve } from '../engine.js'

// Separate from engine.js: count completions using a cell-only search and
// own row, column and box constraints. Stop as soon as uniqueness fails.
function completions(grid) {
  const rows = Array(9).fill(0), cols = rows.slice(), boxes = rows.slice()
  const cells = []
  let count = 0
  grid.forEach((value, i) => {
    const r = Math.floor(i / 9), c = i % 9, b = 3 * Math.floor(r / 3) + Math.floor(c / 3)
    if (value) {
      const bit = 1 << (value - 1)
      assert.equal((rows[r] | cols[c] | boxes[b]) & bit, 0)
      rows[r] |= bit
      cols[c] |= bit
      boxes[b] |= bit
    } else cells.push({ r, c, b })
  })
  function search(start) {
    if (start === cells.length) { count++; return }
    let best, mask, size = 10
    for (let k = start; k < cells.length; ++k) {
      const { r, c, b } = cells[k]
      const possible = 511 ^ (rows[r] | cols[c] | boxes[b])
      if (!possible) return
      let n = 0
      for (let bits = possible; bits; bits &= bits - 1) ++n
      if (n < size) {
        best = k
        mask = possible
        size = n
        if (size === 1) break
      }
    }
    const chosen = cells[best]
    const { r, c, b } = chosen
    cells[best] = cells[start]
    cells[start] = chosen
    for (; mask && count < 2; mask &= mask - 1) {
      const bit = mask & -mask
      rows[r] |= bit
      cols[c] |= bit
      boxes[b] |= bit
      search(start + 1)
      rows[r] ^= bit
      cols[c] ^= bit
      boxes[b] ^= bit
    }
    cells[start] = cells[best]
    cells[best] = chosen
  }
  search(0)
  return count
}

function replay(grid) {
  const board = Array.from(grid, Number)
  assert.equal(completions(board), 1, grid)
  const { count, solution } = solve(board)
  assert.equal(count, 1, grid)
  let masks = candidates(board)
  const used = new Set()
  while (board.includes(0)) {
    const step = nextStep(board, masks)
    assert.ok(step, 'No logical step for ' + grid)
    used.add(step.technique)
    if (step.place) {
      const [i, d] = step.place
      assert.equal(board[i], 0)
      assert.equal(solution[i], d)
      assert.ok(masks[i] & (1 << (d - 1)))
      board[i] = d
      masks = candidates(board).map((mask, j) => mask & masks[j])
    } else {
      assert.ok(step.remove.length)
      for (const [i, d] of step.remove) {
        const bit = 1 << (d - 1)
        assert.ok(masks[i] & bit)
        assert.notEqual(solution[i], d)
        masks[i] &= ~bit
      }
    }
  }
  assert.deepEqual(board, solution)
  return used
}

function rating(t) {
  if (t.has('剑鱼') || t.has('XYZ-Wing') || (t.has('X-Wing') && t.has('XY-Wing'))) return '大师'
  if (t.has('X-Wing') || t.has('XY-Wing')) return '专家'
  if (Array.from(t).some(name => /^(隐性|显性)(数对|三数组|四数组)$/.test(name))) return '困难'
  return '低于题库标准'
}

const tally = {}
const layouts = new Set()
for (const { grid, level } of puzzles) {
  assert.match(grid, /^[0-9]{81}$/)
  const layout = grid.replace(/[1-9]/g, '1')
  assert.ok(!layouts.has(layout), 'Duplicate clue pattern')
  layouts.add(layout)
  assert.equal(layout, Array.from(layout).reverse().join(''), 'Asymmetric clues')
  const techniques = replay(grid)
  const advanced = [...techniques].filter(t => !['唯一候选', '唯一位置', '区块排除'].includes(t))
  assert.ok(advanced.length >= 2, 'Too few distinct advanced techniques in ' + grid)
  assert.equal(rating(techniques), level, grid)
  tally[level] = (tally[level] || 0) + 1
}
assert.deepEqual(tally, { 困难: 50, 专家: 50, 大师: 50 })
console.log('Unique solutions and logical replays verified', tally)

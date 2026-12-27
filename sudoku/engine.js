// Standard 9 × 9 Sudoku. Cells are zero-based in reading order.
// Bit 0 represents digit 1. A filled cell has no candidates.
const ALL = 511
const nine = Array.from({length: 9}, (_, i) => i)
const cells = Array.from({length: 81}, (_, i) => i)
const row = i => Math.floor(i / 9)
const col = i => i % 9
const box = i => Math.floor(i / 27) * 3 + Math.floor(col(i) / 3)
const bit = d => 1 << (d - 1)
const digit = b => 32 - Math.clz32(b)
const bits = Array.from({length: 512}, (_, m) => nine.map(i => 1 << i).filter(b => m & b))
const rows = nine.map(r => nine.map(c => r * 9 + c))
const cols = nine.map(c => nine.map(r => r * 9 + c))
const boxes = nine.map(b => nine.map(t => 27 * Math.floor(b / 3) + 3 * (b % 3) + 9 * Math.floor(t / 3) + t % 3))
const units = [...boxes, ...rows, ...cols]
const peers = cells.map(i => [...new Set([...boxes[box(i)], ...rows[row(i)], ...cols[col(i)]])].filter(j => j !== i))

export function candidates(board) {
  const used = new Uint16Array(27)
  for (const i of cells) if (+board[i]) {
    const b = bit(board[i])
    used[box(i)] |= b
    used[9 + row(i)] |= b
    used[18 + col(i)] |= b
  }
  return cells.map(i => +board[i] ? 0 : ALL & ~(used[box(i)] | used[9 + row(i)] | used[18 + col(i)]))
}

// Stop at two completions. Branch on the tightest cell or unit/digit constraint.
export function solve(board) {
  const result = {count: 0, solution: null}
  if (board?.length !== 81) return result
  const values = Array.from(board, Number)
  const used = new Uint16Array(27)
  const masks = new Uint16Array(81)
  for (const i of cells) {
    const d = values[i]
    if (!Number.isInteger(d) || d < 0 || d > 9) return result
    if (!d) continue
    const b = bit(d)
    if ((used[box(i)] | used[9 + row(i)] | used[18 + col(i)]) & b) return result
    used[box(i)] |= b
    used[9 + row(i)] |= b
    used[18 + col(i)] |= b
  }
  function tryValue(i, b) {
    const a = box(i), r = 9 + row(i), c = 18 + col(i)
    values[i] = digit(b)
    used[a] |= b
    used[r] |= b
    used[c] |= b
    search()
    used[a] ^= b
    used[r] ^= b
    used[c] ^= b
    values[i] = 0
  }
  function search() {
    let best = 10, cell = -1, choices = 0
    for (let i = 0; i < 81; ++i) {
      if (values[i]) { masks[i] = 0; continue }
      const m = masks[i] = ALL & ~(used[box(i)] | used[9 + row(i)] | used[18 + col(i)])
      const n = bits[m].length
      if (!n) return
      if (n === 1) return tryValue(i, m)
      if (n < best) { best = n; cell = i; choices = m }
    }
    if (cell < 0) {
      if (result.count === 0) result.solution = values.slice()
      result.count++
      return
    }
    let group = -1
    for (let u = 0; u < 27; ++u) {
      const unit = units[u]
      for (const b of bits[ALL ^ used[u]]) {
        let n = 0, indexes = 0
        for (let j = 0; j < 9; ++j) if (masks[unit[j]] & b) {
          indexes |= 1 << j
          if (++n >= best) break
        }
        if (!n) return
        if (n === 1) return tryValue(unit[digit(indexes) - 1], b)
        if (n < best) { best = n; cell = b; group = u; choices = indexes }
      }
    }
    for (const b of bits[choices]) {
      if (group < 0) tryValue(cell, b)
      else tryValue(units[group][digit(b) - 1], cell)
      if (result.count === 2) break
    }
  }
  search()
  return result
}

const pos = i => 'r' + (row(i) + 1) + 'c' + (col(i) + 1)
const label = u => '第 ' + (u % 9 + 1) + ' ' + ['宫', '行', '列'][Math.floor(u / 9)]
function singles(m) {
  for (const i of cells) if (bits[m[i]].length === 1) {
    const d = digit(m[i])
    return {technique: '唯一候选', focus: [i], place: [i, d],
      lead: '结合同行、同列和同宫的数字，检查 ' + pos(i) + ' 还剩几个候选数。',
      detail: '其他八个数字都已排除，' + pos(i) + ' 只能填 ' + d + '。'}
  }
  for (let u = 0; u < 27; u++) {
    let seen = 0, repeated = 0
    for (const i of units[u]) {
      repeated |= seen & m[i]
      seen |= m[i]
    }
    const unique = seen & ~repeated
    if (!unique) continue
    const b = unique & -unique
    const i = units[u].find(j => m[j] & b)
    const d = digit(b)
    return {technique: '唯一位置', focus: units[u].slice(), place: [i, d],
      lead: '检查' + label(u) + '，有一个数字只剩一个位置。',
      detail: '在' + label(u) + '里，只有 ' + pos(i) + ' 可以填入 ' + d + '。'}
  }
}

// Masks must contain all legal candidates except previously proven exclusions.
// Partial pencil notes are not deductions and should never be used as masks.
export function nextStep(board, masks = candidates(board)) {
  const simple = singles(masks) || locked(masks)
  if (simple) return simple
  const loc = locations(masks)
  for (let n = 2; n <= 4; n++) {
    const step = subset(masks, loc, n, false) || subset(masks, loc, n, true)
    if (step) return step
  }
  return fish(loc, 2) || wing(masks, false) || fish(loc, 3) || wing(masks, true) || null
}

const indexes = mask => bits[mask].map(b => digit(b) - 1)
const numbers = mask => bits[mask].map(digit).join('、')
const positions = group => group.map(pos).join('、')
function cuts(m, group, mask) {
  const remove = []
  for (const i of group) for (const b of bits[m[i] & mask]) remove.push([i, digit(b)])
  return remove
}
function locked(m) {
  for (let u = 0; u < 27; u++) for (const b of bits[ALL]) {
    const focus = units[u].filter(i => m[i] & b)
    if (focus.length < 2 || focus.length > 3) continue
    const i = focus[0]
    let v
    if (u >= 9) v = box(i)
    else if (focus.every(j => row(j) === row(i))) v = 9 + row(i)
    else v = 18 + col(i)
    if (!focus.every(j => units[v].includes(j))) continue
    const remove = cuts(m, units[v].filter(j => !units[u].includes(j)), b)
    if (!remove.length) continue
    return {technique: '区块排除', focus, remove,
      lead: '看看' + label(u) + '中，数字 ' + digit(b) + ' 的候选位置有什么共同点。',
      detail: '在' + label(u) + '里，' + digit(b) + ' 只能出现在 ' + positions(focus) +
        '。它们都在' + label(v) + '，因此这' + (v < 9 ? '个宫' : v < 18 ? '一行' : '一列') +
        '的其他格都可以删去 ' + digit(b) + '。'}
  }
}

// locations[u][d-1] is a nine-bit set of positions for d in unit u.
// Exchanging the roles of digits and positions turns a naked set into a hidden set.
function locations(m) {
  return units.map(unit => {
    const a = Array(9).fill(0)
    for (const j of nine) for (const b of bits[m[unit[j]]]) a[digit(b) - 1] |= 1 << j
    return a
  })
}
const combinations = [2, 3, 4].reduce((cache, n) => {
  cache[n] = bits.map((_, mask) => {
    const sets = []
    for (let sub = mask; sub; sub = (sub - 1) & mask) if (bits[sub].length === n) sets.push(sub)
    return sets.reverse()
  })
  return cache
}, {})
function groups(sets, n) {
  let eligible = 0
  for (const j of nine) {
    const size = bits[sets[j]].length
    if (size >= 2 && size <= n) eligible |= 1 << j
  }
  return combinations[n][eligible]
}
function union(sets, group) {
  let mask = 0
  for (const b of bits[group]) mask |= sets[digit(b) - 1]
  return mask
}
const setNames = ['', '', '数对', '三数组', '四数组']
function subset(m, loc, n, hidden) {
  for (let u = 0; u < 27; u++) {
    const unit = units[u]
    const sets = hidden ? loc[u] : unit.map(i => m[i])
    for (const group of groups(sets, n)) {
      const joined = union(sets, group)
      if (bits[joined].length !== n) continue
      const places = hidden ? joined : group
      const values = hidden ? group : joined
      const focus = indexes(places).map(j => unit[j])
      const remove = hidden ? cuts(m, focus, ALL ^ values)
        : cuts(m, unit.filter((_, j) => !(places & (1 << j))), values)
      if (!remove.length) continue
      const where = '在' + label(u) + '里，'
      return {
        technique: (hidden ? '隐性' : '显性') + setNames[n], focus, remove,
        lead: where + (hidden ? '找出只能落在同一组 ' + n + ' 格里的 ' + n + ' 个数字。'
          : '找出候选数合起来只有 ' + n + ' 种的 ' + n + ' 格。'),
        detail: where + (hidden ? numbers(values) + ' 只能填在 ' + positions(focus) + '。这 ' + n + ' 格的其他候选数都可以删去。'
          : positions(focus) + ' 只能填 ' + numbers(values) + '，正好占满这 ' + n + ' 格。其他格都可以删去这些数字。')
      }
    }
  }
}

function fish(loc, n) {
  for (const horizontal of [true, false]) for (const j of nine) {
    const sets = nine.map(k => loc[(horizontal ? 9 : 18) + k][j])
    for (const group of groups(sets, n)) {
      const cross = union(sets, group)
      if (bits[cross].length !== n) continue
      const focus = [], remove = []
      for (const k of nine) for (const x of indexes(cross & sets[k])) {
        const i = (horizontal ? rows : cols)[k][x]
        if (group & (1 << k)) focus.push(i)
        else remove.push([i, j + 1])
      }
      if (!remove.length) continue
      const from = horizontal ? '行' : '列'
      const to = horizontal ? '列' : '行'
      return {technique: n === 2 ? 'X-Wing' : '剑鱼', focus, remove,
        lead: '只看数字 ' + (j + 1) + '，比较第 ' + numbers(group) + ' ' + from + '的候选位置。',
        detail: '第 ' + numbers(group) + ' ' + from + '的 ' + (j + 1) + ' 都局限在第 ' + numbers(cross) +
          ' ' + to + '。这 ' + n + ' ' + to + '各需要一个 ' + (j + 1) + '，其余' + from + '在这些' + to + '里的 ' + (j + 1) + ' 可以删去。'}
    }
  }
}

function wing(m, xyz) {
  for (const center of cells) {
    const pivot = m[center]
    if (bits[pivot].length !== (xyz ? 3 : 2)) continue
    const sides = peers[center].filter(i => bits[m[i]].length === 2 &&
      bits[pivot & m[i]].length === (xyz ? 2 : 1))
    for (let a = 0; a < sides.length; a++) for (let b = a + 1; b < sides.length; b++) {
      const i = sides[a], j = sides[b]
      const z = m[i] & m[j]
      if (bits[z].length !== 1 || ((m[i] | m[j]) & pivot) !== pivot) continue
      const targets = peers[i].filter(k => k !== center && peers[j].includes(k) && (!xyz || peers[center].includes(k)))
      const remove = cuts(m, targets, z)
      if (!remove.length) continue
      const name = pos(center), d = digit(z)
      return {technique: xyz ? 'XYZ-Wing' : 'XY-Wing', focus: [center, i, j], remove,
        lead: '以 ' + name + ' 为中心，比较 ' + pos(i) + ' 和 ' + pos(j) + ' 的候选数。',
        detail: name + ' 若填 ' + digit(m[i] ^ z) + '，' + pos(i) + ' 就得填 ' + d + '。若填 ' +
          digit(m[j] ^ z) + '，' + pos(j) + ' 就得填 ' + d + '。' +
          (xyz ? '中心也可能填 ' + d + '。同时看到这三格' : '同时看到两翼') +
          '的格子都可以删去 ' + d + '。'}
    }
  }
}

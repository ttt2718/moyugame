import assert from 'node:assert/strict'
import { parseGrid, checkGrid } from '../import.js'

const grid = '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const solution = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const rows = grid.match(/.{9}/g)
const boxes = rows.map(row => row.match(/.../g).join(' | '))
boxes.splice(6, 0, '----+-----+----')
boxes.splice(3, 0, '────┼─────┼────')
for (const input of [
  grid, grid.replaceAll('0', '.'), grid.replaceAll('0', '_'),
  grid.split('').join(' '), rows.join('\n'), rows.join('\r\n'),
  boxes.join('\n'), boxes.join('\n').replaceAll('|', '┃'),
  grid.replace(/./g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).replaceAll('０', '．'),
  rows.map(line => line.split('').join(',')).join('\n')
]) assert.equal(parseGrid(input), grid)
assert.deepEqual(checkGrid(grid), {solution: Array.from(solution, Number)})
assert.throws(() => parseGrid('  '), /粘贴/)
assert.throws(() => parseGrid('文字' + grid), /字符/)
assert.throws(() => parseGrid(grid.slice(1)), /80/)
assert.throws(() => parseGrid(grid + '0'), /82/)
assert.throws(() => parseGrid(rows.join('\n').replace('0\n6', '\n06')), /每行/)
assert.throws(() => checkGrid('0'), /格式/)
assert.throws(() => checkGrid(solution), /填满/)
assert.throws(() => checkGrid('0'.repeat(81)), /多个解/)
assert.throws(() => checkGrid('531' + grid.slice(3)), /无解/)
for (const [i, group] of [[8,'行'], [72,'列'], [10,'宫']]) {
  const cells = Array(81).fill('0')
  cells[0] = cells[i] = '5'
  assert.throws(() => checkGrid(cells.join('')), new RegExp('1 ' + group + '里有重复的 5'))
}
console.log('Import and validation passed')

import { solve } from './engine.js'

export function parseGrid(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('请先粘贴题目。')
  // Fold full-width ASCII only. Avoid turning circled or superscript digits into clues.
  const lines = text.replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[._。·□]/g, '0')
    .replace(/[│┃║|,、;]/g, '')
    .split(/[\r\n]+/)
    .map(line => line.replace(/\s/g, ''))
    .filter(line => line && !/^[-+=─-╿]+$/.test(line))
  const grid = lines.join('')
  if (/[^0-9]/.test(grid)) throw new Error('有无法识别的字符，请用 1 至 9 填数，空格用 0、. 或 _ 表示。')
  if (grid.length !== 81) throw new Error('需要 81 格，当前有 ' + grid.length + ' 格。')
  if (lines.length === 9 && lines.some(line => line.length !== 9)) {
    throw new Error('请检查每行的长度，每行应有 9 格。')
  }
  return grid
}

export function checkGrid(grid) {
  if (typeof grid !== 'string' || !/^[0-9]{81}$/.test(grid)) throw new Error('请检查题目格式。')
  const used = Array(27).fill(0)
  for (let i = 0; i < 81; i++) {
    const digit = Number(grid[i])
    if (!digit) continue
    const r = Math.floor(i / 9), c = i % 9
    for (const u of [r, 9 + c, 18 + 3 * Math.floor(r / 3) + Math.floor(c / 3)]) {
      if (used[u] & (1 << digit)) {
        throw new Error('第 ' + (u % 9 + 1) + ' ' + ['行', '列', '宫'][Math.floor(u / 9)] +
          '里有重复的 ' + digit + '。')
      }
      used[u] |= 1 << digit
    }
  }
  if (!grid.includes('0')) throw new Error('题目已经填满，请导入有空格的题目。')
  const { count, solution } = solve(grid)
  if (count === 0) throw new Error('这道题无解，请核对已知数字。')
  if (count > 1) throw new Error('这道题有多个解，请检查是否漏填数字。')
  return { solution }
}

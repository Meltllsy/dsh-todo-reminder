/**
 * 词典覆盖率自检：把源码里 t('…') / tp('…') 的字面量 key 抽出来，
 * 检查英文词典里是否都有对应项；再反向找出词典里已不再使用的 key。
 * 词典直接从 src/client/i18n.ts 的 EN 对象里解析（客户端是单文件打包，没有 lib/client/*.js）。
 * 用法：node test/i18n-coverage.mjs [<repoDir>]（省略时就是本仓库）
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = process.argv[2] ?? join(import.meta.dirname, '..')
const dir = join(repo, 'src', 'client')
const i18nPath = join(dir, 'i18n.ts')
const files = readdirSync(dir).filter((f) => /\.(tsx|ts)$/.test(f) && f !== 'i18n.ts')

const keyRe = /\btp?\(\s*'((?:[^'\\]|\\.)*)'/g
const used = new Map()
for (const file of files) {
  const text = readFileSync(join(dir, file), 'utf8')
  let m
  while ((m = keyRe.exec(text)) !== null) {
    const key = m[1].replace(/\\'/g, "'")
    if (!used.has(key)) used.set(key, [])
    used.get(key).push(file)
  }
}

const i18n = readFileSync(i18nPath, 'utf8')
const start = i18n.indexOf('export const EN')
if (start < 0) throw new Error('找不到 EN 词典')
const end = i18n.indexOf('\n}', start)
const block = i18n.slice(start, end)
const en = new Set()
for (const m of block.matchAll(/^\s*'((?:[^'\\]|\\.)*)':/gm)) en.add(m[1].replace(/\\'/g, "'"))

const missing = [...used.keys()].filter((k) => !en.has(k))
const unused = [...en].filter((k) => !used.has(k))

console.log(`扫描 ${files.length} 个文件，用到 ${used.size} 个 key，词典 ${en.size} 条`)
console.log(missing.length === 0 ? '缺失 0 条 ✅' : `缺失 ${missing.length} 条 ❌`)
for (const k of missing) console.log(`   缺: ${JSON.stringify(k)}  (${[...new Set(used.get(k))].join(', ')})`)
if (unused.length > 0) {
  console.log(`词典里未被直接引用的 ${unused.length} 条（可能是动态 key）:`)
  for (const k of unused.slice(0, 40)) console.log(`   - ${JSON.stringify(k)}`)
}
process.exit(missing.length === 0 ? 0 : 1)

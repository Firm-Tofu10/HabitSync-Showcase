import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const raw = readFileSync(
  'C:/Users/bryso/.cursor/projects/c-Projects-habit-sync/agent-tools/f946663c-1b8d-4be6-884c-2dbdd9a6c51b.txt',
  'utf8'
)
const wrapper = JSON.parse(raw)
const inner = wrapper.result ?? ''
const tagStart = inner.indexOf('<untrusted-data-')
const openBracket = inner.indexOf('[', tagStart)
const closeBracket = inner.lastIndexOf(']')
if (openBracket < 0 || closeBracket < 0) {
  throw new Error('JSON array not found in MCP wrapper')
}
const data = JSON.parse(inner.slice(openBracket, closeBracket + 1))
const outDir = resolve('scripts/fixtures')
mkdirSync(outDir, { recursive: true })
const outPath = resolve(outDir, 'production-july-2026-kovaaks-sessions.json')
writeFileSync(outPath, JSON.stringify(data, null, 2))
console.log('wrote', outPath, 'rows:', data.length)

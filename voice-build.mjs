// Offline host speech. The private question pack and live player data never enter this build.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { script } from './src/commentary.js'

const dir = 'output/narration'
mkdirSync(dir, { recursive: true })
const index = {}
for (const [i, line] of script().entries()) {
  const key = createHash('sha256').update(line).digest('hex').slice(0, 16)
  const file = dir + '/' + key + '.aiff'
  if (!existsSync(file)) execFileSync('say', ['-v', 'Meijia', '-r', '212', '-o', file, '--', line], { timeout: 30000 })
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '24000', '-f', 's16le', '-'], { timeout: 10000, maxBuffer: 5000000 })
  if (pcm.length < 4800 || !pcm.some(v => v)) throw Error('Empty audio ' + i)
  writeFileSync(dir + '/' + i + '.pcm', Buffer.concat([pcm, Buffer.alloc(7200)]))
  index[line] = [i, pcm.length / 48000]
  if (!(i % 20)) console.log(i, '/', script().length)
}
// Split into banks so no single file needs a continuous buffer for the whole script.
for (let bank = 0; bank < Math.ceil(Object.keys(index).length / 50); bank++) {
  let start = 0
  const pcm = []
  for (const [text, [i, duration]] of Object.entries(index).slice(bank * 50, bank * 50 + 50)) {
    const bytes = readFileSync(dir + '/' + i + '.pcm')
    pcm.push(bytes)
    index[text] = [bank, start / 48000, duration]
    start += bytes.length
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-b:a', '64k', 'src/audio/zh' + bank + '.mp3'], { input: Buffer.concat(pcm), timeout: 45000 })
}
writeFileSync('src/audio/zh.json', JSON.stringify(index, null, 1) + '\n')
console.log('clips', Object.keys(index).length)

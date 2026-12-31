// Offline host speech. The private question pack and live player data never enter this build.
import { execFileSync } from 'node:child_process'
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { script } from './src/commentary.js'

const dir = process.argv[2]
if (!dir) throw Error('請提供原聲 MP3 資料夾')

const index = {}
const lines = script()
for (const [i, line] of lines.entries()) {
  const key = createHash('sha256').update(line).digest('hex').slice(0, 16)
  const file = dir + '/' + key + '.mp3'
  if (!existsSync(file)) throw Error('Missing '+key+' for line '+i)
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-af', 'loudnorm=I=-17:TP=-2:LRA=7', '-ac', '1', '-ar', '24000', '-f', 's16le', '-'], { timeout: 10000, maxBuffer: 5000000 })
  if (pcm.length < 4800 || !pcm.some(v => v)) throw Error('Empty audio ' + i)
  writeFileSync(dir + '/' + i + '.pcm', Buffer.concat([pcm, Buffer.alloc(7200)]))
  index[line] = [i, pcm.length / 48000]
  if (!(i % 20)) console.log(i, '/', lines.length)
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

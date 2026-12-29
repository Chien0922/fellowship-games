// Claude Code SessionStart. Never change the user's Git config or the committer.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isJason } from './claude-pr.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
function run(command, args) {
  return execFileSync(command, args, {
    cwd: root, timeout: 4000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

function configure() {
  const { CLAUDE_ENV_FILE, GIT_CONFIG_COUNT, GIT_AUTHOR_NAME, GIT_AUTHOR_EMAIL } = process.env
  const index = Number(GIT_CONFIG_COUNT || 0)
  if (!CLAUDE_ENV_FILE || GIT_AUTHOR_NAME || GIT_AUTHOR_EMAIL) return
  if (!Number.isSafeInteger(index) || index < 0) return
  const remote = run('git', ['remote', 'get-url', '--push', 'origin'])
  const github = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)Chien0922\/fellowship-games(?:\.git)?$/i.test(remote)
  const proxy = process.env.CLAUDE_CODE_REMOTE === 'true' &&
    /^https?:\/\/(?:local_proxy@)?(?:127\.0\.0\.1|localhost)(?::[0-9]+)?\/git\/Chien0922\/fellowship-games(?:\.git)?$/i.test(remote)
  if (!github && !proxy) return
  const user = JSON.parse(run('gh', ['api', '--hostname', 'github.com', 'user', '--jq', '{login,id}']))
  if (!isJason(user)) return

  // A session can also run Git in another repository. Match only this exact Git directory.
  const dir = run('git', ['rev-parse', '--absolute-git-dir'])
  // Keep the included file outside the checkout, so switching branches cannot change Git settings.
  const file = resolve(dirname(CLAUDE_ENV_FILE), 'author-' + randomUUID() + '.gitconfig')
  if (/[\r\n'\\*?\[]/.test(dir + file)) throw Error('unsupported path')
  writeFileSync(file, '[author]\nname = JasonLin1000\nemail = 104877739+JasonLin1000@users.noreply.github.com\n', {
    mode: 0o600, flag: 'wx',
  })
  appendFileSync(CLAUDE_ENV_FILE, [
    '',
    "export GIT_CONFIG_KEY_" + index + "='includeIf.gitdir:" + dir + ".path'",
    "export GIT_CONFIG_VALUE_" + index + "='" + file + "'",
    'export GIT_CONFIG_COUNT=' + (index + 1),
    '',
  ].join('\n'))
}

try {
  configure()
} catch {
  // Do not print CLI errors, which can include credential or remote details.
  console.error('無法核對本次 Claude 署名，保留原 Git 設定。')
}

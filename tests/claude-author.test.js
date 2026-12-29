import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('Claude 啟動後僅本專案以本人署名，不改提交者、其他專案或永久設定', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'credit-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cwd = join(dir, '遊戲 project')
  const file = join(dir, 'session.env')
  const user = { id: 104877739, login: 'JasonLin1000' }
  const env = {
    PATH: dir + ':' + process.env.PATH, HOME: dir, GIT_CONFIG_NOSYSTEM: '1',
    CLAUDE_PROJECT_DIR: cwd, CLAUDE_ENV_FILE: file,
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'demo.keep', GIT_CONFIG_VALUE_0: 'before',
  }
  const run = (cmd, args, extra = {}) =>
    execFileSync(cmd, args, { cwd, env: { ...env, ...extra }, encoding: 'utf8', timeout: 10000 }).trim()
  mkdirSync(cwd)
  cpSync(new URL('../.github/', import.meta.url), join(cwd, '.github'), { recursive: true })
  const { hooks } = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url)))
  const command = hooks.SessionStart[0].hooks[0].command
  writeFileSync(join(dir, 'gh'), '#!/bin/sh\nprintf "%s" "$TEST_USER"\n', { mode: 0o700 })
  run('git', ['config', '--global', 'user.name', 'Original'])
  run('git', ['config', '--global', 'user.email', 'original@example.invalid'])
  run('git', ['init', '-q'])
  run('git', ['init', '-q', '../other'])
  run('git', ['remote', 'add', 'origin', 'https://github.com/Chien0922/fellowship-games.git'])
  function start(account, extra = {}) {
    writeFileSync(file, 'export EXISTING=keep\n')
    run('sh', ['-c', command], { TEST_USER: JSON.stringify(account), ...extra })
    return readFileSync(file, 'utf8')
  }
  for (const account of [{ ...user, id: 99 }, { ...user, login: 'Other' }, null]) {
    assert.equal(start(account), 'export EXISTING=keep\n')
  }
  assert.equal(start(user, { GIT_AUTHOR_NAME: 'Explicit' }), 'export EXISTING=keep\n')
  assert.equal(start(user, { GIT_AUTHOR_EMAIL: 'explicit@example.invalid' }), 'export EXISTING=keep\n')
  start(user)
  const session = (cmd) => run('sh', ['-ec', '. "$CLAUDE_ENV_FILE"; test "$EXISTING" = keep; ' + cmd])
  assert.equal(session('git config --get demo.keep'), 'before')
  writeFileSync(join(cwd, 'demo'), 'test')
  session('git add -- demo && git commit -qm test -- demo')
  assert.equal(run('git', ['log', '-1', '--format=%an|%ae|%cn|%ce']),
    'JasonLin1000|104877739+JasonLin1000@users.noreply.github.com|Original|original@example.invalid')
  assert.match(session('git -C ../other var GIT_AUTHOR_IDENT'), /^Original /)
  assert.match(run('git', ['var', 'GIT_AUTHOR_IDENT']), /^Original /)
  run('git', ['remote', 'set-url', '--push', 'origin', 'http://local_proxy@127.0.0.1:8000/git/Chien0922/fellowship-games'])
  assert.equal(start(user), 'export EXISTING=keep\n')
  start(user, { CLAUDE_CODE_REMOTE: 'true' })
  assert.match(session('git var GIT_AUTHOR_IDENT'), /^JasonLin1000 /)
  run('git', ['remote', 'set-url', '--push', 'origin', 'git@github.com:fork/fellowship-games.git'])
  assert.equal(start(user), 'export EXISTING=keep\n')
})

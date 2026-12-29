import test from 'node:test'
import assert from 'node:assert/strict'
import { claudeProposal } from '../.github/claude-pr.js'

test('Claude 提案依 GitHub 發起人與來源辨識，拒絕冒名、外部副本與非主線提案', () => {
  const repo = { full_name: 'Chien0922/fellowship-games' }
  const pr = {
    user: { login: 'hansliang-lyh', id: 103945643 },
    base: { repo, ref: 'main' },
    head: { repo, ref: 'claude/project-thread-example' },
  }
  assert(claudeProposal(pr))
  assert(!claudeProposal({ ...pr, body: 'Requested by Hans', user: { ...pr.user, id: 99 } }))
  assert(!claudeProposal({ ...pr, head: { ...pr.head, repo: { full_name: 'fork/fellowship-games' } } }))
  assert(!claudeProposal({ ...pr, head: { ...pr.head, ref: 'claude/other' } }))
  assert(!claudeProposal({ ...pr, base: { repo, ref: 'development' } }))
  assert(!claudeProposal())
})

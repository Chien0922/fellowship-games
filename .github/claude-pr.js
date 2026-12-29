// Use the GitHub event identity, never a name or attribution tag from the PR body.
export const isJason = (user) => user?.id === 104877739 && user.login === 'JasonLin1000'

export function claudeProposal(pr) {
  const repo = 'Chien0922/fellowship-games'
  const hans = pr?.user?.id === 103945643 && pr.user.login === 'hansliang-lyh'
  return (
    (hans || isJason(pr?.user)) &&
    pr.base?.repo?.full_name === repo &&
    pr.base.ref === 'main' &&
    pr.head?.repo?.full_name === repo &&
    pr.head.ref?.startsWith(hans ? 'claude/project-thread-' : 'claude/') === true
  )
}

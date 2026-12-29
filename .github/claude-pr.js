// Use the GitHub event identity, never a name or attribution tag from the PR body.
export function claudeProposal(pr) {
  const repo = 'Chien0922/fellowship-games'
  return (
    pr?.user?.id === 103945643 &&
    pr.user.login === 'hansliang-lyh' &&
    pr.base?.repo?.full_name === repo &&
    pr.base.ref === 'main' &&
    pr.head?.repo?.full_name === repo &&
    pr.head.ref?.startsWith('claude/project-thread-') === true
  )
}

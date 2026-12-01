export function challengeManageLocation(challenge) {
  const id = challenge?.id;
  if (id == null || id === '') return null;
  return { name: 'challenge-manage', params: { id: String(id) } };
}

export function isChallengeManager(challenge) {
  return challenge?.can_manage === true && challenge?.challenge_statuses === 'in_progress';
}

export function canDeleteChallenge(challenge, viewerUserId = null) {
  if (!['in_progress', 'completed', 'cancelled'].includes(challenge?.challenge_statuses)) return false;
  if (challenge?.can_manage === true) return true;

  const creatorUserId = challenge?.creator_user_id;
  if (creatorUserId == null || creatorUserId === '' || viewerUserId == null || viewerUserId === '') return false;
  return String(creatorUserId) === String(viewerUserId);
}

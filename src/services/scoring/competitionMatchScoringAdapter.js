import { organizerService } from '../modules/organizer.service.js';

export const competitionMatchScoringAdapter = Object.freeze({
  scope: 'competition_match',
  getState: (matchId) => organizerService.getMatchScoring(matchId),
  submitScoreAdjustment: (matchId, payload) => organizerService.submitMatchScoreDraft(matchId, payload),
  setWinner: (matchId, winnerId) => organizerService.setMatchWinner(matchId, winnerId),
  startMatch: (matchId, breakerId) => organizerService.startScoredMatch(matchId, breakerId),
  startUnit: (matchId) => organizerService.startScoringUnit(matchId),
  updateUnitScore: (matchId, unitId, payload) => organizerService.updateScoringUnitScore(matchId, unitId, payload),
  recordShot: (matchId, unitId, payload) => organizerService.recordScoringShot(matchId, unitId, payload),
  undoShot: (matchId, unitId) => organizerService.undoScoringShot(matchId, unitId),
  completeUnit: (matchId, unitId, winnerId, winReason, finishType) => organizerService.completeScoringUnit(matchId, unitId, winnerId, winReason, finishType),
});

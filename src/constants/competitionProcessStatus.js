const PROCESS_STATUS_LABEL_KEYS = Object.freeze({
  waiting_registration: 'registrationPhase',
  match_generated: 'matchesGenerated',
  in_progress: 'inProgress',
  completed: 'completed',
  cancelled: 'cancelled',
});

export function competitionProcessStatusKey(status) {
  if (typeof status !== 'string') return '';
  return PROCESS_STATUS_LABEL_KEYS[status.trim().toLowerCase()] || '';
}

export const registrationStatuses = Object.freeze({
  pending: Object.freeze({ key: 'pending', tone: 'pending', playerAction: 'waiting', organizerActions: ['issuePaymentLink', 'approve', 'reject'] }),
  payment_link_sent: Object.freeze({ key: 'payment_link_sent', tone: 'link-sent', playerAction: 'uploadProof', organizerActions: [] }),
  payment_under_review: Object.freeze({ key: 'payment_under_review', tone: 'review', playerAction: 'waiting', organizerActions: ['viewProof', 'approve', 'rejectPayment'] }),
  approved: Object.freeze({ key: 'approved', tone: 'approved', playerAction: 'complete', organizerActions: [] }),
  rejected: Object.freeze({ key: 'rejected', tone: 'rejected', playerAction: 'complete', organizerActions: [] }),
  payment_rejected: Object.freeze({ key: 'payment_rejected', tone: 'rejected', playerAction: 'complete', organizerActions: [] }),
});

export const registrationStatusValues = Object.freeze(Object.keys(registrationStatuses));

const organizerActionKeys = Object.freeze([
  'issue_payment_instructions',
  'confirm_cash_received',
  'approve',
  'reject',
  'reject_payment_proof',
]);

export function registrationActions(registration) {
  if (!registration || !registrationStatuses[registration.status]) return [];
  const availableActions = registration.available_actions;
  const hasOrganizerActionFlags = availableActions && typeof availableActions === 'object'
    && organizerActionKeys.some((key) => Object.prototype.hasOwnProperty.call(availableActions, key));
  const hasEnabledOrganizerAction = hasOrganizerActionFlags
    && organizerActionKeys.some((key) => Boolean(availableActions[key]));
  if (registration.status === 'pending' && !hasEnabledOrganizerAction) {
    if (Number(registration.entry_fee_amount) <= 0) return ['approve', 'reject'];
    return ['cash', 'bank_transfer'].includes(registration.payment_method)
      ? ['sendPaymentInstructions', 'reject']
      : ['issuePaymentLink', 'reject'];
  }
  if (registration.status === 'payment_under_review'
    && !(availableActions?.approve || availableActions?.reject_payment_proof)) {
    return registrationStatuses.payment_under_review.organizerActions;
  }
  if (hasOrganizerActionFlags) {
    const actions = availableActions;
    return [
      ...(actions.issue_payment_instructions ? ['sendPaymentInstructions'] : []),
      ...(actions.change_payment_method ? ['changePaymentMethod'] : []),
      ...(actions.upload_payment_proof ? ['uploadPaymentProof'] : []),
      ...(actions.confirm_cash_received ? ['confirmCashReceived'] : []),
      ...(actions.approve ? ['approve'] : []),
      ...(actions.reject ? ['reject'] : []),
      ...(actions.reject_payment_proof ? ['rejectPayment'] : []),
    ];
  }
  return registrationStatuses[registration.status].organizerActions;
}

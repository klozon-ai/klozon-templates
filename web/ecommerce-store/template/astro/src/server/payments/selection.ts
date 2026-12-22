export const actions = [
  'checkout',
  'order',
  'requestPayment',
  'paymentContext',
  'paymentSession',
  'settlementOrder',
  'recordSession',
  'recordPayment',
  'recordAnomaly',
  'refundBalance',
  'pendingRefund',
  'refundDetail',
  'requestPartialRefund',
  'recordPartialRefund',
  'recordFinalRefund',
  'ledgerEvents',
  'requestRefund',
  'recordRefund',
  'beginClose',
  'confirmClose',
  'initStock',
  'stock',
];
type Selection = {
  action: string;
  digest: string;
  delegate?: { site: string; agent: string; permission: string };
};
export function selection(
  routes: Record<string, { selection: Selection; subjectRequired: boolean }>,
  site: string,
  agent: string,
) {
  const moduleActions = actions.map((action) => {
    const r = routes[action];
    if (!r?.selection) throw Error('Missing commerce action: ' + action);
    return {
      ...r.selection,
      ...(r.subjectRequired ? { delegate: { site, agent, permission: 'store:delegate' } } : {}),
    };
  });
  return { schemaVersion: 1, engine: '>=1.1.2', moduleActions };
}

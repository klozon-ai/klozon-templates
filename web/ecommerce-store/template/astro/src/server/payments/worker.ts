// Private maintenance command. Never expose this as a browser route.
import { reconcile } from './commerce.ts';
const [mode, id, refundId] = process.argv.slice(2);
if (!id || !['query', 'refund'].includes(mode)) {
  console.error('Usage: node src/server/payments/worker.ts query|refund PAYMENT_ID [REFUND_ID]');
  process.exitCode = 2;
} else {
  try {
    const status = await reconcile(id, undefined, mode === 'refund', refundId);
    console.log(JSON.stringify({ status }));
    if (
      status === 'anomaly' ||
      status === 'refunding' ||
      status === 'pending' ||
      status === 'partial_pending'
    )
      process.exitCode = 2;
  } catch {
    console.error('Payment not confirmed. Check the approved intent and reconcile with the same ID.');
    process.exitCode = 1;
  }
}

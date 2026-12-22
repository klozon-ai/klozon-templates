import { readFile, stat } from 'node:fs/promises';
import { check, type Provider, type Mode } from './channels.ts';
import { reconcileDay } from './bills.ts';
const [provider, day, mode = 'qr', file] = process.argv.slice(2);
try {
  check(provider && day && file);
  if (file !== '--download') check((await stat(file)).size <= 32 * 1024 * 1024);
  const report = await reconcileDay(
    provider as Provider,
    day,
    mode as Mode,
    file === '--download' ? undefined : await readFile(file),
  );
  console.log(JSON.stringify(report, null, 2));
  if (report.differences.length) process.exitCode = 2;
} catch {
  console.error(
    'No report generated. Check provider, date, bill format and ledger access. Usage: batch.ts wechat|alipay YYYY-MM-DD qr|mini|app FILE|--download',
  );
  process.exitCode = 1;
}

#!/usr/bin/env node
// Operate from the target site root. Never print command output or credentials.
import { parseArgs } from 'node:util';
import { createHash, randomBytes } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  mkdirSync,
  realpathSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { selection, actions } from './selection.ts';
import { combinations, splitMode, required, verifyLocal, callback, proof } from './readiness.ts';
import { channel, origin } from './channels.ts';

const usage = `klz payment setup [--modes wechat-qr,alipay-mini,wechat-app] [--guest] [--site-auth] [--confirm DIGEST]
klz payment doctor [--probe]
Both commands accept -e PROFILE and --format json. setup --example prints blank merchant settings.
Modes: ${combinations.join(', ')}. The default setup is a preview. Run klz add commerce first.`;
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const secret = () => randomBytes(32).toString('hex');
const ensure = (value, message) => {
  if (!value) throw Error(message);
};
const split = (value) =>
  (value ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
const unique = (values) => [...new Set(values)].sort();
const same = (a, b) => JSON.stringify(unique(a)) === JSON.stringify(unique(b));
const applied = [];
const cli = process.env.KLZ_EXECUTABLE || 'klz';
const identities = [
  {
    name: 'store-checkout',
    key: 'PAY_CHECKOUT_TOKEN',
    permissions: [
      'commerce:order:write',
      'commerce:order:read',
      'commerce:payment:write',
      'store:delegate',
      'content:product:read',
    ],
  },
  {
    name: 'store-settlement',
    key: 'PAY_SETTLEMENT_TOKEN',
    permissions: ['commerce:payment:callback', 'commerce:payment:reconcile'],
  },
];
function read(path) {
  if (!existsSync(path)) return '';
  ensure(lstatSync(path).isFile(), 'Expected a regular file: ' + path);
  return readFileSync(path, 'utf8');
}
function dotenv(text) {
  const vars = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(/^(?:export\s+)?([A-Z_0-9]+)\s*=\s*(.*)$/);
    if (match) vars[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return vars;
}
function command(args, auth) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (/^(PAY_|WECHAT_|ALIPAY_)/.test(name)) delete env[name];
  if (auth) {
    env.KLZ_TOKEN = auth.value;
    env.KLZ_AGENT = auth.name;
  }
  const res = spawnSync(cli, [...args, '--format', 'json'], {
    env,
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
  });
  let body;
  try {
    body = JSON.parse(res.stdout);
  } catch {
    throw Error('Cannot run klz ' + args.slice(0, 2).join(' '));
  }
  if (res.status !== 0 || !body.ok)
    throw Error(
      'klz ' +
        args.slice(0, 2).join(' ') +
        ' failed (' +
        body.error?.code +
        '). Check the site, permissions and installed commerce 1.2+ module.',
    );
  return body.data;
}
async function run() {
  const { values: o, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      env: { type: 'string', short: 'e' },
      format: { type: 'string' },
      modes: { type: 'string' },
      guest: { type: 'boolean' },
      'site-auth': { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      confirm: { type: 'string' },
      probe: { type: 'boolean' },
      example: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (o.help || !positionals.length) {
    console.log(usage);
    return;
  }
  const [op] = positionals;
  ensure(positionals.length === 1 && ['setup', 'doctor'].includes(op), usage);
  const setup = op === 'setup';
  ensure(!o.confirm || (setup && !o['dry-run'] && !o.example), 'Invalid confirmation');
  ensure(
    setup ? !o.probe : !o.example && !o.modes && !o.guest && !o['site-auth'],
    'Invalid options for ' + op,
  );
  ensure(!o.format || o.format === 'json', 'Only --format json is supported');
  const profile = o.env ?? process.env.KLZ_ENV;
  if (profile) ensure(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(profile), 'Invalid environment');
  const base = profile ? '.env.' + profile : '.env';
  const local = base + '.local';
  const localText = read(local);
  const vars = { ...dotenv(read(base)), ...dotenv(localText) };
  for (const [name, value] of Object.entries(vars)) {
    if (/^(PAY_|WECHAT_|ALIPAY_)/.test(name) && !process.env[name]) process.env[name] = value;
  }
  const current = unique([
    ...split(process.env.PAY_WEB ?? process.env.PAY_CHANNELS)
      .filter((p) => p !== 'off')
      .map((p) => p + '-qr'),
    ...split(process.env.PAY_MOBILE).filter((m) => m !== 'off'),
  ]);
  const modes = unique(
    o.modes
      ? split(o.modes)
      : o.example
        ? combinations
        : current.length
          ? current
          : combinations.filter((p) => process.env[required(p, false)[0]]),
  );
  ensure(
    modes.length && modes.every((m) => combinations.includes(m)),
    'Choose --modes from ' + combinations.join(', '),
  );
  const mobile = modes.some((m) => !m.endsWith('-qr'));
  const platform = mobile && !(o['site-auth'] || process.env.PAY_MOBILE_AUTH === 'site');
  const guest = o.guest || process.env.PAY_GUEST_CHECKOUT === '1';
  const web = modes.filter((m) => m.endsWith('-qr')).map((m) => m.split('-')[0]);
  const names = unique(modes.flatMap((m) => required(m, platform)));
  if (o.example) {
    console.log(['PAY_PUBLIC_ORIGIN', ...names].map((k) => k + '=').join('\n'));
    return;
  }
  ensure(existsSync('klozon.yaml'), 'Run from the site root containing klozon.yaml');
  const klz = (...args) => command([...args, ...(profile ? ['-e', profile] : [])]);
  const version = klz('version');
  ensure(
    version.operationContract === 3 &&
      version.features?.preflight === 1 &&
      version.features.moduleRoutes === 1,
    'Unsupported klz binary',
  );
  const info = klz('site', 'describe');
  ensure(realpathSync(info.root) === realpathSync('.'), 'Run at the site root');
  const site = info.site;
  ensure(web.length || !guest, 'Guest checkout is only available on the web');
  const config = {
    PAY_CHANNELS: unique(modes.map((p) => p.split('-')[0])).join(','),
    PAY_WEB: web.join(',') || 'off',
    PAY_MOBILE: modes.filter((m) => !m.endsWith('-qr')).join(',') || 'off',
    PAY_MOBILE_AUTH: platform ? 'platform' : 'site',
    PAY_GUEST_CHECKOUT: guest ? '1' : '0',
  };
  const issues = [];
  if (!process.env.PAY_PUBLIC_ORIGIN && info.public?.siteURL?.startsWith('https://'))
    config.PAY_PUBLIC_ORIGIN = info.public.siteURL.replace(/\/$/, '');
  const conflicts = Object.keys(config).filter(
    (k) => process.env[k] && !same(split(process.env[k]), split(config[k])),
  );
  const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '--', local], { stdio: 'ignore' });
  if (tracked.status === 0) issues.push('Refusing to write credentials to a tracked file: ' + local);
  if (existsSync(local) && (lstatSync(local).mode & 0o077) !== 0)
    issues.push('Restrict ' + local + ' to the site owner (chmod 600).');
  if (conflicts.length) issues.push('Resolve conflicting settings: ' + conflicts.join(', '));
  if (current.length && !same(current, modes))
    issues.push('Existing channels differ. Review pending payments before changing modes.');
  const defaults = Object.fromEntries(Object.entries(config).filter(([k]) => !process.env[k]));
  Object.assign(process.env, defaults);
  const missing = ['PAY_PUBLIC_ORIGIN', ...names].filter((k) => !process.env[k]?.trim());
  if (missing.length) issues.push('Missing merchant settings: ' + missing.join(', '));
  if (!missing.length)
    for (const pair of modes) {
      try {
        origin();
        channel(...splitMode(pair));
      } catch {
        issues.push('Invalid origin, keys or merchant configuration for ' + pair);
      }
    }
  ensure(
    klz('module', 'list').some((m) => m.name === 'commerce'),
    'Install the trusted commerce module first: klz add commerce --dry-run, then klz add commerce',
  );
  const model = klz('module', 'inspect', 'commerce');
  const install = model.installation;
  ensure(
    !model.issues?.length && !install.modified,
    'Review commerce compatibility and local edits before setup',
  );
  const migration = klz('module', 'migrate', 'commerce', '--dry-run');
  const pending = migration.pending ?? [];
  const impact = klz('change', 'plan');
  if (impact.blockers?.length || impact.breaking || !impact.compatible)
    issues.push('Resolve klz change plan blockers');
  const routes = selection(install.routes, site, identities[0].name);
  const dir = 'routes',
    file = 'routes/payment.yaml';
  if (existsSync(dir)) ensure(lstatSync(dir).isDirectory(), 'Unsafe routes directory');
  const desired = JSON.stringify(routes, null, 2) + '\n';
  const existing = read(file);
  if (existsSync(file) && existing !== desired)
    issues.push('Review existing ' + file + ' before replacing it');
  const unselected = actions.filter((a) => !install.routes[a]?.selected);
  if (existing === desired && unselected.length)
    issues.push('Existing selection does not match the installed module');
  if (!existing && unselected.length !== actions.length)
    issues.push('Existing route selections require review. No existing route will be overwritten.');
  const roles = klz('role', 'list'),
    agents = klz('agent', 'list');
  const plans = identities.map((identity) => {
    const role = roles.find((r) => r.name === identity.name);
    const agent = agents.find((a) => a.name === identity.name);
    const token = process.env[identity.key];
    if (role && !same(role.permissions, identity.permissions))
      issues.push('Role permissions differ: ' + identity.name);
    if (
      agent &&
      (agent.status !== 'active' ||
        agent.role !== identity.name ||
        !same(agent.allowedSites, [site]) ||
        !same(agent.allowedTypes, ['product']) ||
        agent.extraPermissions?.length ||
        agent.deniedPermissions?.length)
    )
      issues.push('Unexpected access: ' + identity.name);
    if (token && !agent) issues.push('Existing token must match ' + identity.name);
    return { ...identity, createRole: !role, createAgent: !agent, issueToken: !token };
  });
  const features = [
    'commerce',
    ...(mobile || !guest ? ['auth'] : []),
    ...split(config.PAY_CHANNELS).map((p) => (p === 'wechat' ? 'wechatPay' : 'alipay')),
  ];
  const enable = features.filter((k) => info.siteConfig?.capabilities?.[k] !== true);
  const generate = ['PAY_PROBE_KEY', ...(platform ? ['PAY_SESSION_KEY'] : [])].filter((k) => !process.env[k]);
  for (const name of ['PAY_SESSION_KEY', 'PAY_PROBE_KEY']) {
    if (process.env[name] && !/^[a-f0-9]{64}$/.test(process.env[name])) issues.push('Invalid ' + name);
  }
  if (process.env.PAY_CHECKOUT_TOKEN && process.env.PAY_CHECKOUT_TOKEN === process.env.PAY_SETTLEMENT_TOKEN)
    issues.push('Use separate service identities');
  if (process.env.PAY_PUBLIC_ORIGIN) {
    try {
      origin();
    } catch {
      issues.push('PAY_PUBLIC_ORIGIN must be an HTTPS origin without a path');
    }
  }
  if (profile) {
    const unsafe = Object.keys(dotenv(read(base))).filter((k) =>
      /^(WECHAT_|ALIPAY_|PAY_.*(?:KEY|TOKEN))/.test(k),
    );
    if (unsafe.length) issues.push('Keep secrets only in ' + local + ' or the server secret store');
  }
  const deferredChecks = ['Merchant approval and real payment', 'Stock and published products'];
  if (mobile) deferredChecks.push('Client SDK and device tests');
  if ((mobile && !platform) || (web.length && !guest)) deferredChecks.push('Site identity middleware');
  if (!process.env.KLOZON_BASE_URL) deferredChecks.push('Confirm server KLOZON_BASE_URL at runtime');
  const plan = {
    site,
    root: info.root,
    profile: profile || 'local',
    version: install.version,
    moduleDigest: install.digest,
    migrationDigest: migration.digest,
    pending,
    routeFile: file,
    addRoutes: existing === desired ? [] : routes.moduleActions.map((r) => r.action),
    roles: plans,
    enable,
    modes,
    config,
    generate,
    writeKeys: Object.keys(defaults),
    secretFile: local,
    callbacks:
      missing.includes('PAY_PUBLIC_ORIGIN') || issues.some((i) => i.startsWith('PAY_PUBLIC_ORIGIN'))
        ? []
        : modes.map((pair) => callback(pair)),
    deferredChecks,
  };
  const updating = !!(
    pending.length ||
    enable.length ||
    plan.addRoutes.length ||
    generate.length ||
    Object.keys(defaults).length ||
    plans.some((p) => p.createRole || p.createAgent || p.issueToken)
  );
  if (setup) {
    const digest = hash([
      plan,
      hash(localText),
      hash(read(base)),
      hash(read('klozon.yaml')),
      hash(
        [
          ...names,
          'PAY_PUBLIC_ORIGIN',
          'PAY_SESSION_KEY',
          'PAY_PROBE_KEY',
          'PAY_CHECKOUT_TOKEN',
          'PAY_SETTLEMENT_TOKEN',
        ].map((n) => process.env[n]),
      ),
      hash(process.env.KLZ_DB ?? ''),
      info.agent,
    ]);
    if (!o.confirm)
      return {
        ok: !issues.length,
        dryRun: true,
        updating,
        plan,
        issues,
        confirm: issues.length ? undefined : digest,
      };
    ensure(o.confirm === digest, 'Plan changed. Review a new setup preview.');
    ensure(!issues.length, 'Setup blocked. Run setup again without --confirm.');
    if (!updating) return { ok: true, changed: false, site };
    const lock = resolve('.payment-setup.lock');
    writeFileSync(lock, 'setup', { flag: 'wx', mode: 0o600 });
    try {
      ensure(read(local) === localText, 'Settings changed');
      if (pending.length) {
        klz('module', 'migrate', 'commerce', '--confirm', migration.digest);
        applied.push('migrations');
      }
      if (!existing) {
        mkdirSync(dir, { recursive: true });
        writeFileSync(file, desired, { flag: 'wx', mode: 0o644 });
        try {
          klz('route', 'check');
        } catch (error) {
          if (read(file) === desired) unlinkSync(file);
          throw error;
        }
        applied.push(file);
      }
      klz('route', 'check');
      const settings = { ...defaults };
      for (const k of generate) settings[k] = secret();
      for (const p of plans) {
        if (p.createRole) {
          klz('role', 'create', '--name', p.name, '--perms', p.permissions.join(','));
          applied.push('role ' + p.name);
        }
        if (p.createAgent) {
          klz('agent', 'register', '--name', p.name, '--role', p.name, '--sites', site, '--types', 'product');
          applied.push('agent ' + p.name);
        }
        if (p.issueToken) {
          const result = klz('token', 'create', '--agent', p.name, '--sites', site, '--types', 'product');
          ensure(typeof result.token === 'string' && result.token, 'Token issuance failed');
          settings[p.key] = result.token;
          applied.push('issued ' + p.key);
        }
      }
      if (Object.keys(settings).length) {
        ensure(read(local) === localText, 'Settings changed');
        const tmp = local + '.' + secret();
        try {
          writeFileSync(
            tmp,
            localText +
              '\n' +
              Object.entries(settings)
                .map(([k, v]) => k + '=' + v)
                .join('\n') +
              '\n',
            { mode: 0o600, flag: 'wx' },
          );
          renameSync(tmp, local);
        } finally {
          if (existsSync(tmp)) unlinkSync(tmp);
        }
        applied.push(local);
      }
      if (enable.length) {
        klz('site', 'enable-capability', '--site', site, '--feature', enable.join(','));
        applied.push('capabilities');
      }
      return {
        ok: true,
        site,
        applied,
        next: 'Restart the site server with the reviewed environment. Run payment doctor --probe.',
      };
    } finally {
      unlinkSync(lock);
    }
  }
  if (updating) issues.push('Setup incomplete. Review payment setup.');
  if (unselected.length) issues.push('Routes not selected: ' + unselected.join(', '));
  if (!pending.length) {
    klz('route', 'check');
    for (const p of plans) {
      if (!process.env[p.key]) continue;
      try {
        const result = command(
          ['doctor', '--require', p.permissions[0], ...(profile ? ['-e', profile] : [])],
          { name: p.name, value: process.env[p.key] },
        );
        ensure(result.agent === p.name && result.site === site && result.ready, 'Wrong identity');
      } catch {
        issues.push('Invalid scoped credential: ' + p.key);
      }
    }
  }
  for (const pair of modes) {
    try {
      verifyLocal(pair);
    } catch {
      issues.push('Invalid settings: ' + pair);
    }
  }
  const inventory = { sampled: 0, inStock: 0 };
  if (!unselected.length && !pending.length) {
    try {
      const products = klz(
        'content',
        'list',
        '--site',
        site,
        '--type',
        'product',
        '--status',
        'published',
        '--fields',
        'slug',
        '--limit',
        '5',
      );
      for (const { slug } of products) {
        const stock = klz('run', 'commerce.stock', '--site', site, '-p', 'productSlug=' + slug);
        inventory.sampled++;
        if (stock?.available > 0) inventory.inStock++;
      }
      if (inventory.inStock) deferredChecks.splice(deferredChecks.indexOf('Stock and published products'), 1);
      else deferredChecks.push('No available stock in the sampled products. Initialize and verify stock.');
    } catch {
      deferredChecks.push('Unable to sample stock with the current operator permissions');
    }
  }
  const probes = [];
  if (o.probe && !issues.length) {
    for (const pair of modes) {
      const nonce = randomBytes(24).toString('hex');
      const url = new URL(callback(pair));
      url.searchParams.set('probe', nonce);
      try {
        const result = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Klozon-Probe': proof(pair, nonce, 'request') },
          body: '{}',
          redirect: 'error',
          signal: AbortSignal.timeout(7000),
        });
        ensure(result.ok && (await result.json()).proof === proof(pair, nonce), 'Unexpected endpoint');
        probes.push(pair);
      } catch {
        issues.push('Callback probe failed: ' + pair);
      }
    }
  }
  return {
    ok: !issues.length,
    site,
    modes,
    inventory,
    issues,
    pending,
    enable,
    unselected,
    callbacks: plan.callbacks,
    probes,
    deferredChecks: [...plan.deferredChecks, ...(!o.probe ? ['HTTPS callback probe'] : [])],
  };
}

try {
  const result = await run();
  if (result) {
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  }
} catch (error) {
  console.log(
    JSON.stringify({
      ok: false,
      applied,
      error: error.code ? 'Payment setup failed: ' + error.code : error.message,
    }),
  );
  process.exitCode = 1;
}

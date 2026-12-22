"""Run two scoped checkout identities and independent refund approval in a scratch klz site."""
import time, socket
import json, sys, subprocess, tempfile, shutil, os
from pathlib import Path

root = Path(sys.argv[1]).resolve()
scripts = Path(__file__).parent.resolve()
for name in list(os.environ):
    if name.startswith(('KLZ_', 'KLOZON_', 'PAY_', 'ALIPAY_', 'WECHAT_')):
        del os.environ[name]
sandbox = tempfile.TemporaryDirectory()
d = Path(sandbox.name)


def run(*args):
    p = subprocess.run(['klz', *args, '--format', 'json'], cwd=d, text=True, capture_output=True)
    out = json.loads(p.stdout)
    if not out['ok']:
        sys.exit(str(out['error'])[:750])
    return out['data']

run('new', 'site', '--headless', '--git=false')
d = d / 'site'
for file in (root / 'commerce/schemas').glob('*.yaml'):
    shutil.copyfile(file, d / 'schemas' / file.name)
run('change', 'plan')
run('add', str(root / 'commerce'))
subprocess.run(['node', scripts/'payment-setup.mjs'],cwd=d,env=dict(os.environ,TEST_WORKSPACE=str(d.resolve())),check=True)
run('module','check')
run('route','check')
run('module','test','commerce')
settings=dict(line.split('=',1) for line in (d/'.env.local').read_text().splitlines() if '=' in line)

def issue(name, perms):
    run('role', 'create', '--name', name, '--perms', perms)
    return run('agent', 'register', '--name', name, '--role', name, '--sites', 'site', '--ttl', '15m', '--emit-token')['token']['token']

store = settings['PAY_CHECKOUT_TOKEN']
settle = settings['PAY_SETTLEMENT_TOKEN']
inventory = issue('inventoryreader', 'commerce:inventory:read')
operator = issue('refunduser', 'commerce:refund:write')
reviewer = issue('refundcheck', 'commerce:refund:approve,commerce:refund:write')
product = d / 'sample.json'
product.write_text(json.dumps(dict(slug='latte', title='Latte', price=12.5, currency='CNY')))
run('content', 'create', '--type', 'product', '--site', 'site', '--file', str(product))
run('content', 'set-status', '--type', 'product', '--site', 'site', '--slug', 'latte', '--to', 'published')
cmd = ('run', 'commerce.initStock', '--site', 'site', '--idempotency-key', 'initial', '-p', 'productSlug=latte', '-p', 'available=12')
run(*cmd, '--confirm', run(*cmd, '--dry-run')['confirm'])
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = str(sock.getsockname()[1])
api = subprocess.Popen(['klz', 'serve', '--port', port], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for attempt in range(100):
        try:
            with socket.create_connection(('127.0.0.1', int(port)), timeout=0.1):
                break
        except OSError:
            time.sleep(0.05)
    else:
        raise RuntimeError('Temporary klz server failed to start')
    assert api.poll() is None
    env = dict(os.environ, KLOZON_SITE='site', KLOZON_BASE_URL='http://127.0.0.1:' + port, PAY_CHECKOUT_TOKEN=store, PAY_SETTLEMENT_TOKEN=settle, REQUESTER=operator, REVIEWER=reviewer, INVENTORY=inventory)
    subprocess.run(['node', str(scripts / 'checkout-integration.mjs')], env=env, check=True)
finally:
    api.terminate()
    api.wait()
    sandbox.cleanup()

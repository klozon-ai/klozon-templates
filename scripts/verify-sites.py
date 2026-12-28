"""Exercise packed web templates with a real local klz API, SSR build and fault injection."""

import base64
import concurrent.futures
import hashlib
import json
import os
import re
import socket
import shutil
import subprocess
import tempfile
import time
import xml.etree.ElementTree as XML
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
HOST = "127.0.0.1"
KLZ = os.environ.get("KLZ_BIN", "klz")
ENV = {k: v for k, v in os.environ.items() if not k.startswith(("KLZ_", "PUBLIC_", "KLOZON_"))}


def cli(site, *args, extra=None, success=True):
    result = subprocess.run([KLZ, *args, "--format", "json"], cwd=site, capture_output=True,
                            env={**ENV, **(extra or {})}, timeout=300)
    data = json.loads(result.stdout)
    # Never include the bootstrap response or process environment in failures.
    if (result.returncode == 0 and data["ok"]) != success:
        raise AssertionError((args[:2], data.get("error")))
    return data


def read(url):
    try:
        response = urlopen(url, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        return response.status, response.headers, response.read()


@contextmanager
def fixture(handler):
    with ThreadingHTTPServer((HOST, 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://{HOST}:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


@contextmanager
def process(cwd, args, env):
    with socket.socket() as sock:
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
    proc = subprocess.Popen([s.replace("{port}", str(port)) for s in args], cwd=cwd,
                            env={**env, "HOST": HOST, "PORT": str(port)}, stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL)
    try:
        for _ in range(200):
            if proc.poll() is not None:
                raise RuntimeError(f"{args[0]} exited during startup")
            try:
                with socket.create_connection((HOST, port), timeout=0.2):
                    break
            except OSError:
                time.sleep(.05)
        else:
            raise TimeoutError(args[0])
        yield f"http://{HOST}:{port}"
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send(self, status, content, mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)


def generate(site, entry, cache):
    archive = ROOT / "artifacts/web" / Path(entry["source"]).name
    data = archive.read_bytes()
    assert entry["integrity"] == "sha256-" + base64.b64encode(hashlib.sha256(data).digest()).decode()

    class Registry(Handler):
        def do_GET(self):
            if self.path == "/templates.json":
                self.send(200, json.dumps(catalog).encode())
            elif self.path == "/" + archive.name:
                self.send(200, data, "application/gzip")
            else:
                self.send_error(404)

    with fixture(Registry) as origin:
        catalog = json.loads((ROOT / "templates.json").read_text())
        for row in catalog["web"]:
            if row["name"] == entry["name"]:
                row["source"] = origin + "/" + archive.name
        style = "minimal-light" if "minimal-light" in entry["styles"] else entry["styles"][0]
        result = cli(site, "new", "my-site", "--dir", ".", "--template", entry["name"],
                     "--locale", "zh-CN", "--style", style, "--database", "sqlite",
                     "--with-examples", "--git=false", "--non-interactive",
                     extra={"KLZ_STARTER_CATALOG": origin + "/templates.json", "KLZ_STARTER_CACHE": str(cache)})
        assert not result["data"]["warnings"] and result["data"]["exampleCounts"]


def verify_http(site, upstream):
    # Keep the singleton healthy so an early failure cannot hide a broken content read.
    pages = {}
    fault = None

    class Proxy(Handler):
        def do_GET(self):
            path = urlsplit(self.path).path
            if path.endswith("/singletons/site_config") and fault == "excluded":
                return self.send(404, b'{"ok":false,"error":{"code":"PREVIEW_SCOPE_EXCLUDED"}}')
            if ((path.startswith("/api/v1/contents/") and fault == "offline")
                    or (path.endswith("/singletons/site_config") and fault == "configuration")):
                return self.send(503, b'{"ok":false,"error":{"code":"OFFLINE","message":"fixture"}}')
            status, _, body = read(upstream + self.path)
            page = (json.loads(body).get("meta") or {}).get("pagination")
            if page:
                if fault == "later" and page["page"] == 2:
                    return self.send(503, b'{"ok":false,"error":{"code":"OFFLINE"}}')
                count, seen = pages.setdefault(path, (page["pageCount"], set()))
                seen.add(page["page"])
            self.send(status, body)

    with fixture(Proxy) as origin, process(site / "template", ["node", "dist/server/entry.mjs"], {
        "PATH": os.environ["PATH"], "KLOZON_SITE": "my-site", "KLOZON_BASE_URL": origin
    }) as web:
        def check(path, expected):
            status, headers, body = read(web + path)
            assert status == expected, (site.parent.name, path, status, expected)
            if expected == 503:
                assert "no-store" in headers["Cache-Control"]
            return body.decode()

        multi_page = []
        for path in ["/sitemap.xml", "/llms.txt"]:
            pages.clear()
            text = check(path, 200)
            assert pages, path
            for key, (count, seen) in pages.items():
                assert seen == set(range(1, max(1, count) + 1)), (path, key, count, seen)
            if path.endswith(".xml"):
                links = [urlsplit(node.text).path for node in XML.fromstring(text).findall("./{*}url/{*}loc")]
                assert links and len(links) == len(set(links))
            if any(count > 1 for count, _ in pages.values()):
                multi_page.append(path)
        for path in links:
            check(path, 200)
        check("/absent-page", 404)
        check("/en", 404)
        route_root = site / "template/src/pages"
        lists = ["/" + f.parent.name for f in route_root.rglob("*.astro") if f.name == "[...page].astro"]
        details = [p for p in links if p.endswith(".html")]
        for path in lists:
            check(path + "/0", 404)
            check(path + "/999", 404)
        for parent in {p.rsplit("/", 1)[0] for p in details}:
            check(parent + "/absent-detail.html", 404)
        if site.parent.name == "corporate-standard":
            assert len(multi_page) == 2
            assert "/products/cabinet.html" in check("/llms.txt", 200)
            # Equal timestamps are resolved by persistent IDs. A fresh site
            # has new IDs, so compare the three real pages with the API order.
            seen = set()
            for page in range(1, 4):
                status, _, body = read(upstream + f"/api/v1/contents/product?site=my-site&page={page}")
                assert status == 200
                row, = json.loads(body)["data"]
                document = check("/products" if page == 1 else f"/products/{page}", 200)
                assert row["title"] in document and f'/products/{row["slug"]}.html' in document
                seen.add(row["slug"])
            assert seen == {"cabinet", "table", "desk"}
            check("/products/4", 404)
            assert "临窗工作桌" in check("/products/desk.html", 200)
        # A failed Promise.all may leave sibling reads running. Finish collecting
        # successful request traces before injecting faults into the API.
        fault = "later"
        for path in multi_page:
            check(path, 503)
        fault = "offline"
        for path in ["/", "/about", "/sitemap.xml", "/llms.txt", *lists, *details]:
            check(path, 503)
        fault = "configuration"
        check("/", 503)
        # A development-only preview response must never enable production fallback.
        fault = "excluded"
        check("/", 503)
        print(site.parent.name, len(links), "URLs checked", flush=True)


def verify(root, entry):
    work = root / entry["name"]
    site = work / "my-site"
    site.mkdir(parents=True)
    generate(site, entry, root / "cache")
    cli(site, "template", "check", "--manifest", "template/template.manifest.json")
    if entry["name"] == "corporate-standard":
        cli(site, "change", "plan", "--gate")
        shutil.copytree(site / "schemas", work / "schemas")
        category = work / "schemas/category.yaml"
        updated, count = re.subn(r"(title: *\{type: )string", r"\1number", category.read_text())
        assert count == 1
        category.write_text(updated)
        failure = cli(site, "template", "check", "--manifest", "template/template.manifest.json",
                      "--schema-dir", str(work / "schemas"), success=False)
        assert "category.title" in failure["error"]["message"]
    cli(site, "check", "--profile", "release")
    config = work / "limited.yaml"
    config.write_text("query:\n  defaultPageSize: 1\n  maxPageSize: 1\n")
    with process(site, [KLZ, "serve", "--host", HOST, "--port", "{port}"],
                 {**ENV, "KLZ_CONFIG": str(config)}) as api:
        verify_http(site, api)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    with tempfile.TemporaryDirectory(prefix="klz-sites-") as temp:
        entries = json.loads((ROOT / "templates.json").read_text())["web"]
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(verify, Path(temp), entry) for entry in entries]
            for job in futures:
                job.result()

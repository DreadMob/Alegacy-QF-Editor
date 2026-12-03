#!/usr/bin/env python3
"""Drive the built editor in headless Chromium and send its commands to Rust."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from queue import Empty, Queue
import shutil
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


def run_browser(directory, output_zip):
    results = Queue(maxsize=1)
    scratch = Path(directory)
    packs = scratch / "packs"
    packs.mkdir()
    backups = scratch / "backups"
    shape_root = scratch / "fixture-game"
    shape = shape_root / "assets" / "survival" / "shapes" / "entity" / "humanoid" / "workflow.json"
    shape.parent.mkdir(parents=True)
    shape.write_text('{"elements":[]}', encoding="utf-8")
    (shape_root / "VintagestoryAPI.dll").touch()
    directory_choices = iter((shape_root, packs / "AtlasPack" / "assets" / "editoratlas" / "config"))
    command_env = {**os.environ, "AQE_TEST_BACKUPS": str(backups)}
    bridge_name = "editor_test_bridge.exe" if os.name == "nt" else "editor_test_bridge"
    bridge = ROOT / "src-tauri" / "target" / "debug" / "examples" / bridge_name
    dist = ROOT / "dist"
    fixture = ROOT / "tests" / "browser" / "precision.json"
    browser = os.environ.get("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
    if not browser:
        raise SystemExit("Install Chromium or set CHROMIUM to the browser executable.")

    def invoke(request):
        return subprocess.run([bridge], input=json.dumps(request), encoding="utf-8", env=command_env,
                              capture_output=True, timeout=15)

    seeded = invoke({"command": "create_quest_pack", "args": {
        "questsRoot": str(packs), "packName": "BackupPack", "domain": "backup",
    }})
    if seeded.returncode:
        raise SystemExit(seeded.stderr.strip())

    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def send_json(self, value, status=200):
            payload = json.dumps(value).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            if self.path == "/":
                setup = f"window.editorTest = {json.dumps({'packs': packs.as_posix()})};"
                scripts = "\n".join(
                    (ROOT / "tests" / "browser" / name).read_text(encoding="utf-8")
                    for name in ("editor-workflows.js", "editor-smoke.js")
                )
                html = (dist / "index.html").read_text(encoding="utf-8")
                page = html.replace("<head>", f"<head><script>{setup}\n{scripts}</script>").encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(page)))
                self.end_headers()
                self.wfile.write(page)
            else:
                super().do_GET()

        def do_POST(self):
            request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            if self.path == "/result":
                results.put_nowait(request)
                self.send_json(None)
                return
            if self.path != "/invoke":
                self.send_error(404)
                return
            if request["command"] == "plugin:dialog|save":
                self.send_json(str(scratch / "editor-generated.zip"))
                return
            if request["command"] == "plugin:dialog|open":
                options = request["args"].get("options", {})
                if options.get("directory"):
                    choice = next(directory_choices, None)
                    self.send_json(str(choice) if choice else None)
                    return
                extensions = {ext for entry in options.get("filters", []) for ext in entry["extensions"]}
                source = scratch / "editor-generated.zip" if "zip" in extensions else fixture
                self.send_json(str(source))
                return
            if request["command"] == "backup_folder":
                self.send_json(str(backups))
                return
            proc = invoke(request)
            if proc.returncode:
                self.send_json({"error": proc.stderr.strip()}, status=400)
            else:
                self.send_json(json.loads(proc.stdout))

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=dist)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        flags = ["--headless", "--disable-gpu", "--disable-background-networking", "--no-first-run",
                 "--disable-dev-shm-usage", f"--user-data-dir={scratch / 'chromium'}"]
        if os.environ.get("AQE_CHROMIUM_NO_SANDBOX") == "1":
            flags.append("--no-sandbox")
        try:
            with (scratch / "chromium.log").open("w+") as log:
                process = subprocess.Popen([browser, *flags, f"http://127.0.0.1:{server.server_port}/"],
                                           stdout=log, stderr=log)
                try:
                    result = results.get(timeout=90)
                except Empty:
                    log.seek(0)
                    raise SystemExit(f"Browser result timed out.\n{log.read()[-3000:]}") from None
                finally:
                    process.terminate()
                    try:
                        process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
        finally:
            server.shutdown()
            thread.join()
    if result.get("error"):
        raise SystemExit(result["error"])
    bundle = scratch / "editor-generated.zip"
    if not bundle.is_file():
        raise SystemExit("The browser run did not export a quest pack.")
    with ZipFile(bundle) as archive:
        manifest = json.loads(archive.read("modinfo.json"))
        if archive.testzip() is not None or manifest["modid"] != "editoratlas" or not manifest["authors"]:
            raise SystemExit("The ZIP or its mod manifest is invalid.")
    if not any(json.loads(path.read_text(encoding="utf-8"))["cooldown"] == 0
               for path in backups.glob("*/precision.json.*")):
        raise SystemExit("Saving the precision quest did not retain a backup of the original.")
    with ZipFile(packs / "reviewed-pack.zip") as archive:
        names = archive.namelist()
        if any(name.startswith(".snapshots/") for name in names):
            raise SystemExit("Export included local snapshots.")
        expected = "assets/editoratlas/config/quests/workflow/workflow-quest.json"
        if json.loads(archive.read(expected))["cooldown"] != 37:
            raise SystemExit("The ZIP did not contain the saved quest edit.")
    if output_zip:
        shutil.copyfile(bundle, output_zip)
    for check in result["checks"]:
        print(f"PASS {check}")
    print("PASS backup of original file and verified contents of the edited pack's ZIP")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack-out", type=Path, help="Copy the emitted ZIP here for Atlas.")
    args = parser.parse_args()
    with TemporaryDirectory(prefix="aqe-browser-") as directory:
        run_browser(directory, args.pack_out)

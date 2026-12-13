"""Run a local-only edition from its own extracted directory."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def list_directory(self, path):
        self.send_error(404)


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    if not (root / "collection.json").exists():
        raise SystemExit("Extract the complete archive first.")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root))) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(url, "   Ctrl+C to stop", flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

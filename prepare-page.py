from pathlib import Path
import sys


source = Path(sys.argv[1]).read_text().replace(
    "https://unpkg.com/xterm-pty/index.js", "https://unpkg.com/xterm-pty@0.13.0/index.js"
).replace("try { FS.mkdir(", "try { mod.FS.mkdir(")
source = source.replace(
    '<div id="terminal"></div>',
    '<p><a href="./game-files.html">Chọn thư mục game</a></p><div id="terminal"></div>',
)
anchor = "      xterm.loadAddon(master);"
if source.count(anchor) != 1:
    raise SystemExit("Unsupported container2wasm example: xterm setup changed.")

instrumentation = """
      const write = xterm.write.bind(xterm);
      const decoder = new TextDecoder();
      let tail = "";
      xterm.write = (data, callback) => {
          const text = typeof data === "string" ? data : decoder.decode(data, { stream: true });
          window.guestOutput = ((window.guestOutput || "") + text).slice(-16000);
          tail += text;
          if (/^WGL_PROBE_PASS\\r?$/m.test(tail)) window.wglProbePassed = true;
          tail = tail.slice(-64);
          return write(data, callback);
      };

"""
Path(sys.argv[2]).write_text(source.replace(anchor, instrumentation + anchor))

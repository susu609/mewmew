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
      // The local Wine probe runs without a WebSocket network backend.
      const networkArgs = [
        "-netdev", "socket,id=vmnic,connect=127.0.0.1:8888",
        "-device", "virtio-net-pci,netdev=vmnic",
      ];
      Module.arguments = Module.arguments.filter((arg, index, args) => {
          const offset = networkArgs.indexOf(arg);
          return offset < 0 || !networkArgs.every((value, i) => args[index - offset + i] === value);
      });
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

# Mewgenics WebAssembly compatibility probe

This experiment checks whether an x86-64 Windows program can render through
Wine and OpenGL in QEMU WebAssembly. It uses an original synthetic program
and does not require any Mewgenics files.

## Run

Install Docker with Buildx, Python 3 and container2wasm 0.8.5. Clone
[container2wasm](https://github.com/container2wasm/container2wasm) at tag v0.8.5
to obtain its browser example.

```sh
./build-web.sh /path/to/container2wasm/examples/emscripten-simple
python3 serve.py
```

Open http://127.0.0.1:8082 in a browser with WebAssembly and
SharedArrayBuffer support. The upstream terminal page fetches dependencies
from unpkg. The local server supplies cross-origin isolation headers.

The build script runs the container directly first and then builds the
browser bundle. In either environment, `WGL_PROBE_PASS` means the synthetic
Windows process created a WGL context, cleared a buffer to magenta, read
back the expected RGB values, and swapped buffers. In the browser, the
terminal reports those results from the guest. The Xvfb framebuffer itself
is not displayed in the page. A successful result does not establish game
compatibility, interactive display, input, audio, or playable performance.

## Automated browser verification

With the server running, install Playwright and its Chromium browser, then
run the verifier. Set `CHROMIUM_PATH` to use an existing Chromium executable.

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node verify-browser.cjs
```

The verifier waits up to five minutes for the guest's success marker and
returns a failing exit status if Chromium cannot boot the guest or the
probe cannot complete. The browser build requires substantial free Docker
storage, especially with the VFS storage driver. A build that stops with
`no space left on device` has not reached browser verification.

The **Browser probe** workflow can also run this verification on a GitHub
Actions Linux runner. It is manually dispatched and emits the Chromium
result in the job log. It does not upload any game files.

## Large local file verification

Run `node verify-large-file.cjs` after installing Playwright and Chromium.
The test creates a sparse 5,134,616,316-byte file and removes it afterward.
It selects the file through a browser file input and checks that a Web
Worker can read small byte ranges at the start, across 4 GiB, and at the
end using `File.slice()`. The workflow runs this check before building the
emulator. The check covers the browser file API. A guest filesystem bridge
still needs to pass these offsets through to Wine and the Windows process.

## Select a local game folder

The generated page links to **Chọn thư mục game**. Select the installed
folder containing Mewgenics.exe, resources.gpak, and steam_api64.dll.
The browser checks the selection and can read ranges from the local files.
This page currently tests browser file access. Connecting it to the Wine
guest and launching the game are pending. The build uses synthetic probe
files and does not package the selected game folder.

## Browser runtime status

The container2wasm baseline must boot Linux and emit `Chromium: WGL_PROBE_PASS`
before the legacy OpenGL probe counts as passing in the browser. CI exposed
a WebAssembly indirect-call type mismatch in GLib's `g_slist_sort` while
QEMU was enumerating NIC models. The build adapts the two-argument comparator
to the three-argument callback with an explicitly typed wrapper.

The probe reports OpenGL and GLSL versions. Game compatibility still needs
a native 4.4 context and a rendered GLSL 4.40 frame, followed by a guest-side
read across 4 GiB, interactive display, and original game startup. Local
game files must stay outside the packaged runtime.

Boxedwine64 is an alternative worth testing with the same Windows probe:
its upstream browser demo reports Wine64 and hardware-accelerated WebGL2,
while OpenGL 4.4 support and large-file access remain to be verified.
WebWindows and ExeBrowser provide additional reference points for native
Windows executables in a tab. None of these upstream demos establishes
Mewgenics compatibility.

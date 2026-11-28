FROM debian:bookworm-slim AS compiler
RUN apt-get update && apt-get install -y --no-install-recommends gcc-mingw-w64-x86-64 && rm -rf /var/lib/apt/lists/*
COPY probe.c /src/probe.c
RUN x86_64-w64-mingw32-gcc -std=c11 -Wall -Wextra -O2 /src/probe.c -o /probe.exe -lopengl32 -lgdi32 -luser32

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends wine64 xvfb xauth libgl1-mesa-dri && rm -rf /var/lib/apt/lists/*
COPY --from=compiler /probe.exe /probe.exe
ENV WINEARCH=win64 WINEPREFIX=/tmp/wine-probe WINEDEBUG=-all LIBGL_ALWAYS_SOFTWARE=1 GALLIUM_DRIVER=softpipe
ENTRYPOINT ["xvfb-run", "-a", "-s", "-screen 0 640x480x24 +extension GLX", "/usr/lib/wine/wine64", "/probe.exe"]

#include <windows.h>
#include <GL/gl.h>
#include <stdio.h>

static int verify_large_file(const char *path)
{
    HANDLE file = CreateFileA(path, GENERIC_READ, FILE_SHARE_READ, NULL,
                              OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) {
        fprintf(stderr, "CreateFile failed: %lu\n", GetLastError());
        return 5;
    }

    LARGE_INTEGER size;
    LARGE_INTEGER position = { .QuadPart = 4294967294LL };
    unsigned char bytes[4];
    DWORD count = 0;
    BOOL read_ok = GetFileSizeEx(file, &size) &&
                   SetFilePointerEx(file, position, NULL, FILE_BEGIN) &&
                   ReadFile(file, bytes, sizeof(bytes), &count, NULL);
    CloseHandle(file);

    if (!read_ok || size.QuadPart != 5134616316LL || count != sizeof(bytes) ||
        bytes[0] != 5 || bytes[1] != 6 || bytes[2] != 7 || bytes[3] != 8) {
        fputs("Windows file read across 4 GiB failed\n", stderr);
        return 6;
    }
    puts("WIN64_LARGE_FILE_PROBE_PASS");
    return 0;
}

int main(void)
{
    char path[MAX_PATH];
    DWORD length = GetEnvironmentVariableA("PROBE_LARGE_FILE", path, sizeof(path));
    if (length >= sizeof(path)) {
        fputs("PROBE_LARGE_FILE path is too long\n", stderr);
        return 5;
    }
    if (length != 0) {
        int result = verify_large_file(path);
        if (result != 0) {
            return result;
        }
    }

    HWND window = CreateWindowA("STATIC", "OpenGL probe", WS_OVERLAPPEDWINDOW,
                               0, 0, 128, 128, NULL, NULL, GetModuleHandle(NULL), NULL);
    if (!window) {
        fprintf(stderr, "CreateWindow failed: %lu\n", GetLastError());
        return 1;
    }

    ShowWindow(window, SW_SHOW);
    HDC dc = GetDC(window);
    PIXELFORMATDESCRIPTOR format = {
        .nSize = sizeof(format),
        .nVersion = 1,
        .dwFlags = PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL | PFD_DOUBLEBUFFER,
        .iPixelType = PFD_TYPE_RGBA,
        .cColorBits = 24
    };
    int pixel_format = ChoosePixelFormat(dc, &format);
    if (!pixel_format || !SetPixelFormat(dc, pixel_format, &format)) {
        fprintf(stderr, "SetPixelFormat failed: %lu\n", GetLastError());
        return 2;
    }

    HGLRC context = wglCreateContext(dc);
    if (!context || !wglMakeCurrent(dc, context)) {
        fprintf(stderr, "WGL context creation failed: %lu\n", GetLastError());
        return 3;
    }

    printf("GL_VERSION: %s\n", glGetString(GL_VERSION));
    printf("GL_VENDOR: %s\n", glGetString(GL_VENDOR));
    printf("GLSL_VERSION: %s\n", glGetString(0x8B8C));

    unsigned char pixel[4] = {0};
    glClearColor(1, 0, 1, 1);
    glClear(GL_COLOR_BUFFER_BIT);
    glReadPixels(1, 1, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, pixel);
    GLenum error = glGetError();
    BOOL presented = SwapBuffers(dc);
    printf("WGL renderer: %s\n", glGetString(GL_RENDERER));
    printf("WGL pixel: %u %u %u %u\n", pixel[0], pixel[1], pixel[2], pixel[3]);

    wglMakeCurrent(NULL, NULL);
    wglDeleteContext(context);
    ReleaseDC(window, dc);
    DestroyWindow(window);
    if (error != GL_NO_ERROR || !presented ||
        pixel[0] != 255 || pixel[1] != 0 || pixel[2] != 255) {
        fprintf(stderr, "Frame verification failed: GL error %u, SwapBuffers %d\n",
                (unsigned int)error, (int)presented);
        return 4;
    }
    puts("WGL_PROBE_PASS");
    return 0;
}

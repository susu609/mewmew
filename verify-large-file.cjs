const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const size = 5_134_616_316;
const boundary = 2 ** 32;
const samples = [
    { offset: 0, bytes: [1, 2, 3, 4] },
    { offset: boundary - 2, bytes: [5, 6, 7, 8] },
    { offset: size - 4, bytes: [9, 10, 11, 12] },
];

async function main() {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'large-file-probe-'));
    try {
        const filename = path.join(directory, 'test.gpak');
        const file = await fs.open(filename, 'wx');
        try {
            await file.truncate(size);
            for (const { offset, bytes } of samples) {
                const result = await file.write(Buffer.from(bytes), 0, bytes.length, offset);
                assert.equal(result.bytesWritten, bytes.length);
            }
        } finally {
            await file.close();
        }

        const browser = await chromium.launch({
            executablePath: process.env.CHROMIUM_PATH || undefined,
        });
        try {
            const page = await browser.newPage();
            await page.route('http://localhost/large-file-probe', (route) =>
                route.fulfill({ contentType: 'text/html', body: '<input type="file">' }),
            );
            await page.goto('http://localhost/large-file-probe');
            await page.locator('input').setInputFiles(filename);
            const result = await page.evaluate(async (ranges) => {
                const selected = document.querySelector('input').files[0];
                const url = URL.createObjectURL(new Blob([`
                    self.onmessage = async ({ data: { file, ranges } }) => {
                        try {
                            const samples = [];
                            for (const { offset, length } of ranges) {
                                const buffer = await file.slice(offset, offset + length).arrayBuffer();
                                samples.push(Array.from(new Uint8Array(buffer)));
                            }
                            self.postMessage({ size: file.size, samples });
                        } catch (error) {
                            self.postMessage({ error: error.message });
                        }
                    };
                `], { type: 'text/javascript' }));
                const worker = new Worker(url);
                try {
                    return await new Promise((resolve, reject) => {
                        const timer = setTimeout(() => reject(new Error('File read timed out')), 15000);
                        worker.onmessage = ({ data }) => {
                            clearTimeout(timer);
                            resolve(data);
                        };
                        worker.onerror = (event) => {
                            clearTimeout(timer);
                            reject(new Error(event.message));
                        };
                        worker.postMessage({ file: selected, ranges });
                    });
                } finally {
                    worker.terminate();
                    URL.revokeObjectURL(url);
                }
            }, samples.map(({ offset, bytes }) => ({ offset, length: bytes.length })));

            assert.equal(result.error, undefined);
            assert.equal(result.size, size);
            assert.deepEqual(result.samples, samples.map(({ bytes }) => bytes));
            console.log('Chromium: LARGE_FILE_PROBE_PASS (5,134,616,316 bytes; crossed 4 GiB)');
        } finally {
            await browser.close();
        }
    } finally {
        await fs.rm(directory, { recursive: true, force: true });
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

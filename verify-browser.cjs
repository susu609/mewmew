const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || undefined,
    });
    try {
        const page = await browser.newPage();
        page.on('console', (message) => {
            if (message.type() !== 'debug') console.log(`Browser ${message.type()}: ${message.text()}`);
        });
        let browserError;
        page.on('pageerror', (error) => {
            console.error(error.stack || error.message);
            if (error.name === 'RuntimeError') browserError = error;
        });
        page.on('requestfailed', (request) => {
            console.error(request.url(), request.failure()?.errorText);
        });
        await page.addInitScript(() => {
            // Capture terminal output before xterm scrolls earlier rows off screen.
            window.wglProbePassed = false;
        });
        await page.goto('http://127.0.0.1:8082/', { waitUntil: 'domcontentloaded' });
        assert(await page.evaluate(() => crossOriginIsolated), 'Cross-origin isolation is required');
        try {
            const deadline = Date.now() + 300000;
            while (!await page.evaluate(() => window.wglProbePassed)) {
                if (browserError) throw browserError;
                if (Date.now() >= deadline) throw new Error('Timed out waiting for WGL_PROBE_PASS');
                await new Promise((resolve) => setTimeout(resolve, 250));
            }
        } catch (error) {
            const output = await page.evaluate(() => window.guestOutput || '').catch(() => '');
            console.error(output ? `Guest terminal tail: ${JSON.stringify(output)}` : 'No guest terminal output captured.');
            throw error;
        }
        console.log('Chromium: WGL_PROBE_PASS');
    } finally {
        await browser.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

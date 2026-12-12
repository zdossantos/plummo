import { defineConfig } from '@playwright/test';
const port = process.env.E2E_PORT;
if (!/^\d+$/.test(port ?? '') || process.env.DB_DATABASE !== 'plummo_testing')
    throw Error('Run bun run test:e2e');
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
    testDir: '.',
    outputDir: '../../test-results/e2e-' + port,
    fullyParallel: true,
    workers: 1,
    timeout: 150_000,
    expect: { timeout: 10_000 },
    reporter: 'list',
    use: {
        baseURL,
        locale: 'en-US',
        reducedMotion: 'reduce',
        actionTimeout: 10_000,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    webServer: {
        cwd: '../../public',
        env: { PHP_CLI_SERVER_WORKERS: '4' },
        command:
            'php -d variables_order=EGPCS -d opcache.enable_cli=1 -S 127.0.0.1:' +
            port +
            ' ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php',
        url: baseURL + '/up',
        stderr: 'ignore',
    },
});

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Every file under a folder, as paths relative to it. */
const walk = (dir: string, root = dir): string[] =>
    readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        return statSync(full).isDirectory() ? walk(full, root) : [relative(root, full).split('\\').join('/')];
    });

/**
 * Writes dist/sw.js after the build: a service worker that precaches every built file (the
 * game, the icons, the manifest) so the console opens and plays offline once installed. Its
 * cache name is a hash of the build, so each deploy replaces the old cache.
 */
const serviceWorker = (): Plugin => {
    let outDir = 'dist';
    return {
        name: 'quesillo-service-worker',
        apply: 'build',
        configResolved(config) {
            outDir = config.build.outDir;
        },
        closeBundle() {
            const files = walk(outDir).filter((f) => f !== 'sw.js' && !f.endsWith('.map'));
            const hash = createHash('sha256');
            for (const f of files.sort()) hash.update(f).update(readFileSync(join(outDir, f)));
            const version = hash.digest('hex').slice(0, 12);
            const template = readFileSync('src/sw-template.js', 'utf8');
            const sw = template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files.map((f) => './' + f)]));
            writeFileSync(join(outDir, 'sw.js'), sw);
        },
    };
};

export default defineConfig({
    base: './',
    build: { target: 'es2022' },
    esbuild: { target: 'es2022' },
    optimizeDeps: { esbuildOptions: { target: 'es2022' } },
    plugins: [serviceWorker()],
});

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { defineConfig, type Plugin, type Rollup } from 'vite';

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

/**
 * Writes into index.html (window.__CARGA__) which files each piece downloaded later needs, and
 * their size in bytes, so src/descarga.ts can show a real progress bar. The pieces are the files
 * under src/ that are import()ed ('main', 'cartuchos/mitosis', ...) and the engine's renderers
 * ('render:webgpu', 'render:webgl2'). What the page loads first (src/boot.ts) is left out.
 */
const loadManifest = (): Plugin => ({
    name: 'quesillo-carga',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
        const chunks = Object.values(bundle).filter((c): c is Rollup.OutputChunk => c.type === 'chunk');
        const byName = new Map(chunks.map((c) => [c.fileName, c]));
        /** A chunk and every chunk it imports, by file name. */
        const closure = (c: Rollup.OutputChunk, into = new Set<string>()) => {
            if (into.has(c.fileName)) return into;
            into.add(c.fileName);
            for (const f of c.imports) {
                const dep = byName.get(f);
                if (dep) closure(dep, into);
            }
            return into;
        };
        const first = new Set<string>();
        for (const c of chunks) if (c.isEntry) closure(c, first);
        const src = resolve('src');
        const manifest: Record<string, { f: string; b: number }[]> = {};
        for (const c of chunks) {
            if (!c.isDynamicEntry || !c.facadeModuleId) continue;
            const renderer = /\/(webgpu|webgl2)-[^/]*\.js$/.exec(c.facadeModuleId);
            const rel = relative(src, c.facadeModuleId).split('\\').join('/');
            const key = renderer ? 'render:' + renderer[1] : rel.startsWith('..') ? null : rel.replace(/\.[tj]s$/, '');
            if (!key) continue;
            manifest[key] = [...closure(c)].filter((f) => !first.has(f)).map((f) => ({ f, b: Buffer.byteLength((byName.get(f) as Rollup.OutputChunk).code) }));
        }
        const html = bundle['index.html'];
        if (html?.type === 'asset') html.source = String(html.source).replace('<!--carga-->', `<script>window.__CARGA__=${JSON.stringify(manifest)}</script>`);
    },
});

export default defineConfig({
    base: './',
    build: { target: 'es2022' },
    esbuild: { target: 'es2022' },
    optimizeDeps: { esbuildOptions: { target: 'es2022' } },
    plugins: [loadManifest(), serviceWorker()],
    // `pnpm estadisticas` in another terminal serves the dashboard and counts visits in dev too
    server: { proxy: { '/api': 'http://127.0.0.1:3001', '/admin': 'http://127.0.0.1:3001' } },
});

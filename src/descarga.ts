// Downloads a piece of the console (the console itself, or one game) and says how far it has got.
//
// At build time vite.config.ts writes into index.html which files each piece needs and how many
// bytes each one has (window.__CARGA__). Here they are fetched while their bytes are counted, so
// the progress bar is real; then the import() that follows finds them already in the browser's
// cache. In development there is no list: the import() runs straight away and the bar jumps.

type TArchivo = { f: string; b: number };

declare global {
    interface Window {
        __CARGA__?: Record<string, TArchivo[]>;
    }
}

/** Files already downloaded, so two pieces that share one only count it once. */
const bajados = new Set<string>();

/** Fetches one file, calling `sumar` with each block of bytes that arrives. */
const bajar = async (a: TArchivo, sumar: (n: number) => void) => {
    let contado = 0;
    try {
        const res = await fetch(new URL(a.f, document.baseURI));
        if (res.ok && res.body) {
            const reader = res.body.getReader();
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                // the build counted the file uncompressed, and so does the stream: never past its size
                const n = Math.min(value.byteLength, a.b - contado);
                contado += n;
                sumar(n);
            }
        } else await res.arrayBuffer().catch(() => {});
        bajados.add(a.f);
    } catch {
        // offline or a hiccup: the import() that follows tries again and reports the error
    }
    sumar(a.b - contado);
};

/**
 * Downloads every file the named pieces need, reporting progress from 0 to 1.
 * The names are paths under src/ without the extension ('main', 'cartuchos/mitosis'), or a
 * renderer ('render:webgpu', 'render:webgl2').
 */
export const descargar = async (claves: string[], alAvanzar: (avance: number) => void) => {
    const lista = new Map<string, TArchivo>();
    for (const clave of claves) for (const a of window.__CARGA__?.[clave] ?? []) if (!bajados.has(a.f)) lista.set(a.f, a);
    const total = [...lista.values()].reduce((s, a) => s + a.b, 0);
    let hecho = 0;
    alAvanzar(0);
    await Promise.all([...lista.values()].map((a) => bajar(a, (n) => alAvanzar(total ? (hecho += n) / total : 1))));
    alAvanzar(1);
};

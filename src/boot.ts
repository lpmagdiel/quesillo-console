// The first file the page loads, and a tiny one: it shows the loading bar while the engine, the
// menu and the casing download (main.ts and what it imports), then starts them. The games
// themselves are only downloaded when they are picked (src/cartuchos.ts).
import { descargar } from './descarga';
import { errorDeCarga, mostrarAvance } from './pantalla-carga';

type TGpu = { requestAdapter: () => Promise<unknown> };

/** The engine draws with WebGPU where the device has it, otherwise WebGL2: fetch the one it will use. */
const renderer = async () => {
    const gpu = (navigator as Navigator & { gpu?: TGpu }).gpu;
    const adapter = gpu ? await gpu.requestAdapter().catch(() => null) : null;
    return adapter ? 'render:webgpu' : 'render:webgl2';
};

renderer()
    .then((render) => {
        // the dashboard counts which renderer visitors get (src/estadisticas.ts)
        (window as Window & { __render?: string }).__render = render;
        return render;
    })
    .then((render) => descargar(['main', render], (p) => mostrarAvance(p * 0.95)))
    .then(() => import('./main'))
    .catch((error: unknown) => {
        console.error(error);
        errorDeCarga();
    });

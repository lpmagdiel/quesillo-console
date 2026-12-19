// Anonymous visit counts for the admin dashboard (server/estadisticas.mjs). The console sends one
// tiny beacon after it is on screen, and one when a game is opened: no cookies, no ids, and
// sendBeacon never makes the game wait (it is sent in the background, even if the page closes).
// Only the built console sends them (not `pnpm dev`, unless ?estadisticas is in the address), and
// never when the browser asks not to be tracked.
import { MOBILE } from './screen';

const query = new URLSearchParams(location.search);
const ACTIVO =
    (import.meta.env.PROD || query.has('estadisticas')) &&
    typeof navigator.sendBeacon === 'function' &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl &&
    navigator.doNotTrack !== '1';
const URL_VISITA = new URL('api/visita', location.href).href;
const VISTO_KEY = 'quesillo-visto';

const enviar = (datos: Record<string, unknown>) => {
    if (!ACTIVO) return;
    try {
        // text/plain: a "simple" request, nothing to negotiate before it goes out
        navigator.sendBeacon(URL_VISITA, new Blob([JSON.stringify(datos)], { type: 'text/plain' }));
    } catch {}
};

/** Today's date on this device, to tell the first visit of the day (and ever) from a reload. */
const hoy = () => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

/** Counts this visit, once the console is on screen. `render` is the renderer boot.ts picked. */
export const contarVisita = (render: string) => {
    if (!ACTIVO) return;
    const enCalma = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 2000));
    enCalma(() => {
        let visto: string | null = null;
        try {
            visto = localStorage.getItem(VISTO_KEY);
            localStorage.setItem(VISTO_KEY, hoy());
        } catch {}
        let origen = '';
        try {
            const ref = document.referrer ? new URL(document.referrer) : null;
            if (ref && ref.host !== location.host) origen = ref.host.replace(/^www\./, '');
        } catch {}
        enviar({
            t: 'v',
            hoy: visto !== hoy() ? 1 : 0,
            nuevo: visto === null ? 1 : 0,
            m: MOBILE ? 1 : 0,
            a: matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone ? 1 : 0,
            r: render.replace('render:', ''),
            l: navigator.language,
            o: origen,
            w: Math.round(screen.width),
        });
    });
};

const contados = new Set<string>();
/** Counts a game opened (once per game each time the page is loaded). */
export const contarJuego = (id: string) => {
    if (contados.has(id)) return;
    contados.add(id);
    enviar({ t: 'j', j: id });
};

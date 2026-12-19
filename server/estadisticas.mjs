// Quesillo Console's visit statistics: a tiny server with no dependencies, apart from the console.
// nginx serves the console as before and passes only /api/ and /admin here, so the games never
// wait on it. What it keeps is counts by day (visits, visitors, countries, games, devices...),
// never an IP, an id or anything else that points to a person.
//
//   POST /api/visita        the console's one beacon per page load, and one per game opened
//   GET  /admin             the dashboard (asks for the password)
//   GET  /api/estadisticas  the counts the dashboard draws (same password)
//
// Settings (environment): ADMIN_PASSWORD (without it the dashboard stays closed), PORT (3001),
// DATA_DIR (where estadisticas.json is kept, ./datos), GEO_DB (the DB-IP country .mmdb),
// TZ_ESTADISTICAS (the time zone days and hours are counted in, America/Managua).
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual, createHash } from 'node:crypto';
import { abrirMmdb } from './mmdb.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const DATA_DIR = process.env.DATA_DIR || join(AQUI, 'datos');
const ARCHIVO = join(DATA_DIR, 'estadisticas.json');
const GEO_DB = process.env.GEO_DB || join(AQUI, 'geo', 'dbip-country.mmdb');
const ZONA = process.env.TZ_ESTADISTICAS || 'America/Managua';
const CLAVE = process.env.ADMIN_PASSWORD || '';
/** Days of history kept. */
const DIAS_GUARDADOS = 400;
/** Different values a list (referrers, languages...) keeps per day; the rest add up in "otros". */
const MAX_CLAVES = 60;

// ---- the country of an IP ----
let geo = null;
try {
    geo = abrirMmdb(GEO_DB);
    console.log(`[estadisticas] países con ${GEO_DB} (${geo.meta.database_type}, ${new Date(geo.meta.build_epoch * 1000).toISOString().slice(0, 10)})`);
} catch (e) {
    console.warn(`[estadisticas] sin base de países (${e.message}): se contarán como "??"`);
}
const paisDe = (req, ip) => {
    // behind Cloudflare (or similar) the country already comes in a header
    const cabecera = req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-country-code'];
    if (typeof cabecera === 'string' && /^[A-Z]{2}$/i.test(cabecera) && cabecera.toUpperCase() !== 'XX') return cabecera.toUpperCase();
    const r = geo && ip ? geo.buscar(ip) : null;
    const c = r?.country_code ?? r?.country?.iso_code;
    return typeof c === 'string' ? c.toUpperCase() : '??';
};

/** The visitor's IP, only to look up the country and to slow down floods. It is never stored. */
const ipDe = (req) => {
    const real = req.headers['x-real-ip'];
    if (typeof real === 'string' && real) return real.trim();
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
    return req.socket.remoteAddress ?? '';
};

// ---- the counts ----
/** { dias: { 'YYYY-MM-DD': TDia }, desde: 'YYYY-MM-DD' } */
let datos = { dias: {}, desde: null };
try {
    if (existsSync(ARCHIVO)) datos = JSON.parse(readFileSync(ARCHIVO, 'utf8'));
} catch (e) {
    console.error('[estadisticas] no se pudo leer', ARCHIVO, e.message);
    // keep the broken file aside instead of writing over it
    try {
        renameSync(ARCHIVO, ARCHIVO + '.roto-' + Date.now());
    } catch {}
}
let cambiado = false;

const fechaHora = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
const ahoraLocal = () => {
    const p = Object.fromEntries(fechaHora.formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24 };
};

const diaNuevo = () => ({
    visitas: 0,
    visitantes: 0,
    nuevos: 0,
    juegos: 0,
    horas: Array(24).fill(0),
    paises: {},
    porJuego: {},
    dispositivo: {},
    sistema: {},
    navegador: {},
    app: {},
    render: {},
    idioma: {},
    origen: {},
    pantalla: {},
});
const dia = (d) => {
    if (!datos.dias[d]) {
        datos.dias[d] = diaNuevo();
        datos.desde ??= d;
        // forget the oldest days
        const dias = Object.keys(datos.dias).sort();
        for (const viejo of dias.slice(0, Math.max(0, dias.length - DIAS_GUARDADOS))) delete datos.dias[viejo];
    }
    return datos.dias[d];
};
const sumar = (mapa, clave, n = 1) => {
    if (!clave) return;
    const k = clave in mapa || Object.keys(mapa).length < MAX_CLAVES ? clave : 'otros';
    mapa[k] = (mapa[k] ?? 0) + n;
};

/** Operating system and browser, roughly, from the user agent. */
const sistemaDe = (ua) =>
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile\//.test(ua)) ? 'iOS'
        : /Android/.test(ua) ? 'Android'
        : /Windows/.test(ua) ? 'Windows'
        : /CrOS/.test(ua) ? 'ChromeOS'
        : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
        : /Linux/.test(ua) ? 'Linux'
        : 'Otro';
const navegadorDe = (ua) =>
    /Edg\//.test(ua) ? 'Edge'
        : /OPR\/|Opera/.test(ua) ? 'Opera'
        : /SamsungBrowser/.test(ua) ? 'Samsung'
        : /FxiOS|Firefox\//.test(ua) ? 'Firefox'
        : /CriOS|Chrome\//.test(ua) ? 'Chrome'
        : /Safari\//.test(ua) ? 'Safari'
        : 'Otro';
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|node-fetch|axios/i;

/** The games the console has (src/cartuchos.ts), so nothing else can be counted as one. */
const JUEGOS = new Set(['linfocito', 'mitosis', 'tanquetas', 'robanavidad', 'volcanazo', 'carreta', 'comando', 'alvuelo', 'salceniza', 'chocoyos', 'raya', 'toro', 'fritanga', 'ascensor', 'correo', 'eco', 'cadejo', 'bloques', 'soplo', 'lava', 'chicha', 'brujula', 'tuani', 'disco', 'guardabarranco']);
const texto = (v, max = 40) => (typeof v === 'string' ? v.replace(/[^\w.\-:áéíóúñ ]/gi, '').slice(0, max) : '');

/** The last few minutes of visits, to show how many people are playing now. */
const recientes = [];
const VENTANA_RECIENTE = 15 * 60_000;

const contar = (req, cuerpo) => {
    const ua = String(req.headers['user-agent'] ?? '');
    if (BOT.test(ua)) return;
    const ip = ipDe(req);
    const { dia: hoy, hora } = ahoraLocal();
    const d = dia(hoy);
    if (cuerpo.t === 'j') {
        const j = texto(cuerpo.j, 20);
        if (!JUEGOS.has(j)) return;
        d.juegos++;
        sumar(d.porJuego, j);
    } else {
        d.visitas++;
        d.horas[hora]++;
        if (cuerpo.hoy) d.visitantes++;
        if (cuerpo.nuevo) d.nuevos++;
        // countries, devices and the rest count each visitor once a day, not each reload
        if (cuerpo.hoy) {
            sumar(d.paises, paisDe(req, ip));
            sumar(d.dispositivo, cuerpo.m ? 'Teléfono' : 'Escritorio');
            sumar(d.sistema, sistemaDe(ua));
            sumar(d.navegador, navegadorDe(ua));
            sumar(d.app, cuerpo.a ? 'Instalada' : 'Navegador');
            sumar(d.render, cuerpo.r === 'webgpu' ? 'WebGPU' : cuerpo.r === 'webgl2' ? 'WebGL2' : 'Otro');
            sumar(d.idioma, texto(cuerpo.l, 5).toLowerCase().split('-')[0] || '??');
            sumar(d.origen, texto(cuerpo.o, 60).toLowerCase() || 'directo');
            const w = Number(cuerpo.w) || 0;
            sumar(d.pantalla, w < 1 ? '??' : w < 480 ? '< 480 px' : w < 800 ? '480–799 px' : w < 1280 ? '800–1279 px' : w < 1920 ? '1280–1919 px' : '≥ 1920 px');
        }
        const ahora = Date.now();
        recientes.push(ahora);
        while (recientes.length && recientes[0] < ahora - VENTANA_RECIENTE) recientes.shift();
        if (recientes.length > 5000) recientes.splice(0, recientes.length - 5000);
    }
    cambiado = true;
};

// written every 30 s when something changed, and when the server stops
const guardar = () => {
    if (!cambiado) return;
    try {
        mkdirSync(DATA_DIR, { recursive: true });
        writeFileSync(ARCHIVO + '.tmp', JSON.stringify(datos));
        renameSync(ARCHIVO + '.tmp', ARCHIVO);
        cambiado = false;
    } catch (e) {
        console.error('[estadisticas] no se pudo guardar', e.message);
    }
};
setInterval(guardar, 30_000).unref();
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => (guardar(), process.exit(0)));

// ---- floods and guessing the password ----
const golpes = new Map();
setInterval(() => golpes.clear(), 60_000).unref();
/** At most `max` requests a minute from one IP for each kind. */
const demasiados = (ip, tipo, max) => {
    const k = tipo + ip;
    const n = (golpes.get(k) ?? 0) + 1;
    golpes.set(k, n);
    return n > max;
};
const fallos = new Map();
setInterval(() => fallos.clear(), 15 * 60_000).unref();

const hash = (s) => createHash('sha256').update(s).digest();
const autorizado = (req, ip) => {
    if (!CLAVE) return false;
    if ((fallos.get(ip) ?? 0) >= 10) return false;
    const m = /^Basic (.+)$/.exec(String(req.headers.authorization ?? ''));
    const clave = m ? Buffer.from(m[1], 'base64').toString('utf8').split(':').slice(1).join(':') : null;
    if (clave === null) return false;
    const ok = timingSafeEqual(hash(clave), hash(CLAVE));
    if (!ok) fallos.set(ip, (fallos.get(ip) ?? 0) + 1);
    return ok;
};

// ---- what the dashboard asks for ----
const resumen = (dias) => {
    const { dia: hoy } = ahoraLocal();
    const lista = [];
    const fin = new Date(hoy + 'T12:00:00Z');
    for (let i = dias - 1; i >= 0; i--) {
        const f = new Date(fin.getTime() - i * 86_400_000).toISOString().slice(0, 10);
        lista.push([f, datos.dias[f] ?? null]);
    }
    const total = diaNuevo();
    for (const [, d] of lista) {
        if (!d) continue;
        for (const k of ['visitas', 'visitantes', 'nuevos', 'juegos']) total[k] += d[k];
        d.horas.forEach((n, h) => (total.horas[h] += n));
        for (const k of ['paises', 'porJuego', 'dispositivo', 'sistema', 'navegador', 'app', 'render', 'idioma', 'origen', 'pantalla'])
            for (const [c, n] of Object.entries(d[k] ?? {})) total[k][c] = (total[k][c] ?? 0) + n;
    }
    const ahora = Date.now();
    return {
        hoy,
        zona: ZONA,
        desde: datos.desde,
        recientes: recientes.filter((t) => t >= ahora - VENTANA_RECIENTE).length,
        porDia: lista.map(([f, d]) => ({ dia: f, visitas: d?.visitas ?? 0, visitantes: d?.visitantes ?? 0, nuevos: d?.nuevos ?? 0, juegos: d?.juegos ?? 0 })),
        hoyDatos: datos.dias[hoy] ?? diaNuevo(),
        total,
        geo: geo ? { fuente: 'DB-IP', fecha: new Date(geo.meta.build_epoch * 1000).toISOString().slice(0, 10) } : null,
    };
};

const PANEL = join(AQUI, 'admin.html');
const responder = (res, codigo, cuerpo, cabeceras = {}) => {
    res.writeHead(codigo, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cabeceras });
    res.end(cuerpo);
};
const pedirClave = (res) =>
    responder(res, 401, CLAVE ? 'Hace falta la contraseña.' : 'El panel está cerrado: falta ADMIN_PASSWORD en el servidor.', {
        'WWW-Authenticate': 'Basic realm="Quesillo admin", charset="UTF-8"',
        'Content-Type': 'text/plain; charset=utf-8',
    });

createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const ip = ipDe(req);
    if (url.pathname === '/api/visita' && req.method === 'POST') {
        if (demasiados(ip, 'v', 40)) return responder(res, 429, '');
        let cuerpo = '';
        req.setEncoding('utf8');
        req.on('data', (c) => {
            cuerpo += c;
            if (cuerpo.length > 1024) req.destroy();
        });
        req.on('end', () => {
            try {
                const json = JSON.parse(cuerpo || '{}');
                if (json && typeof json === 'object') contar(req, json);
            } catch {}
            responder(res, 204, '');
        });
        return;
    }
    if (url.pathname === '/admin' || url.pathname === '/admin/' || url.pathname === '/api/estadisticas') {
        if (demasiados(ip, 'a', 60)) return responder(res, 429, '');
        if (!autorizado(req, ip)) return pedirClave(res);
        if (url.pathname === '/api/estadisticas') {
            const dias = Math.min(DIAS_GUARDADOS, Math.max(1, Number(url.searchParams.get('dias')) || 30));
            return responder(res, 200, JSON.stringify(resumen(dias)), { 'Content-Type': 'application/json; charset=utf-8' });
        }
        return responder(res, 200, readFileSync(PANEL), {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'X-Robots-Tag': 'noindex',
        });
    }
    responder(res, 404, '');
}).listen(PORT, () => console.log(`[estadisticas] escuchando en el puerto ${PORT}${CLAVE ? '' : ' (panel cerrado: falta ADMIN_PASSWORD)'}`));

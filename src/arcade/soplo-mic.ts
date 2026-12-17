// Blowing into the phone's microphone. It listens to the mic with the Web Audio API and turns how
// loud it is (above the room's own noise) into a "breath" from 0 to 1. Blowing on a mic is loud,
// rough noise, so loudness alone is enough; talking or shouting lifts the kite too, as in every
// blowing game.
//
// The browser asks the player for the mic, and every browser only gives it over HTTPS (or
// localhost). The request is made while answering a tap or a key (`armar()` waits for the next one),
// because Safari only starts the audio from inside one. On iPhone, while the mic is open, the
// phone's sound can come out a little quieter: `apagar()` closes it as soon as the game is left.

export type TEstadoMic = 'apagado' | 'pidiendo' | 'listo' | 'negado' | 'sin-mic';

export const mic = {
    estado: 'apagado' as TEstadoMic,
    /** The breath now, 0 to 1 (smoothed: quick to rise, slower to fall). */
    nivel: 0,
    /** How loud the room is when nobody blows (RMS). */
    piso: 0.01,
    /** Raw loudness, RMS. */
    rms: 0,
    /** 0 low, 1 medium, 2 high. */
    sens: 1,
};

/** The loudness above the room's that counts as a full breath, for each sensitivity. */
const RANGO = [0.22, 0.12, 0.06];

export const hayMic = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (window.isSecureContext ?? true);

let ctx: AudioContext | null = null;
let stream: MediaStream | null = null;
let analyser: AnalyserNode | null = null;
let buf: Float32Array<ArrayBuffer> | null = null;
let raf = 0;
let ultimo = 0;

const medir = (now: number) => {
    raf = requestAnimationFrame(medir);
    if (!analyser || !buf) return;
    const dt = Math.min(0.1, Math.max(0.001, (now - (ultimo || now)) / 1000));
    ultimo = now;
    analyser.getFloatTimeDomainData(buf);
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i]! * buf[i]!;
    const rms = Math.sqrt(s / buf.length);
    mic.rms = rms;
    // the room's noise: follows quiet moments at once, and creeps up slowly (so a long breath
    // doesn't become the new silence)
    if (rms < mic.piso) mic.piso += (rms - mic.piso) * Math.min(1, dt * 6);
    else mic.piso += (rms - mic.piso) * Math.min(1, dt * 0.05);
    mic.piso = Math.max(0.002, Math.min(0.08, mic.piso));
    const sobre = rms - mic.piso * 1.8 - 0.006;
    const quiere = Math.max(0, Math.min(1, sobre / RANGO[mic.sens]!));
    mic.nivel += (quiere - mic.nivel) * Math.min(1, dt * (quiere > mic.nivel ? 18 : 6));
};

/** Opens the mic (from inside a tap or key on iPhone). Settles on 'listo', 'negado' or 'sin-mic'. */
export const encender = async () => {
    if (mic.estado === 'listo' || mic.estado === 'pidiendo') return;
    if (!hayMic()) {
        mic.estado = 'sin-mic';
        return;
    }
    mic.estado = 'pidiendo';
    try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctx = new AC();
        // resume from inside the gesture, before anything awaits
        void ctx.resume();
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const src = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0;
        buf = new Float32Array(analyser.fftSize);
        // not connected to the speakers: only listened to
        src.connect(analyser);
        if (ctx.state !== 'running') await ctx.resume().catch(() => undefined);
        mic.piso = 0.01;
        mic.nivel = 0;
        mic.estado = 'listo';
        cancelAnimationFrame(raf);
        ultimo = 0;
        raf = requestAnimationFrame(medir);
    } catch (e) {
        const name = (e as { name?: string })?.name;
        mic.estado = name === 'NotFoundError' || name === 'OverconstrainedError' ? 'sin-mic' : 'negado';
        apagar(true);
    }
};

/** Closes the mic (the browser's "recording" light goes off). */
export const apagar = (guardarEstado = false) => {
    cancelAnimationFrame(raf);
    raf = 0;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    analyser = null;
    buf = null;
    void ctx?.close().catch(() => undefined);
    ctx = null;
    mic.nivel = 0;
    if (!guardarEstado) mic.estado = 'apagado';
    desarmar();
};

let armado: (() => void) | null = null;
/** Opens the mic on the next touch, click or key (Safari wants the request inside one). */
export const armar = () => {
    if (armado || mic.estado === 'listo' || mic.estado === 'pidiendo') return;
    const f = () => {
        desarmar();
        void encender();
    };
    armado = f;
    for (const ev of ['touchend', 'click', 'keyup'] as const) window.addEventListener(ev, f, { capture: true });
};
export const desarmar = () => {
    if (!armado) return;
    for (const ev of ['touchend', 'click', 'keyup'] as const) window.removeEventListener(ev, armado, { capture: true });
    armado = null;
};

// the mic stays off while the page is hidden
if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && mic.estado === 'listo') apagar();
    });

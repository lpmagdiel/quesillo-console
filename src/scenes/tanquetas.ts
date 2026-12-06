// TANQUETAS: a top-down tank battle. Waves of enemy tanks roll down a procedurally built field of
// adobe walls, volcanic stone, rivers and corn; the player defends the nacatamal at the bottom.
// Original name, art, maps and music.
import { createScene, createSprite, createText, destroy, getColor, useActions, useKeyboard, useScene, useSound, useSpawn, useUpdate } from 'nacatamalon';
import type { TGameObject, TSprite, TTexture } from 'nacatamalon';
import { createPixelTexture } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { TANK_LOOKS, drawAdobe, drawCorn, drawDish, drawNacatamal, drawShell, drawShield, drawSpawn, drawStone, drawTank, drawWater } from '../arcade/art';
import { useArcadeInput } from '../arcade/input';
import type { TDir } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { createRng } from '../world/map';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { TANQUETAS_THEME, composeSong } from '../music';

const N = 26; // cells a side
const T = 8; // cell size
const BW = N * T;
const BX = Math.round((SCREEN_W - BW) / 2);
const BY = 4;
const EMPTY = 0;
const ADOBE = 1;
const STONE = 2;
const WATER = 3;
const CORN = 4;
const BASE = 5;
const SOLID_TANK = new Set([ADOBE, STONE, WATER, BASE]);
const SOLID_SHELL = new Set([ADOBE, STONE, BASE]);

const DX: Record<TDir, number> = { up: 0, down: 0, left: -1, right: 1 };
const DY: Record<TDir, number> = { up: -1, down: 1, left: 0, right: 0 };
const ROT: Record<TDir, number> = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
const DIRS: TDir[] = ['up', 'down', 'left', 'right'];

const SPAWNS = [0, 96, 192];
const PLAYER_START = { x: 64, y: 192 };
const BASE_AT = { x: 96, y: 192 };

type TKind = 'scout' | 'gunner' | 'heavy';
const KINDS: Record<TKind, { speed: number; hp: number; shot: number; points: number }> = {
    scout: { speed: 62, hp: 1, shot: 120, points: 100 },
    gunner: { speed: 42, hp: 1, shot: 190, points: 200 },
    heavy: { speed: 30, hp: 4, shot: 120, points: 400 },
};

type TTank = {
    sprite: TSprite;
    x: number;
    y: number;
    dir: TDir;
    kind: TKind | 'player';
    hp: number;
    speed: number;
    shell: TShell | null;
    cool: number;
    turn: number;
    blocked: boolean;
    flash: number;
    anim: number;
};
type TShell = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; dir: TDir; speed: number; owner: TTank; dead: boolean };
type TSpark = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number };

const ShellPiece = ({ texture, x, y }: { texture: TTexture; x: number; y: number }) => ({ sprite: createSprite({ texture, transform: { x, y }, zIndex: 4 }) });
const SparkPiece = ({ x, y, color, size }: { x: number; y: number; color: string; size: number }) => ({ sprite: createSprite({ width: size, height: size, tint: color, transform: { x, y }, zIndex: 6 }) });
const TankPiece = ({ texture }: { texture: TTexture }) => ({ sprite: createSprite({ texture, zIndex: 2 }) });

/** A field for a level: built from 16-pixel blocks, mirrored left to right, always with a way through. */
const buildMap = (level: number, seed: number) => {
    const rng = createRng(seed);
    const cells = new Uint8Array(N * N);
    const set = (x: number, y: number, v: number) => {
        if (x >= 0 && y >= 0 && x < N && y < N) cells[y * N + x] = v;
    };
    const M = 13;
    for (let tries = 0; tries < 40; tries++) {
        cells.fill(EMPTY);
        const macro: number[] = Array(M * M).fill(EMPTY);
        const stoneP = Math.min(0.05 + level * 0.012, 0.12);
        const waterP = Math.min(0.03 + level * 0.01, 0.09);
        for (let my = 1; my <= 10; my++)
            for (let mx = 0; mx <= 6; mx++) {
                const r = rng.next();
                let v = EMPTY;
                if (r < 0.34) v = ADOBE;
                else if (r < 0.34 + stoneP) v = STONE;
                else if (r < 0.34 + stoneP + waterP) v = WATER;
                else if (r < 0.46 + stoneP + waterP) v = CORN;
                // keep the columns under the spawn points mostly open
                if ((mx === 0 || mx === 6) && my <= 2 && v !== CORN) v = EMPTY;
                macro[my * M + mx] = v;
                macro[my * M + (12 - mx)] = v;
            }
        // can every spawn point reach the base's doorstep? (adobe can be shot through)
        const open = (i: number) => macro[i] !== STONE && macro[i] !== WATER;
        const seen = new Set<number>([0, 6, 12].filter((x) => open(x)));
        const queue = [...seen];
        while (queue.length) {
            const i = queue.shift()!;
            const x = i % M;
            const y = Math.floor(i / M);
            for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + ax!;
                const ny = y + ay!;
                if (nx < 0 || ny < 0 || nx >= M || ny >= M) continue;
                const j = ny * M + nx;
                if (!seen.has(j) && open(j)) {
                    seen.add(j);
                    queue.push(j);
                }
            }
        }
        const ok = seen.has(11 * M + 6) && seen.has(11 * M + 4) && seen.has(0) && seen.has(12);
        // paint the blocks: adobe sometimes only as a half wall
        for (let my = 0; my < M; my++)
            for (let mx = 0; mx < M; mx++) {
                const v = macro[my * M + mx]!;
                if (v === EMPTY) continue;
                const half = v === ADOBE ? Math.floor(((mx < 7 ? mx : 12 - mx) * 7 + my * 13 + seed) % 5) : 4;
                for (let k = 0; k < 4; k++) {
                    const ox = k % 2;
                    const oy = Math.floor(k / 2);
                    const keep = half === 4 || (half === 0 && oy === 0) || (half === 1 && oy === 1) || (half === 2 && ox === (mx < 7 ? 0 : 1)) || (half === 3 && ox === (mx < 7 ? 1 : 0));
                    if (keep) set(mx * 2 + ox, my * 2 + oy, v);
                }
            }
        if (ok) break;
    }
    // the nacatamal and its adobe wall
    for (const [x, y] of [[11, 23], [12, 23], [13, 23], [14, 23], [11, 24], [11, 25], [14, 24], [14, 25]]) set(x!, y!, ADOBE);
    for (const [x, y] of [[12, 24], [13, 24], [12, 25], [13, 25]]) set(x!, y!, BASE);
    return cells;
};

export const Tanquetas = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(TANQUETAS_THEME, 8));
    const sfx = {
        shoot: useSound({ sfx: { preset: 'hit', pitch: 2, seed: 8, volume: 0.25 } }),
        brick: useSound({ sfx: { preset: 'hit', pitch: 0.8, seed: 4, volume: 0.25 } }),
        clang: useSound({ sfx: { preset: 'bat', pitch: 1.6, seed: 2, volume: 0.25 } }),
        boom: useSound({ sfx: { preset: 'explosion', seed: 5, volume: 0.45 } }),
        hurt: useSound({ sfx: { preset: 'explosion', pitch: 0.6, seed: 9, volume: 0.6 } }),
        win: useSound({ sfx: { preset: 'cheer', length: 2, volume: 0.4 } }),
        appear: useSound({ sfx: { preset: 'coin', pitch: 0.6, seed: 12, volume: 0.15 } }),
    };
    const makeShell = useSpawn(ShellPiece, { name: 'Shell', parent: 'scene' });
    const makeSpark = useSpawn(SparkPiece, { name: 'Spark', parent: 'scene' });
    const makeTank = useSpawn(TankPiece, { name: 'Tank', parent: 'scene' });

    const tex = {
        adobe: createPixelTexture(drawAdobe(), { key: 'tq-adobe' }),
        stone: createPixelTexture(drawStone(), { key: 'tq-stone' }),
        water: [0, 1].map((f) => createPixelTexture(drawWater(f), { key: 'tq-water-' + f })),
        corn: createPixelTexture(drawCorn(), { key: 'tq-corn' }),
        base: createPixelTexture(drawNacatamal(false), { key: 'tq-base' }),
        broken: createPixelTexture(drawNacatamal(true), { key: 'tq-base-broken' }),
        shell: createPixelTexture(drawShell(), { key: 'tq-shell' }),
        shield: createPixelTexture(drawShield(), { key: 'tq-shield' }),
        spawn: [0, 1, 2, 3].map((f) => createPixelTexture(drawSpawn(f), { key: 'tq-spawn-' + f })),
        tank: Object.fromEntries(
            (Object.keys(TANK_LOOKS) as (keyof typeof TANK_LOOKS)[]).map((k) => [k, [0, 1].map((f) => createPixelTexture(drawTank(TANK_LOOKS[k], f, k === 'heavy'), { key: 'tq-tank-' + k + f }))]),
        ) as Record<keyof typeof TANK_LOOKS, TTexture[]>,
    };
    const WHITE = getColor('#ffffff');
    const HIT = getColor('#ff6060');
    const HEAVY_TINTS = ['#ffffff', '#ffffff', '#ffd8a0', '#ffb0a0', '#ff9090'].map((c) => getColor(c));

    createSprite({ texture: createPixelTexture(drawDish(SCREEN_W, SCREEN_H, 11), { key: 'tq-bg' }), anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD } });
    createSprite({ width: BW + 4, height: BW + 4, anchor: { x: 0, y: 0 }, transform: { x: BX - 2, y: BY - 2 }, tint: '#5a4a3a' });
    createSprite({ width: BW, height: BW, anchor: { x: 0, y: 0 }, transform: { x: BX, y: BY }, tint: '#2a2418' });
    const tiles: TSprite[] = [];
    for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) tiles.push(createSprite({ texture: tex.adobe, anchor: { x: 0, y: 0 }, transform: { x: BX + x * T, y: BY + y * T }, visible: false, zIndex: 1 }));
    const base = createSprite({ texture: tex.base, transform: { x: BX + BASE_AT.x + 8, y: BY + BASE_AT.y + 8 }, zIndex: 1 });
    const spawnStar = createSprite({ texture: tex.spawn[0]!, visible: false, zIndex: 5 });
    const shield = createSprite({ texture: tex.shield, visible: false, zIndex: 3 });

    // panels
    const LX = BX / 2;
    const RX = BX + BW + (SCREEN_W - BX - BW) / 2;
    const label = (text: string, x: number, y: number) => createText({ text, anchor: { x: 0.5, y: 0 }, transform: { x, y }, tint: '#8a84a0', font: 'nacatamalon:thin' });
    const value = (x: number, y: number, color = '#ffffff') => createText({ text: '0', anchor: { x: 0.5, y: 0 }, transform: { x, y }, tint: color });
    createText({ text: 'TANQUETAS', anchor: { x: 0.5, y: 0 }, transform: { x: LX, y: 12 }, tint: '#ffd43b', font: 'nacatamalon:thin' });
    label('NIVEL', LX, 34);
    const levelText = value(LX, 44);
    label('PUNTOS', LX, 66);
    const scoreText = value(LX, 76);
    label('VIDAS', LX, 98);
    createSprite({ texture: tex.tank.player[0]!, transform: { x: LX - 10, y: 116 } });
    const livesText = value(LX + 10, 111);
    label('RÉCORD', LX, 136);
    const bestText = value(LX, 146, '#fff070');
    label('ENEMIGOS', RX, 10);
    const icons: TSprite[] = [];
    for (let i = 0; i < 20; i++) icons.push(createSprite({ width: 6, height: 6, transform: { x: RX - 15 + (i % 4) * 10, y: 26 + Math.floor(i / 4) * 10 }, tint: '#a83a3a' }));
    const help = MOBILE ? ['Cruceta o', 'joystick:', 'mover', 'A o B:', 'disparar', 'START: pausa'] : ['Flechas:', 'mover', 'Espacio/J:', 'disparar', 'P/Esc: pausa'];
    help.forEach((t, i) => label(t, RX, 90 + i * 11));
    label('Protege el', RX, 166);
    label('nacatamal', RX, 176);

    const shade = createSprite({ width: SCREEN_W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD }, tint: 'rgba(11,7,16,0.82)', zIndex: 8 });
    const big = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 36 }, tint: '#ffd43b', zIndex: 9 });
    const sub = createText({ text: '', style: { maxWidth: 320, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 70 }, tint: '#ffffff', font: 'nacatamalon:thin', zIndex: 9 });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 160 }, tint: '#ffffff', zIndex: 9 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 180 }, tint: '#a8c8dc', font: 'nacatamalon:thin', zIndex: 9 });
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: SCREEN_W / 2, y: BY + BW / 2 }, tint: '#ffffff', zIndex: 9, visible: false });
    const demo = [
        createSprite({ texture: tex.tank.player[0]!, transform: { x: SCREEN_W / 2 - 50, y: 130, scaleX: 2, scaleY: 2 }, zIndex: 9 }),
        createSprite({ texture: tex.base, transform: { x: SCREEN_W / 2, y: 130, scaleX: 2, scaleY: 2 }, zIndex: 9 }),
        createSprite({ texture: tex.tank.heavy[0]!, transform: { x: SCREEN_W / 2 + 50, y: 130, scaleX: 2, scaleY: 2, rotation: Math.PI }, zIndex: 9 }),
    ];

    // ---------- the battle ----------
    let cells = new Uint8Array(N * N);
    let state: 'title' | 'play' | 'clear' | 'over' = 'title';
    let paused = false;
    let level = 1;
    let score = 0;
    let lives = 3;
    let queue: TKind[] = [];
    let enemies: TTank[] = [];
    let player: TTank | null = null;
    let shells: TShell[] = [];
    const sparks: TSpark[] = [];
    let spawnTimer = 0;
    let spawnAt = 0;
    let starTime = 0;
    let shieldTime = 0;
    let respawn = 0;
    let stateTime = 0;
    let baseBroken = false;
    let overReason = '';
    let waterFrame = 0;

    const cell = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? STONE : cells[y * N + x]!);
    const paintTile = (i: number) => {
        const v = cells[i]!;
        const s = tiles[i]!;
        s.visible = v !== EMPTY && v !== BASE;
        s.zIndex = v === CORN ? 3 : 1;
        if (v === ADOBE) s.texture = tex.adobe;
        else if (v === STONE) s.texture = tex.stone;
        else if (v === WATER) s.texture = tex.water[waterFrame]!;
        else if (v === CORN) s.texture = tex.corn;
    };

    const overlaps = (ax: number, ay: number, bx: number, by: number) => ax < bx + 16 && bx < ax + 16 && ay < by + 16 && by < ay + 16;
    const allTanks = () => (player ? [player, ...enemies] : enemies);
    const blocked = (t: TTank | null, x: number, y: number) => {
        if (x < 0 || y < 0 || x > BW - 16 || y > BW - 16) return true;
        const x0 = Math.floor(x / T);
        const x1 = Math.floor((x + 15.99) / T);
        const y0 = Math.floor(y / T);
        const y1 = Math.floor((y + 15.99) / T);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (SOLID_TANK.has(cell(cx, cy))) return true;
        for (const o of allTanks()) if (o !== t && overlaps(x, y, o.x, o.y) && (!t || !overlaps(t.x, t.y, o.x, o.y))) return true;
        return false;
    };

    const placeSprite = (t: TTank) => {
        t.sprite.transform.x = BX + t.x + 8;
        t.sprite.transform.y = BY + t.y + 8;
        t.sprite.transform.rotation = ROT[t.dir];
    };

    const newTank = (kind: TKind | 'player', x: number, y: number): TTank => {
        const look = kind === 'player' ? 'player' : kind;
        const obj = makeTank({ texture: tex.tank[look][0]! });
        const t: TTank = { sprite: obj.api.sprite, x, y, dir: kind === 'player' ? 'up' : 'down', kind, hp: kind === 'player' ? 1 : KINDS[kind].hp, speed: kind === 'player' ? 50 : KINDS[kind].speed, shell: null, cool: 1, turn: 1, blocked: false, flash: 0, anim: 0 };
        (t as TTank & { obj: unknown }).obj = obj;
        placeSprite(t);
        return t;
    };
    const removeTank = (t: TTank) => destroy((t as TTank & { obj: TGameObject<{ sprite: TSprite }> }).obj);

    const burst = (x: number, y: number, colors: string[], n: number, speed = 70) => {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = speed * (0.3 + Math.random());
            const px = BX + x;
            const py = BY + y;
            sparks.push({ obj: makeSpark({ x: px, y: py, color: colors[i % colors.length]!, size: Math.random() < 0.3 ? 3 : 2 }), x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4 });
        }
    };

    /** Turning onto the other axis lines the tank up with the 8-pixel grid, so it fits through gaps. */
    const steer = (t: TTank, dir: TDir) => {
        if ((DX[dir] !== 0) !== (DX[t.dir] !== 0)) {
            if (DX[dir] !== 0) {
                const ny = Math.round(t.y / T) * T;
                if (!blocked(t, t.x, ny)) t.y = ny;
            } else {
                const nx = Math.round(t.x / T) * T;
                if (!blocked(t, nx, t.y)) t.x = nx;
            }
        }
        t.dir = dir;
    };
    const drive = (t: TTank, delta: number) => {
        const d = t.speed * delta;
        const nx = t.x + DX[t.dir] * d;
        const ny = t.y + DY[t.dir] * d;
        if (!blocked(t, nx, ny)) {
            t.x = nx;
            t.y = ny;
            t.blocked = false;
        } else {
            // close the last fraction of a pixel to the wall
            const sx = DX[t.dir] > 0 ? Math.ceil(t.x) : DX[t.dir] < 0 ? Math.floor(t.x) : t.x;
            const sy = DY[t.dir] > 0 ? Math.ceil(t.y) : DY[t.dir] < 0 ? Math.floor(t.y) : t.y;
            if (!blocked(t, sx, sy)) {
                t.x = sx;
                t.y = sy;
            }
            t.blocked = true;
        }
        t.anim += d;
        const look = t.kind === 'player' ? 'player' : t.kind;
        t.sprite.texture = tex.tank[look][Math.floor(t.anim / 3) % 2]!;
    };

    const fire = (t: TTank) => {
        if (t.shell) return;
        const x = t.x + 8 + DX[t.dir] * 9;
        const y = t.y + 8 + DY[t.dir] * 9;
        const speed = t.kind === 'player' ? 170 + Math.min(level, 5) * 4 : KINDS[t.kind].shot;
        const s: TShell = { obj: makeShell({ texture: tex.shell, x: BX + x, y: BY + y }), x, y, dir: t.dir, speed, owner: t, dead: false };
        t.shell = s;
        shells.push(s);
        if (t.kind === 'player') sfx.shoot.play();
    };
    const killShell = (s: TShell) => {
        if (s.dead) return;
        s.dead = true;
        if (s.owner.shell === s) s.owner.shell = null;
        destroy(s.obj);
    };

    const loseBase = () => {
        if (baseBroken) return;
        baseBroken = true;
        base.texture = tex.broken;
        burst(BASE_AT.x + 8, BASE_AT.y + 8, ['#f0c050', '#2a6a2a', '#ffffff', '#c84a2a'], 30, 90);
        sfx.hurt.play();
        endGame('¡Se comieron el nacatamal!');
    };
    const endGame = (reason: string) => {
        if (state === 'over') return;
        state = 'over';
        overReason = reason;
        stateTime = 0;
        music.fade(0.3, 0.6);
        arcadeStore.set((s) => {
            s.tanquetas = Math.max(s.tanquetas, score);
            s.tanquetasLevel = Math.max(s.tanquetasLevel, level);
        });
    };
    const hitPlayer = () => {
        if (!player) return;
        if (shieldTime > 0) {
            sfx.clang.play();
            return;
        }
        burst(player.x + 8, player.y + 8, ['#9af0a8', '#ffffff', '#ffd43b'], 24);
        sfx.hurt.play();
        if (player.shell) killShell(player.shell);
        removeTank(player);
        player = null;
        lives--;
        if (lives <= 0) endGame('Sin tanques');
        else respawn = 1.2;
    };
    const spawnPlayer = () => {
        player = newTank('player', PLAYER_START.x, PLAYER_START.y);
        shieldTime = 2.5;
    };

    /** Breaks the bricks in front of a shell: as wide as half a tank. */
    const shellHits = (s: TShell) => {
        const vertical = DX[s.dir] === 0;
        const span = vertical ? [s.x - 4, s.x + 3.99] : [s.y - 4, s.y + 3.99];
        const lead = vertical ? Math.floor(s.y / T) : Math.floor(s.x / T);
        const hits: [number, number][] = [];
        for (const v of [Math.floor(span[0]! / T), Math.floor(span[1]! / T)]) {
            const cx = vertical ? v : lead;
            const cy = vertical ? lead : v;
            if (SOLID_SHELL.has(cell(cx, cy)) && !hits.some((h) => h[0] === cx && h[1] === cy)) hits.push([cx, cy]);
        }
        if (!hits.length) return false;
        let brick = false;
        for (const [cx, cy] of hits) {
            const v = cell(cx, cy);
            if (v === BASE) loseBase();
            if (v === ADOBE) {
                cells[cy * N + cx] = EMPTY;
                paintTile(cy * N + cx);
                brick = true;
            }
        }
        if (s.owner.kind === 'player') (brick ? sfx.brick : sfx.clang).play();
        burst(s.x, s.y, brick ? ['#d88a5a', '#6a3420'] : ['#ffffff', '#9a9aaa'], 5, 40);
        return true;
    };

    const startLevel = (n: number) => {
        level = n;
        cells = buildMap(level, (Date.now() ^ (level * 2654435761)) >>> 0);
        for (let i = 0; i < N * N; i++) paintTile(i);
        for (const e of enemies) removeTank(e);
        for (const s of [...shells]) killShell(s);
        shells = [];
        enemies = [];
        if (player) removeTank(player);
        player = null;
        spawnPlayer();
        baseBroken = false;
        base.texture = tex.base;
        const total = Math.min(10 + level * 2, 20);
        const heavyP = Math.min(0.08 + level * 0.05, 0.35);
        const gunnerP = Math.min(0.15 + level * 0.05, 0.35);
        queue = Array.from({ length: total }, (_, i) => {
            const r = Math.random();
            if (i < 3 && level === 1) return 'scout';
            return r < heavyP ? 'heavy' : r < heavyP + gunnerP ? 'gunner' : 'scout';
        });
        spawnTimer = 0.8;
        starTime = 0;
        state = 'play';
        stateTime = 0;
        banner.text = 'Nivel ' + level;
        banner.visible = true;
    };
    const startGame = () => {
        score = 0;
        lives = 3;
        paused = false;
        music.fade(1, 0.3);
        startLevel(1);
    };

    const think = (e: TTank, delta: number) => {
        const k = KINDS[e.kind as TKind];
        e.turn -= delta;
        if (e.blocked || e.turn <= 0) {
            const r = Math.random();
            let dir: TDir;
            if (r < 0.45) {
                const dx = BASE_AT.x - e.x;
                dir = Math.abs(dx) > 8 && Math.random() < 0.5 ? (dx > 0 ? 'right' : 'left') : 'down';
            } else if (r < 0.65 && player) {
                const dx = player.x - e.x;
                const dy = player.y - e.y;
                dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
            } else dir = DIRS[Math.floor(Math.random() * 4)]!;
            if (e.blocked && Math.random() < 0.5 && e.cool < 0.6) fire(e);
            steer(e, dir);
            e.turn = 0.5 + Math.random() * 2;
        }
        drive(e, delta);
        e.cool -= delta;
        if (e.cool <= 0) {
            fire(e);
            e.cool = (e.kind === 'gunner' ? 0.6 : 0.9) + Math.random() * 1.6 - Math.min(level, 6) * 0.05;
        }
        void k;
    };

    const updateShells = (delta: number) => {
        for (const s of shells) {
            if (s.dead) continue;
            let left = s.speed * delta;
            while (left > 0 && !s.dead) {
                const step = Math.min(2, left);
                left -= step;
                s.x += DX[s.dir] * step;
                s.y += DY[s.dir] * step;
                if (s.x < 0 || s.y < 0 || s.x >= BW || s.y >= BW) {
                    if (s.owner.kind === 'player') sfx.clang.play();
                    burst(Math.max(0, Math.min(BW, s.x)), Math.max(0, Math.min(BW, s.y)), ['#ffffff'], 4, 30);
                    killShell(s);
                    break;
                }
                if (shellHits(s)) {
                    killShell(s);
                    break;
                }
                // tanks
                if (s.owner.kind === 'player') {
                    const e = enemies.find((t) => s.x >= t.x && s.x < t.x + 16 && s.y >= t.y && s.y < t.y + 16);
                    if (e) {
                        killShell(s);
                        e.hp--;
                        e.flash = 0.12;
                        if (e.hp <= 0) {
                            const k = KINDS[e.kind as TKind];
                            score += k.points;
                            burst(e.x + 8, e.y + 8, ['#ffd43b', '#ff6b6b', '#ffffff', '#5a5a5a'], 22);
                            sfx.boom.play();
                            if (e.shell) killShell(e.shell);
                            removeTank(e);
                            enemies = enemies.filter((t) => t !== e);
                        } else sfx.clang.play();
                        break;
                    }
                } else if (player && s.x >= player.x && s.x < player.x + 16 && s.y >= player.y && s.y < player.y + 16) {
                    killShell(s);
                    hitPlayer();
                    break;
                }
                // shells cancel out
                const o = shells.find((q) => q !== s && !q.dead && (q.owner.kind === 'player') !== (s.owner.kind === 'player') && Math.abs(q.x - s.x) < 4 && Math.abs(q.y - s.y) < 4);
                if (o) {
                    burst(s.x, s.y, ['#fff0a0'], 4, 30);
                    killShell(s);
                    killShell(o);
                }
            }
            if (!s.dead) {
                s.obj.api.sprite.transform.x = BX + s.x;
                s.obj.api.sprite.transform.y = BY + s.y;
            }
        }
        shells = shells.filter((s) => !s.dead);
    };

    const updateSpawns = (delta: number) => {
        const maxOnField = Math.min(4 + Math.floor(level / 3), 6);
        if (starTime > 0) {
            starTime -= delta;
            spawnStar.texture = tex.spawn[Math.floor(Math.max(0, starTime) * 12) % 4]!;
            if (starTime <= 0) {
                spawnStar.visible = false;
                const x = SPAWNS[spawnAt]!;
                if (!allTanks().some((t) => overlaps(x, 0, t.x, t.y)) && queue.length) {
                    const t = newTank(queue.shift()!, x, 0);
                    t.cool = 0.8 + Math.random();
                    enemies.push(t);
                } else starTime = 0.3;
                spawnAt = (spawnAt + 1) % SPAWNS.length;
            }
            return;
        }
        spawnTimer -= delta;
        if (spawnTimer <= 0 && queue.length && enemies.length < maxOnField) {
            spawnTimer = Math.max(1.2, 3 - level * 0.2);
            starTime = 0.9;
            spawnStar.visible = true;
            spawnStar.transform.x = BX + SPAWNS[spawnAt]! + 8;
            spawnStar.transform.y = BY + 8;
            sfx.appear.play();
        }
    };

    const updateHud = () => {
        levelText.text = String(level);
        scoreText.text = String(score);
        livesText.text = 'x' + Math.max(0, lives);
        bestText.text = String(Math.max(score, arcadeStore.state.tanquetas));
        const left = queue.length + (starTime > 0 ? 0 : 0);
        icons.forEach((s, i) => (s.visible = state !== 'title' && i < left));
    };

    const overlay = (time: number) => {
        const on = state === 'title' || (state === 'over' && stateTime > 1.2) || paused;
        shade.visible = big.visible = sub.visible = prompt.visible = prompt2.visible = on;
        demo.forEach((d, i) => {
            d.visible = state === 'title';
            d.transform.y = 130 + Math.sin(time * 3 + i) * 2;
        });
        if (!on) return;
        const blink = Math.floor(time * 2) % 2 === 0;
        prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        if (state === 'title') {
            big.text = 'TANQUETAS';
            big.tint = getColor('#ffd43b');
            sub.text = 'Oleadas de tanques bajan por el campo de adobe, piedra, ríos y milpas. Destrúyelos a todos y no dejes que le den al nacatamal.';
            prompt.text = blink ? (MOBILE ? 'PULSA START O A' : 'PULSA ENTER PARA EMPEZAR') : '';
        } else if (state === 'over') {
            big.text = overReason;
            big.tint = getColor('#ff9090');
            sub.text = 'Nivel ' + level + '   ·   Puntos: ' + score + '   ·   Récord: ' + arcadeStore.state.tanquetas;
            prompt.text = blink ? 'A: otra vez' : '';
        } else {
            big.text = 'PAUSA';
            big.tint = getColor('#ffffff');
            sub.text = '';
            prompt.text = MOBILE ? 'START: seguir' : 'P: seguir';
        }
    };

    let waterClock = 0;
    useUpdate((delta, time) => {
        input.poll();
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]!;
            s.life -= delta;
            s.x += s.vx * delta;
            s.y += s.vy * delta;
            s.vx *= 0.92;
            s.vy *= 0.92;
            s.obj.api.sprite.transform.x = s.x;
            s.obj.api.sprite.transform.y = s.y;
            if (s.life <= 0) {
                destroy(s.obj);
                sparks.splice(i, 1);
            }
        }
        const shoot = actions.justPressed('fire');
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') || (!MOBILE && keys.justPressed('Enter') && state !== 'play');
        stateTime += delta;

        waterClock += delta;
        if (waterClock > 0.5) {
            waterClock = 0;
            waterFrame = 1 - waterFrame;
            for (let i = 0; i < N * N; i++) if (cells[i] === WATER) tiles[i]!.texture = tex.water[waterFrame]!;
        }

        if (state === 'title' || state === 'over') {
            if (state === 'over') updateShells(delta);
            if (back) scene.change('Menu');
            else if ((state === 'title' || stateTime > 1.2) && (shoot || pause)) startGame();
        } else if (paused) {
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) scene.change('Menu');
        } else if (pause && state === 'play') {
            paused = true;
            music.fade(0.25, 0.3);
        } else if (state === 'clear') {
            if (stateTime > 2.5) {
                if (level % 3 === 0) lives = Math.min(lives + 1, 9);
                startLevel(level + 1);
            }
        } else {
            if (stateTime > 1.5) banner.visible = false;
            // the player
            if (player) {
                const dir = input.dir();
                if (dir) {
                    steer(player, dir);
                    drive(player, delta);
                }
                placeSprite(player);
                if (shoot || back) fire(player);
                shieldTime -= delta;
                shield.visible = shieldTime > 0 && Math.floor(time * 20) % 2 === 0;
                shield.transform.x = player.sprite.transform.x;
                shield.transform.y = player.sprite.transform.y;
            } else {
                shield.visible = false;
                respawn -= delta;
                if (respawn <= 0 && state === 'play') {
                    if (!enemies.some((t) => overlaps(PLAYER_START.x, PLAYER_START.y, t.x, t.y))) spawnPlayer();
                }
            }
            for (const e of enemies) {
                think(e, delta);
                placeSprite(e);
                e.flash -= delta;
                e.sprite.tint = e.flash > 0 ? HIT : e.kind === 'heavy' ? HEAVY_TINTS[e.hp]! : WHITE;
            }
            updateSpawns(delta);
            updateShells(delta);
            if (state === 'play' && !queue.length && !enemies.length && starTime <= 0) {
                state = 'clear';
                stateTime = 0;
                score += 500;
                sfx.win.play();
                banner.text = '¡Nivel superado!  +500';
                banner.visible = true;
                for (const s of [...shells]) killShell(s);
            }
        }
        if (state === 'over') shield.visible = false;
        if (state === 'over' && stateTime > 1.2) banner.visible = false;
        updateHud();
        overlay(time);
    });

    // the title shows a field to look at
    cells = buildMap(1, 12345);
    for (let i = 0; i < N * N; i++) paintTile(i);
    return createScene();
};

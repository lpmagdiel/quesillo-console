import {
    createScene,
    createSprite,
    createText,
    destroy,
    getColor,
    useCamera2d,
    useActions,
    useLateUpdate,
    usePointer,
    useScene,
    useSound,
    useSpawn,
    useTimer,
    useUpdate,
} from 'nacatamalon';
import type { TGameObject, TSprite, TText, TTexture } from 'nacatamalon';
import { createPixelTexture } from 'nacatamalon/pixels';
import { drawSpeck } from '../art/sprites';
import { makeTextures } from '../art/textures';
import { VIRUSES, ZONES, virusById } from '../data';
import type { TVirusType } from '../data';
import { memoryBonus, memoryStore, remembered, runStore } from '../store';
import { createRng, generateMap, paintMap } from '../world/map';
import type { THudState } from './hud';
import { useScreenLook } from './look';
import { useBackgroundMusic } from './bgm';
import { ZONE_THEMES, composeSong } from '../music';
import { SCREEN_H, SCREEN_W } from '../screen';
import { MOBILE, SX, SY, joystick } from '../layout';

// ---------- pieces made while the level runs ----------

const VirusPiece = ({ texture, ring, x, y }: { texture: TTexture; ring: TTexture; x: number; y: number }) => {
    const sprite = createSprite({ texture, transform: { x, y }, zIndex: 2 });
    const halo = createSprite({ texture: ring, transform: { x, y }, zIndex: 1, visible: false, tint: '#8cff8c' });
    return { sprite, halo };
};

const BoltPiece = ({ texture, x, y, tint }: { texture: TTexture; x: number; y: number; tint: string }) => {
    const sprite = createSprite({ texture, transform: { x, y }, zIndex: 3, blend: 'additive', tint });
    return { sprite };
};

const SparkPiece = ({ x, y, color, size }: { x: number; y: number; color: string; size: number }) => {
    const sprite = createSprite({ width: size, height: size, tint: color, transform: { x, y }, zIndex: 4 });
    return { sprite };
};

const FloaterPiece = ({ texture, x, y }: { texture: TTexture; x: number; y: number }) => {
    const sprite = createSprite({ texture, transform: { x, y }, zIndex: 0 });
    return { sprite };
};

const PopPiece = ({ x, y, text, color }: { x: number; y: number; text: string; color: string }) => {
    const label = createText({ text, transform: { x, y }, anchor: { x: 0.5, y: 0.5 }, tint: color, zIndex: 6, font: 'nacatamalon:thin' });
    return { label };
};

// ---------- the level ----------

type TVirus = {
    obj: TGameObject<{ sprite: TSprite; halo: TSprite }>;
    type: TVirusType;
    x: number;
    y: number;
    vx: number;
    vy: number;
    scale: number;
    maxScale: number;
    sinceHit: number;
    flash: number;
    replicateIn: number;
    absorbing: number;
    phase: number;
    spin: number;
    heading: number;
    timer: number;
};

type TBolt = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number; bonus: boolean };
type TSpark = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number };
type TPop = { obj: TGameObject<{ label: TText }>; life: number };
type TFloater = { sprite: TSprite; x: number; y: number; vx: number; vy: number; spin: number };

const PLAYER_R = 8;
const MAX_SIZE = 1.6;

export const Level = ({ level = runStore.state.level }: { level?: number }) => {
    useScreenLook();
    const tex = makeTextures();
    const zone = ZONES[(level - 1) % ZONES.length]!;
    const loop = Math.floor((level - 1) / ZONES.length);
    const seed = (Date.now() ^ (level * 2654435761)) >>> 0;
    const rng = createRng(seed);

    // the tissue
    const cols = Math.min(46 + level * 5, 110);
    const rows = Math.min(30 + level * 3, 76);
    const map = generateMap(rng, cols, rows);
    createSprite({ texture: createPixelTexture(paintMap(map, zone, seed)), anchor: { x: 0, y: 0 }, zIndex: -10 });

    const scene = useScene();
    // the zone's theme with a melody of this level's own; a little faster each lap of the body
    const music = useBackgroundMusic(composeSong(ZONE_THEMES[(level - 1) % ZONE_THEMES.length]!, level, 1 + loop * 0.06));
    const actions = useActions();
    const pointer = usePointer();
    const timer = useTimer();
    const camera = useCamera2d();

    const sfx = {
        shot: useSound({ sfx: { preset: 'hit', pitch: 2.6, seed: 4, volume: 0.25 } }),
        hit: useSound({ sfx: { preset: 'hit', pitch: 1.4, seed: 2, volume: 0.4 } }),
        absorb: useSound({ sfx: { preset: 'coin', seed: 5, volume: 0.5 } }),
        learn: useSound({ sfx: { preset: 'coin', pitch: 0.7, seed: 9, volume: 0.6 } }),
        hurt: useSound({ sfx: { preset: 'hit', pitch: 0.5, seed: 7, volume: 0.5 } }),
        dash: useSound({ sfx: { preset: 'jump', pitch: 1.6, seed: 6, volume: 0.35 } }),
        split: useSound({ sfx: { preset: 'jump', pitch: 0.6, seed: 3, volume: 0.3 } }),
        clear: useSound({ sfx: { preset: 'cheer', length: 2, volume: 0.4 } }),
        dead: useSound({ sfx: { preset: 'explosion', seed: 2, volume: 0.6 } }),
    };

    const makeVirus = useSpawn(VirusPiece, { name: 'Virus', parent: 'scene' });
    const makeBolt = useSpawn(BoltPiece, { name: 'Bolt', parent: 'scene' });
    const makeSpark = useSpawn(SparkPiece, { name: 'Spark', parent: 'scene' });
    const makePop = useSpawn(PopPiece, { name: 'Pop', parent: 'scene' });
    const makeFloater = useSpawn(FloaterPiece, { name: 'Floater', parent: 'scene' });

    // the player, somewhere roomy near the middle
    const start = map.open.reduce((best, p) => {
        const d = Math.hypot(p.x - map.width / 2, p.y - map.height / 2) + rng.next() * 60;
        return d < best.d ? { p, d } : best;
    }, { p: map.open[0]!, d: Infinity }).p;
    const player = {
        x: start.x,
        y: start.y,
        vx: 0,
        vy: 0,
        fx: 1,
        fy: 0,
        size: runStore.state.size,
        hp: runStore.state.hp,
        cooldown: 0,
        hurtFlash: 0,
        hurtSound: 0,
        blink: 2,
        dead: false,
        dashTime: 0,
        dashCooldown: 0,
    };
    const hero = createSprite({ texture: tex.tcell, transform: { x: player.x, y: player.y }, zIndex: 5 });

    // the infection
    const viruses: TVirus[] = [];
    const pool = loop > 0 || level > ZONES.length ? [...zone.pool, rng.pick(VIRUSES).id] : zone.pool;
    const total = Math.min(5 + level * 2, 28);
    const cap = Math.floor(total * 1.5);
    // early levels give the player time to learn before the infection spreads
    const calm = level === 1 ? 2 : level === 2 ? 1.4 : 1;

    const addVirus = (type: TVirusType, x: number, y: number, scale: number) => {
        const obj = makeVirus({ texture: tex.virus[type.id]!, ring: tex.ring, x, y });
        viruses.push({
            obj, type, x, y, vx: 0, vy: 0, scale, maxScale: scale, sinceHit: 9, flash: 0,
            replicateIn: type.replicate * calm * rng.range(0.8, 1.5), absorbing: -1, phase: rng.range(0, 6.28),
            spin: rng.range(-0.8, 0.8), heading: rng.range(0, 6.28), timer: rng.range(0, 2),
        });
    };

    const spots = map.open.filter((p) => Math.hypot(p.x - player.x, p.y - player.y) > 120);
    for (let i = 0; i < total && spots.length; i++) {
        const k = rng.int(0, spots.length - 1);
        const p = spots[k]!;
        spots.splice(k, 1);
        const giant = level % 3 === 0 && i === 0;
        addVirus(virusById(rng.pick(pool)), p.x, p.y, giant ? 3.2 + loop * 0.3 : rng.range(1.3, 2.1) + loop * 0.2 + level * 0.03);
    }

    // drifting cells, for life
    const floaterTex = zone.floater === 'rbc' ? tex.rbc : createPixelTexture(drawSpeck(zone.speck[0], zone.speck[1]), { key: 'speck-' + zone.name });
    const floaters: TFloater[] = [];
    for (let i = 0; i < Math.floor(map.open.length / 40); i++) {
        const p = rng.pick(map.open);
        floaters.push({ sprite: makeFloater({ texture: floaterTex, x: p.x, y: p.y }).api.sprite, x: p.x, y: p.y, vx: rng.range(-8, 8), vy: rng.range(-8, 8), spin: rng.range(-1, 1) });
    }

    const bolts: TBolt[] = [];
    const sparks: TSpark[] = [];
    const pops: TPop[] = [];

    const burst = (x: number, y: number, color: string, n: number, speed = 60) => {
        for (let i = 0; i < n && sparks.length < 160; i++) {
            const a = rng.range(0, Math.PI * 2);
            const s = rng.range(speed * 0.3, speed);
            sparks.push({ obj: makeSpark({ x, y, color, size: rng.pick([1, 2, 2]) }), x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rng.range(0.25, 0.6) });
        }
    };
    const pop = (x: number, y: number, text: string, color: string) => pops.push({ obj: makePop({ x, y, text, color }), life: 1.1 });

    // HUD
    const hud: THudState = {
        hp: player.hp, size: player.size, left: viruses.length, level, zone: zone.name,
        banner: level === 1 ? '¡Dispara para encoger virus!' : zone.name, bannerTime: 2.5,
        fact: '', factTime: 0, shake: 0,
    };
    if (level === 1) {
        hud.fact = 'Cuando un virus sea más pequeño que tú (anillo verde), tócalo para absorberlo y memorizarlo.';
        hud.factTime = 7;
    }
    // launched on the level's first frame, once it is up, so the HUD is drawn over it
    let hudUp = false;
    const showHud = () => {
        if (hudUp) return;
        hudUp = true;
        if (scene.isRunning('Hud')) scene.stop('Hud');
        scene.launch('Hud', { props: { state: hud } });
    };
    const leave = (to: 'Level' | 'GameOver' | 'Menu', props: { level?: number } = {}) => {
        if (scene.isRunning('Hud')) scene.stop('Hud');
        scene.change(to, { props });
    };

    let paused = false;
    let won = false;
    let shakeLeft = 0;
    let shakePower = 0;
    const shake = (power: number, time: number) => {
        shakePower = Math.max(shakePower, power);
        shakeLeft = Math.max(shakeLeft, time);
    };

    const playerRadius = () => PLAYER_R * player.size;
    const virusRadius = (v: TVirus) => v.type.radius * v.scale;
    const absorbable = (v: TVirus) => virusRadius(v) < playerRadius() * 0.85;

    // moves a circle and slides it along walls; returns whether it bumped
    const move = (o: { x: number; y: number; vx: number; vy: number }, r: number, dt: number) => {
        let bumped = false;
        const nx = o.x + o.vx * dt;
        if (!map.hits(nx, o.y, r)) o.x = nx;
        else {
            o.vx *= -0.4;
            bumped = true;
        }
        const ny = o.y + o.vy * dt;
        if (!map.hits(o.x, ny, r)) o.y = ny;
        else {
            o.vy *= -0.4;
            bumped = true;
        }
        return bumped;
    };

    const learn = (v: TVirus) => {
        const first = remembered(v.type.id) === 0;
        memoryStore.set((s) => {
            s.memory[v.type.id] = (s.memory[v.type.id] ?? 0) + 1;
        });
        if (first) {
            sfx.learn.play();
            hud.banner = v.type.name + ' memorizado';
            hud.bannerTime = 2.2;
            hud.fact = v.type.fact + ' Desde ahora le haces más daño.';
            hud.factTime = 6;
            pop(player.x, player.y - 16, '¡NUEVA MEMORIA!', '#fff070');
        } else {
            sfx.absorb.play();
            pop(player.x, player.y - 14, '+MEMORIA x' + remembered(v.type.id), '#8cff8c');
        }
    };

    useUpdate((delta, time) => {
        showHud();
        if (actions.justPressed('pause')) {
            paused = !paused;
            music.fade(paused ? 0.25 : 1, 0.3);
            hud.banner = paused ? (MOBILE ? 'PAUSA  ·  B: menú' : 'PAUSA  ·  Shift: menú') : '';
            hud.bannerTime = paused ? 9999 : 0;
        }
        if (paused) {
            if (actions.justPressed('dash')) leave('Menu');
            return;
        }
        const dt = Math.min(delta, 1 / 30);

        // --- the T cell ---
        if (!player.dead) {
            // a thumb on the stick wins: sliding over the d-pad must not steer as well
            const pad = !joystick.active;
            let ax = pad ? (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0) : 0;
            let ay = pad ? (actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0) : 0;
            let len = Math.hypot(ax, ay);
            if (len > 0) {
                ax /= len;
                ay /= len;
            } else if (joystick.active) {
                // the phone's stick is analog: a small push moves gently
                ax = joystick.x;
                ay = joystick.y;
                len = Math.hypot(ax, ay);
            }
            if (len > 0) {
                player.fx = ax / len;
                player.fy = ay / len;
            }
            const accel = 520;
            player.vx += ax * accel * dt;
            player.vy += ay * accel * dt;
            const drag = Math.pow(0.02, dt);
            player.vx = player.vx * drag + zone.current.x * dt * 3;
            player.vy = player.vy * drag + zone.current.y * dt * 3;
            // B / Shift: a burst of speed, to catch a virus that runs away or to get out of trouble
            player.dashCooldown -= dt;
            player.dashTime -= dt;
            if (actions.justPressed('dash') && player.dashCooldown <= 0) {
                player.dashCooldown = 0.9;
                player.dashTime = 0.2;
                player.vx = player.fx * 290;
                player.vy = player.fy * 290;
                sfx.dash.play();
                burst(player.x, player.y, '#d8eef8', 8, 50);
            }
            if (player.dashTime > 0 && rng.next() < 0.6) burst(player.x - player.fx * 6, player.y - player.fy * 6, '#a8c8dc', 1, 20);
            const top = player.dashTime > 0 ? 300 : 100 / Math.sqrt(player.size);
            const sp = Math.hypot(player.vx, player.vy);
            if (sp > top) {
                player.vx *= top / sp;
                player.vy *= top / sp;
            }
            move(player, Math.min(playerRadius() * 0.7, 10), dt);

            // shooting: mouse aims, Space / J fires where you face
            player.cooldown -= dt;
            let dx = 0;
            let dy = 0;
            if (!MOBILE && pointer.isDown()) {
                const pos = pointer.position();
                dx = (pos ? pos.worldX : player.x) - player.x;
                dy = (pos ? pos.worldY : player.y) - player.y;
            } else if (actions.isDown('fire')) {
                dx = player.fx;
                dy = player.fy;
                if (MOBILE) {
                    // on a phone the shots home in on the nearest virus in sight
                    let best = 170;
                    for (const v of viruses) {
                        if (v.absorbing >= 0 || absorbable(v)) continue;
                        const d = Math.hypot(v.x - player.x, v.y - player.y);
                        if (d < best) {
                            best = d;
                            dx = v.x - player.x;
                            dy = v.y - player.y;
                        }
                    }
                }
            }
            const aim = Math.hypot(dx, dy);
            if (aim > 0.01 && player.cooldown <= 0) {
                player.cooldown = 0.16;
                dx /= aim;
                dy /= aim;
                const bx = player.x + dx * playerRadius();
                const by = player.y + dy * playerRadius();
                bolts.push({ obj: makeBolt({ texture: tex.bolt, x: bx, y: by, tint: '#ffffff' }), x: bx, y: by, vx: dx * 240 + player.vx * 0.3, vy: dy * 240 + player.vy * 0.3, life: 0.7, bonus: false });
                player.vx -= dx * 12;
                player.vy -= dy * 12;
                sfx.shot.play();
            }
        }

        // --- granzyme shots ---
        for (let i = bolts.length - 1; i >= 0; i--) {
            const b = bolts[i]!;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;
            let gone = b.life <= 0;
            if (!gone && map.isWall(b.x, b.y)) {
                burst(b.x, b.y, zone.wallEdge, 4, 40);
                gone = true;
            }
            if (!gone) {
                for (const v of viruses) {
                    if (v.absorbing >= 0) continue;
                    const r = virusRadius(v) + 3;
                    if ((v.x - b.x) ** 2 + (v.y - b.y) ** 2 < r * r) {
                        const bonus = memoryBonus(v.type.id);
                        // a virus never dies from shots alone: the T cell has to absorb it
                        v.scale = Math.max(0.35, v.scale - (0.13 * bonus) / v.type.toughness);
                        v.sinceHit = 0;
                        v.flash = 0.08;
                        v.vx += b.vx * 0.15;
                        v.vy += b.vy * 0.15;
                        burst(b.x, b.y, bonus > 1 ? '#fff070' : v.type.color, bonus > 1 ? 6 : 3, 50);
                        if (bonus > 1 && rng.next() < 0.3) pop(v.x, v.y - virusRadius(v) - 6, 'x' + bonus.toFixed(2).replace(/\.?0+$/, ''), '#fff070');
                        sfx.hit.play();
                        gone = true;
                        break;
                    }
                }
            }
            if (gone) {
                destroy(b.obj);
                bolts.splice(i, 1);
            } else {
                b.obj.api.sprite.transform.x = b.x;
                b.obj.api.sprite.transform.y = b.y;
            }
        }

        // --- the viruses ---
        const pr = playerRadius();
        for (let i = viruses.length - 1; i >= 0; i--) {
            const v = viruses[i]!;
            const s = v.obj.api.sprite;
            const halo = v.obj.api.halo;
            const dx = player.x - v.x;
            const dy = player.y - v.y;
            const dist = Math.hypot(dx, dy) || 1;

            if (v.absorbing >= 0) {
                // pulled into the cell and digested
                v.absorbing += dt;
                const t = Math.min(v.absorbing / 0.3, 1);
                v.x += (player.x - v.x) * Math.min(1, dt * 14);
                v.y += (player.y - v.y) * Math.min(1, dt * 14);
                s.transform.x = v.x;
                s.transform.y = v.y;
                s.transform.scaleX = s.transform.scaleY = v.scale * (1 - t);
                s.transform.rotation += dt * 12;
                halo.visible = false;
                if (t >= 1) {
                    burst(player.x, player.y, v.type.color, 14, 80);
                    learn(v);
                    player.size = Math.min(MAX_SIZE, player.size + 0.03);
                    player.hp = Math.min(100, player.hp + 6);
                    runStore.set((st) => {
                        st.score += 100 * level;
                    });
                    destroy(v.obj);
                    viruses.splice(i, 1);
                }
                continue;
            }

            const small = absorbable(v);
            const r = virusRadius(v);
            v.timer -= dt;
            const speed = v.type.speed * (0.6 + 0.4 / Math.max(0.6, v.scale * 0.8));
            let tx = 0;
            let ty = 0;
            if (small && dist < 100 && !player.dead) {
                // a weakened virus tries to get away
                tx = -dx / dist;
                ty = -dy / dist;
            } else {
                switch (v.type.behavior) {
                    case 'drift':
                        v.heading += Math.sin(time * 0.7 + v.phase) * dt;
                        tx = Math.cos(v.heading) * 0.6;
                        ty = Math.sin(v.heading) * 0.6;
                        break;
                    case 'wobble':
                        v.heading += Math.sin(time * 2 + v.phase) * dt * 2;
                        tx = Math.cos(v.heading);
                        ty = Math.sin(v.heading) + Math.sin(time * 6 + v.phase) * 0.5;
                        break;
                    case 'seek':
                        if (dist < 150 && !player.dead) {
                            tx = dx / dist;
                            ty = dy / dist;
                        } else {
                            v.heading += Math.sin(time + v.phase) * dt;
                            tx = Math.cos(v.heading) * 0.5;
                            ty = Math.sin(v.heading) * 0.5;
                        }
                        break;
                    case 'hop':
                        if (v.timer <= 0) {
                            v.timer = rng.range(1.2, 2.2);
                            const toward = dist < 140 && !player.dead;
                            const a = toward ? Math.atan2(dy, dx) + rng.range(-0.4, 0.4) : rng.range(0, 6.28);
                            v.vx += Math.cos(a) * v.type.speed * 1.6;
                            v.vy += Math.sin(a) * v.type.speed * 1.6;
                        }
                        break;
                    case 'slither':
                        v.heading += Math.sin(time * 1.5 + v.phase) * dt * 1.2;
                        if (dist < 130 && !player.dead) {
                            const want = Math.atan2(dy, dx);
                            v.heading += Math.sin(want - v.heading) * dt * 1.5;
                        }
                        tx = Math.cos(v.heading) + Math.cos(v.heading + 1.57) * Math.sin(time * 5 + v.phase) * 0.6;
                        ty = Math.sin(v.heading) + Math.sin(v.heading + 1.57) * Math.sin(time * 5 + v.phase) * 0.6;
                        break;
                    case 'swim':
                        // run and tumble, like a real bacterium
                        if (v.timer <= 0) {
                            v.timer = rng.range(0.8, 2.4);
                            v.heading = rng.range(0, 6.28);
                        }
                        tx = Math.cos(v.heading);
                        ty = Math.sin(v.heading);
                        break;
                }
            }
            const steer = small ? 5 : 2.5;
            v.vx += (tx * speed - v.vx) * Math.min(1, dt * steer);
            v.vy += (ty * speed - v.vy) * Math.min(1, dt * steer);
            if (v.type.behavior === 'hop') {
                v.vx *= Math.pow(0.15, dt);
                v.vy *= Math.pow(0.15, dt);
            }
            v.vx += zone.current.x * dt * 0.3;
            v.vy += zone.current.y * dt * 0.3;
            if (move(v, Math.min(r * 0.8, 14), dt)) v.heading += Math.PI * rng.range(0.6, 1.4);

            // touching the T cell
            if (!player.dead && dist < r * 0.85 + pr * 0.85) {
                if (small) {
                    v.absorbing = 0;
                    continue;
                }
                const memo = remembered(v.type.id) > 0 ? 0.5 : 1;
                player.hp -= v.type.contact * memo * dt * Math.min(2, v.scale / player.size);
                player.hurtFlash = 0.15;
                const push = 160 * dt;
                player.vx += (dx / dist) * push * 6;
                player.vy += (dy / dist) * push * 6;
                v.vx -= (dx / dist) * push * 2;
                v.vy -= (dy / dist) * push * 2;
                player.hurtSound -= dt;
                if (player.hurtSound <= 0) {
                    player.hurtSound = 0.35;
                    sfx.hurt.play();
                    shake(3, 0.2);
                }
            }

            // regrowth when left alone, and copies of itself while big
            v.sinceHit += dt;
            if (v.sinceHit > 3 && v.scale < v.maxScale) v.scale = Math.min(v.maxScale, v.scale + 0.05 * dt);
            if (v.scale >= 1.2) {
                v.replicateIn -= dt;
                if (v.replicateIn <= 0 && viruses.length < cap) {
                    v.replicateIn = v.type.replicate * calm * rng.range(0.8, 1.3);
                    const a = rng.range(0, 6.28);
                    const cx = v.x + Math.cos(a) * r;
                    const cy = v.y + Math.sin(a) * r;
                    if (!map.hits(cx, cy, 6)) {
                        v.scale -= 0.15;
                        addVirus(v.type, cx, cy, 0.8);
                        burst(cx, cy, v.type.color, 6, 40);
                        pop(cx, cy - 10, 'SE REPLICA', '#ff8080');
                        sfx.split.play();
                    }
                }
            }

            // drawing
            v.flash -= dt;
            s.transform.x = v.x;
            s.transform.y = v.y;
            const pulse = v.flash > 0 ? 1.15 : 1 + Math.sin(time * 3 + v.phase) * 0.03;
            s.transform.scaleX = s.transform.scaleY = v.scale * pulse;
            if (v.type.faces) {
                const want = Math.atan2(v.vy, v.vx);
                s.transform.rotation += Math.atan2(Math.sin(want - s.transform.rotation), Math.cos(want - s.transform.rotation)) * Math.min(1, dt * 6);
            } else if (v.type.behavior === 'hop') {
                s.transform.rotation = Math.sin(time * 4 + v.phase) * 0.15 + v.vx * 0.004;
            } else {
                s.transform.rotation += v.spin * dt;
            }
            s.tint = getColor(v.flash > 0 ? '#ffb0b0' : '#ffffff');
            halo.visible = small;
            if (small) {
                halo.transform.x = v.x;
                halo.transform.y = v.y;
                halo.transform.scaleX = halo.transform.scaleY = (r * 2 + 8) / 30;
                halo.transform.rotation += dt * 1.5;
                halo.tint.a = 0.6 + Math.sin(time * 10) * 0.4;
            }
        }

        // --- life and death ---
        if (!player.dead) {
            player.size = Math.max(player.size, 0.7);
            hero.transform.x = player.x;
            hero.transform.y = player.y;
            const wob = Math.sin(time * 5) * 0.05;
            hero.transform.scaleX = player.size * (1 + wob);
            hero.transform.scaleY = player.size * (1 - wob);
            hero.transform.rotation = player.vx * 0.002;
            player.hurtFlash -= dt;
            hero.tint = getColor(player.hurtFlash > 0 ? '#ff7070' : '#ffffff');
            player.blink -= dt;
            hero.texture = player.blink < 0.12 ? tex.tcellBlink : tex.tcell;
            if (player.blink < 0) player.blink = rng.range(2, 4);
            if (player.hp <= 0) {
                player.dead = true;
                player.hp = 0;
                sfx.dead.play();
                music.fade(0, 1.5);
                burst(player.x, player.y, '#d8eef8', 30, 100);
                hero.visible = false;
                shake(6, 0.5);
                hud.banner = 'Infección...';
                hud.bannerTime = 9999;
                memoryStore.set((s) => {
                    s.bestLevel = Math.max(s.bestLevel, level);
                });
                timer.after(2.2, () => leave('GameOver', { level }));
            }
        }
        if (!won && !player.dead && viruses.length === 0) {
            won = true;
            sfx.clear.play();
            music.fade(0.3, 0.5);
            hud.banner = '¡ZONA DESINFECTADA!';
            hud.bannerTime = 9999;
            player.hp = Math.min(100, player.hp + 25);
            runStore.set((s) => {
                s.level = level + 1;
                s.hp = player.hp;
                s.size = player.size;
                s.score += 500 * level;
            });
            memoryStore.set((s) => {
                s.bestLevel = Math.max(s.bestLevel, level);
            });
            timer.after(2.8, () => leave('Level', { level: level + 1 }));
        }

        // --- decoration ---
        for (let i = sparks.length - 1; i >= 0; i--) {
            const p = sparks[i]!;
            p.life -= dt;
            if (p.life <= 0) {
                destroy(p.obj);
                sparks.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= Math.pow(0.05, dt);
            p.vy *= Math.pow(0.05, dt);
            p.obj.api.sprite.transform.x = p.x;
            p.obj.api.sprite.transform.y = p.y;
            p.obj.api.sprite.tint.a = Math.min(1, p.life * 4);
        }
        for (let i = pops.length - 1; i >= 0; i--) {
            const p = pops[i]!;
            p.life -= dt;
            if (p.life <= 0) {
                destroy(p.obj);
                pops.splice(i, 1);
                continue;
            }
            p.obj.api.label.transform.y -= 18 * dt;
            p.obj.api.label.tint.a = Math.min(1, p.life * 3);
        }
        for (const f of floaters) {
            f.vx += (zone.current.x * 1.5 - f.vx) * dt * 0.5 + rng.range(-4, 4) * dt;
            f.vy += (zone.current.y * 1.5 - f.vy) * dt * 0.5 + rng.range(-4, 4) * dt;
            const nx = f.x + f.vx * dt;
            const ny = f.y + f.vy * dt;
            if (map.isWall(nx, ny)) {
                f.vx *= -1;
                f.vy *= -1;
            } else {
                f.x = nx;
                f.y = ny;
            }
            f.sprite.transform.x = f.x;
            f.sprite.transform.y = f.y;
            f.sprite.transform.rotation += f.spin * dt;
        }

        hud.hp = player.hp;
        hud.size = player.size;
        hud.left = viruses.length;
    });

    // the camera follows once everything has moved
    let camX = player.x - SCREEN_W / 2;
    let camY = player.y - SCREEN_H / 2;
    useLateUpdate((delta) => {
        const clampAxis = (v: number, world: number, screen: number) => (world <= screen ? (world - screen) / 2 : Math.min(Math.max(v, 0), world - screen));
        const wantX = clampAxis(player.x + player.fx * 20 - SCREEN_W / 2, map.width, SCREEN_W);
        const wantY = clampAxis(player.y + player.fy * 14 - SCREEN_H / 2, map.height, SCREEN_H);
        camX += (wantX - camX) * Math.min(1, delta * 6);
        camY += (wantY - camY) * Math.min(1, delta * 6);
        let ox = 0;
        let oy = 0;
        if (shakeLeft > 0) {
            shakeLeft -= delta;
            ox = (Math.random() - 0.5) * 2 * shakePower;
            oy = (Math.random() - 0.5) * 2 * shakePower;
            if (shakeLeft <= 0) shakePower = 0;
        }
        camera.transform.x = Math.round(camX + ox) - SX;
        camera.transform.y = Math.round(camY + oy) - SY;
    });

    return createScene();
};

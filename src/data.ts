import type { TPixels } from 'nacatamalon/pixels';
import { drawAdeno, drawCorona, drawEbola, drawEcoli, drawHiv, drawInfluenza, drawPhage, drawRota } from './art/sprites';

export type TBehavior = 'drift' | 'wobble' | 'seek' | 'hop' | 'slither' | 'swim';

export type TVirusType = {
    id: string;
    name: string;
    fact: string;
    draw: () => TPixels;
    /** Collision radius in world pixels at scale 1. */
    radius: number;
    speed: number;
    behavior: TBehavior;
    /** Damage per second it does on contact while bigger than the player. */
    contact: number;
    /** How hard it is to shrink: higher is tougher. */
    toughness: number;
    /** Seconds between copies of itself while it is big. */
    replicate: number;
    /** Whether the drawing turns to where it goes (true) or tumbles slowly (false). */
    faces: boolean;
    color: string;
};

export const VIRUSES: TVirusType[] = [
    {
        id: 'corona', name: 'Coronavirus', draw: drawCorona, radius: 8, speed: 18, behavior: 'drift', contact: 14, toughness: 1, replicate: 11, faces: false, color: '#e04a50',
        fact: 'SARS-CoV-2: su corona de espículas S se une al receptor ACE2 de las células.',
    },
    {
        id: 'influenza', name: 'Influenza', draw: drawInfluenza, radius: 8, speed: 30, behavior: 'wobble', contact: 12, toughness: 0.9, replicate: 9, faces: false, color: '#9a8ad8',
        fact: 'Influenza: hemaglutinina y neuraminidasa cubren su envoltura. Cambia cada año.',
    },
    {
        id: 'phage', name: 'Bacteriófago T4', draw: drawPhage, radius: 7, speed: 70, behavior: 'hop', contact: 16, toughness: 1.2, replicate: 13, faces: false, color: '#a8e0f0',
        fact: 'Bacteriófago T4: aterriza sobre bacterias e inyecta su ADN con la cola.',
    },
    {
        id: 'hiv', name: 'VIH', draw: drawHiv, radius: 8, speed: 26, behavior: 'seek', contact: 20, toughness: 1.4, replicate: 12, faces: false, color: '#a8e060',
        fact: 'VIH: ataca justamente a los linfocitos T CD4. Su cápside es un cono.',
    },
    {
        id: 'ebola', name: 'Ébola', draw: drawEbola, radius: 9, speed: 24, behavior: 'slither', contact: 24, toughness: 1.3, replicate: 14, faces: true, color: '#a0e070',
        fact: 'Ébola: un filovirus largo como un hilo que se enrosca en un extremo.',
    },
    {
        id: 'adeno', name: 'Adenovirus', draw: drawAdeno, radius: 9, speed: 16, behavior: 'drift', contact: 12, toughness: 1.1, replicate: 12, faces: false, color: '#f0b060',
        fact: 'Adenovirus: cápside icosaédrica de 20 caras con fibras en sus vértices.',
    },
    {
        id: 'ecoli', name: 'E. coli', draw: drawEcoli, radius: 8, speed: 40, behavior: 'swim', contact: 10, toughness: 0.8, replicate: 8, faces: true, color: '#f0a0bc',
        fact: 'E. coli: bacteria en forma de bastón que nada girando sus flagelos.',
    },
    {
        id: 'rota', name: 'Rotavirus', draw: drawRota, radius: 9, speed: 20, behavior: 'drift', contact: 14, toughness: 1, replicate: 10, faces: false, color: '#f8c070',
        fact: 'Rotavirus: su nombre viene de "rota", rueda en latín, por su forma.',
    },
];

export const virusById = (id: string) => VIRUSES.find((v) => v.id === id)!;

export type TZone = {
    name: string;
    floor: string;
    floorLight: string;
    wall: string;
    wallEdge: string;
    wallDeep: string;
    nucleus: string;
    floater: 'rbc' | 'speck';
    speck: [string, string];
    current: { x: number; y: number };
    pool: string[];
};

export const ZONES: TZone[] = [
    {
        name: 'Torrente sanguíneo', floor: '#2e0812', floorLight: '#44101e', wall: '#8a1c2c', wallEdge: '#d04a52', wallDeep: '#5a0e1c', nucleus: '#40081a',
        floater: 'rbc', speck: ['#d0303e', '#f06a6a'], current: { x: 14, y: 0 }, pool: ['hiv', 'ebola', 'ecoli'],
    },
    {
        name: 'Pulmones', floor: '#24101e', floorLight: '#381a2e', wall: '#b85a72', wallEdge: '#f0a0b0', wallDeep: '#7a2c44', nucleus: '#5a1a30',
        floater: 'speck', speck: ['#e8c8d0', '#ffffff'], current: { x: 0, y: -6 }, pool: ['corona', 'influenza', 'adeno'],
    },
    {
        name: 'Intestino', floor: '#22140a', floorLight: '#342010', wall: '#a8582a', wallEdge: '#e8a050', wallDeep: '#643210', nucleus: '#4a2008',
        floater: 'speck', speck: ['#c8a050', '#f0d080'], current: { x: -8, y: 4 }, pool: ['rota', 'phage', 'ecoli'],
    },
    {
        name: 'Ganglio linfático', floor: '#140c26', floorLight: '#22163a', wall: '#5a3a8a', wallEdge: '#9a7ad0', wallDeep: '#2e1c50', nucleus: '#1e1038',
        floater: 'speck', speck: ['#b8a0e8', '#ffffff'], current: { x: 0, y: 0 }, pool: ['hiv', 'adeno', 'influenza'],
    },
    {
        name: 'Cerebro', floor: '#0c1222', floorLight: '#162038', wall: '#6a6488', wallEdge: '#c0b8d8', wallDeep: '#363050', nucleus: '#242040',
        floater: 'speck', speck: ['#8ab8e8', '#e0f0ff'], current: { x: 0, y: 0 }, pool: ['corona', 'rota', 'ebola', 'phage'],
    },
];

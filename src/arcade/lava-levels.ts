// Laberinto de Lava's twelve boards, drawn as text: 24 columns by 12 rows of 16-pixel tiles.
//
//   #  basalt wall            .  floor                S  where Obsi starts
//   E  the way out            *  olivine crystal      O  a hole (Obsi falls in)
//   ~  lava (burns)           X  a crack that opens and closes, lava when open
//   F  fumarole (puffs steam that pushes Obsi away)    A  ash (slows Obsi down)
//   > < ^ v  a slope that pushes that way
//
// `npm run check:lava` checks that each board is the right size and that the way out and every
// crystal can be reached.

export type TLavaLevel = {
    name: string;
    /** What Doña Tina says as the board starts (the new thing on it). */
    tip: string;
    rows: string[];
};

export const COLS = 24;
export const ROWS = 12;
export const TILE = 16;

/** The three places, four boards each. */
export const ZONES = [
    { name: 'Las Laderas', sub: 'faldas del Masaya, al atardecer' },
    { name: 'Tubos de Lava', sub: 'túneles bajo la ladera' },
    { name: 'Cráter Santiago', sub: 'la boca del volcán' },
] as const;

export const LEVELS: TLavaLevel[] = [
    {
        name: 'Primera rodada',
        tip: 'Incliná y rodá hasta la salida. Los olivinos son extra.',
        rows: [
            '########################',
            '#S.....#...............#',
            '#......#...*...........#',
            '#..*...#.......#####...#',
            '#......#.......#...#...#',
            '#......#...#####.*.#...#',
            '#......#...#.......#...#',
            '#..........#...#####...#',
            '#....*.....#...........#',
            '######.....#.......*...#',
            '#..........#..........E#',
            '########################',
        ],
    },
    {
        name: 'Los hoyos',
        tip: 'Los hoyos no tienen fondo. Si rozás el borde, te jala.',
        rows: [
            '########################',
            '#S...O.....O.......*...#',
            '#....O.....O...........#',
            '#....O..*..O....O..O...#',
            '#....O.....O....O..O...#',
            '#..........O....O..O...#',
            '#....O..........O......#',
            '#*...O.....O....O..O...#',
            '#....O.....O.......O...#',
            '#....O.....O....O..O.*.#',
            '#....O..*..O....O..O..E#',
            '########################',
        ],
    },
    {
        name: 'Ceniza',
        tip: 'La ceniza frena. Aprovechala para no pasarte.',
        rows: [
            '########################',
            '#S..AAAA.....#.....O..*#',
            '#...AAAA..O..#..O......#',
            '#####AA#######..O..#####',
            '#*...........A..O......#',
            '#..OO..AAA...#.........#',
            '#..OO..AAA...#####..OO.#',
            '#............*...#..OO.#',
            '#######..#########.....#',
            '#.....O..O.....AAA.....#',
            '#E.......O..*..AAA..O..#',
            '########################',
        ],
    },
    {
        name: 'La ladera',
        tip: 'Un laberinto de verdad. Sin prisa.',
        rows: [
            '########################',
            '#S.#...............#..*#',
            '#..#.###.#####.###.#.#.#',
            '#..#...#.....#...#...#.#',
            '#..###.#####.#.#.#####.#',
            '#......#.*...#.#.......#',
            '#.######.#####.#######.#',
            '#.#....#.....#.O.....#.#',
            '#.#.##.#####.#.#.###.#.#',
            '#...#*.....O.#.#..*#...#',
            '####.#########.#####.#E#',
            '########################',
        ],
    },
    {
        name: 'Tubos de lava',
        tip: 'La lava derrite la obsidiana. Ni la toqués.',
        rows: [
            '########################',
            '#S.......~~~~..........#',
            '#........~~~~....*.....#',
            '#..####..........####..#',
            '#..#..#..~~~~....#.....#',
            '#..#*.#..~~~~....#..~~~#',
            '#..#..#..........#..~~~#',
            '#..#..####..~~~~~#.....#',
            '#.........*.~~~~~...*..#',
            '#~~~~~~.....~~~~~......#',
            '#~~~~~~.......#.......E#',
            '########################',
        ],
    },
    {
        name: 'Las rampas',
        tip: 'Las flechas empujan. Inclinate al revés para aguantar.',
        rows: [
            '########################',
            '#S..>>>>>>>>>>>>>.....*#',
            '#...~~~~~~~~~~~~~......#',
            '#......................#',
            '#..#############....####',
            '#..#*.......<<<<<<<<...#',
            '#..#.~~~~~~~~~~~~~~~...#',
            '#..#...................#',
            '#..######vvvv#######...#',
            '#........vvvv.....*....#',
            '#~~~~~~~~...........E..#',
            '########################',
        ],
    },
    {
        name: 'Grietas que respiran',
        tip: 'Las grietas se abren y se cierran. Pasá cuando estén oscuras.',
        rows: [
            '########################',
            '#S.....X.....#.....*...#',
            '#......X.....#.........#',
            '#......X..*..X.........#',
            '#......X.....#...XXXX..#',
            '#####..X.....#...X..X..#',
            '#*.....X.....#...X.*X..#',
            '#......X.....#...X..X..#',
            '#..XXXXX.....#...XXXX..#',
            '#............X.........#',
            '#..*.........#........E#',
            '########################',
        ],
    },
    {
        name: 'El tubo largo',
        tip: 'Todo junto: rampas, grietas y ceniza.',
        rows: [
            '########################',
            '#S.#~~~~~~~~~~~~~~~~#.E#',
            '#..#.......*........#..#',
            '#..#.~~~~~~~~~~~~~~.#..#',
            '#..#.~............~.#..#',
            '#..#.~.>>>>>>>>>X.~.#..#',
            '#..#.~.^......*.v.~....#',
            '#..#.~.^<<<<<<<<<.~.####',
            '#..#.~............~....#',
            '#....~~~~~~~XX~~~~~~...#',
            '#*.....AAAA............#',
            '########################',
        ],
    },
    {
        name: 'Fumarolas',
        tip: 'Las fumarolas soplan vapor y te empujan. Esperá a que se calmen.',
        rows: [
            '########################',
            '#S.........#...........#',
            '#....F.....#.....F.....#',
            '#..........#...........#',
            '#...*......F......*....#',
            '#..........#...........#',
            '####..######..######..##',
            '#.....O.......O........#',
            '#..F......*.......F....#',
            '#.....O.......O........#',
            '#~~~~~~~~~~~~~~~~~~~..E#',
            '########################',
        ],
    },
    {
        name: 'Borde del cráter',
        tip: 'El río de lava solo se cruza por las grietas.',
        rows: [
            '########################',
            '#S..O...~~~...O...*....#',
            '#...O...~~~...O........#',
            '#.......~~~...O..F..####',
            '#...F...XXX............#',
            '#OOOO...~~~...OOOOOO...#',
            '#*......~~~...>>>>>....#',
            '#...F...~~~.......F..*.#',
            '####....XXX....O.......#',
            '#.......~~~....O...AA..#',
            '#.......~~~....O...AA.E#',
            '########################',
        ],
    },
    {
        name: 'Lago de lava',
        tip: 'Rodeá el lago. La entrada se abre y se cierra.',
        rows: [
            '########################',
            '#S...~~~~~~~~~~~~~~~~~*#',
            '#....~..............~..#',
            '#....~.XXXX..XXXX...~..#',
            '#.F..~.X..F..F..X...~..#',
            '#....~.X........X.F.~..#',
            '#....~.XXXX*.XXXX...~..#',
            '#....~..............~..#',
            '#....~~~~~~~XX~~~~~~~..#',
            '#*........F.........>>E#',
            '#~~~~~~~~~~~~~~~~~~~~~.#',
            '########################',
        ],
    },
    {
        name: 'La boca del Santiago',
        tip: 'La última salida está en el corazón del volcán.',
        rows: [
            '########################',
            '#S.O....#.....F.....O.*#',
            '#..O.##.#.~~~~~~~~~.O..#',
            '#..O..#.#.~.......~....#',
            '#.....#...~.XXXXX.~.OOO#',
            '#OOO..#####.X.E.X.~....#',
            '#*....F.....X...X.~..F.#',
            '#..~~~~~~...XXXXX.~....#',
            '#..~....~.........~.##.#',
            '#..~.*..~~~~XX~~~~~.#*.#',
            '#.....A......AAA.....>.#',
            '########################',
        ],
    },
];

/** Tiles Obsi can roll over without dying straight away (cracks only kill when open). */
export const PASSABLE = new Set(['.', 'S', 'E', '*', 'X', 'F', 'A', '>', '<', '^', 'v']);

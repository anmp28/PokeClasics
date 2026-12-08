export const WORLD_COLS = 64;
export const WORLD_ROWS = 48;
export const TILE_SIZE = 32;

export const WT = {
  GRASS: 0,
  PATH: 1,
  TALL_GRASS: 2,
  WATER: 3,
  TREE: 4,
  WALL: 5,
  CAVE_FLOOR: 6,
  SNOW: 7,
  SNOW_PINE: 8,
  ICE_GRASS: 9,
  BRIDGE: 10,
  PLAZA: 11,
  ELECTRIC_FLOOR: 12
};

export const SOLID_TILES = new Set([WT.WATER, WT.TREE, WT.WALL, WT.SNOW_PINE]);
export const ENCOUNTER_TILES = new Set([WT.TALL_GRASS, WT.CAVE_FLOOR, WT.ICE_GRASS, WT.ELECTRIC_FLOOR]);

export const WORLD_ZONES = [
  {
    id: 'paleta',
    name: 'Pueblo Paleta',
    subtitle: 'Zona Inicial · Lab. Profesor Oak',
    bounds: { x1: 1, y1: 34, x2: 18, y2: 46 },
    arena: 'grass',
    particles: 'leaves',
    levelRange: [5, 8],
    wildPool: [16, 25, 1],
    spawnPoint: { tx: 10, ty: 40 }
  },
  {
    id: 'ruta1',
    name: 'Ruta 1 — Pradera',
    subtitle: 'Hierba Alta y Entrenamiento',
    bounds: { x1: 1, y1: 20, x2: 18, y2: 33 },
    arena: 'grass',
    particles: 'leaves',
    levelRange: [7, 12],
    wildPool: [16, 25, 1, 7],
    spawnPoint: { tx: 10, ty: 27 }
  },
  {
    id: 'bosque',
    name: 'Bosque Verde',
    subtitle: 'Espesura Bicho / Planta',
    bounds: { x1: 1, y1: 1, x2: 18, y2: 19 },
    arena: 'grass',
    particles: 'leaves',
    levelRange: [12, 17],
    wildPool: [1, 214, 212, 25],
    spawnPoint: { tx: 10, ty: 10 }
  },
  {
    id: 'plateada',
    name: 'Ciudad Plateada',
    subtitle: 'Gimnasio Roca · Líder Brock',
    bounds: { x1: 19, y1: 1, x2: 34, y2: 16 },
    arena: 'ruins',
    particles: 'dust',
    levelRange: [15, 19],
    wildPool: [74, 95],
    spawnPoint: { tx: 26, ty: 10 }
  },
  {
    id: 'montemoon',
    name: 'Monte Moon',
    subtitle: 'Caverna de Cristales',
    bounds: { x1: 35, y1: 1, x2: 49, y2: 16 },
    arena: 'volcano',
    particles: 'dust',
    levelRange: [20, 26],
    wildPool: [74, 95, 282, 196],
    spawnPoint: { tx: 42, ty: 10 }
  },
  {
    id: 'celeste',
    name: 'Villa Celeste',
    subtitle: 'Puerto y Gimnasio de Misty',
    bounds: { x1: 50, y1: 1, x2: 62, y2: 20 },
    arena: 'stadium',
    particles: 'sparks',
    levelRange: [24, 29],
    wildPool: [7, 121, 130, 131],
    spawnPoint: { tx: 55, ty: 10 }
  },
  {
    id: 'central',
    name: 'Central y Torre Lavanda',
    subtitle: 'Alta Tensión · Base Rocket',
    bounds: { x1: 19, y1: 17, x2: 40, y2: 33 },
    arena: 'stadium',
    particles: 'sparks',
    levelRange: [30, 38],
    wildPool: [25, 135, 94, 65, 376, 137],
    spawnPoint: { tx: 28, ty: 25 }
  },
  {
    id: 'cumbre',
    name: 'Cumbre Nevada (Navidad)',
    subtitle: 'Evento Invernal · Pinos y Nieve',
    bounds: { x1: 41, y1: 21, x2: 62, y2: 46 },
    arena: 'snow',
    particles: 'snow',
    levelRange: [28, 37],
    wildPool: [215, 225, 461, 473, 144],
    spawnPoint: { tx: 51, ty: 35 }
  },
  {
    id: 'meseta',
    name: 'Meseta Añil — Liga',
    subtitle: 'Plaza del Campeón de Kanto',
    bounds: { x1: 19, y1: 34, x2: 40, y2: 46 },
    arena: 'stadium',
    particles: 'gold',
    levelRange: [44, 52],
    wildPool: [149, 248, 373, 448],
    spawnPoint: { tx: 29, ty: 40 }
  }
];

export const WORLD_HEALS = [
  { id: 'heal_paleta', zoneId: 'paleta', tx: 6, ty: 39, label: 'Fuente Pueblo Paleta' },
  { id: 'heal_plateada', zoneId: 'plateada', tx: 22, ty: 8, label: 'Centro Plateada' },
  { id: 'heal_celeste', zoneId: 'celeste', tx: 52, ty: 8, label: 'Centro Celeste' },
  { id: 'heal_cumbre', zoneId: 'cumbre', tx: 46, ty: 35, label: 'Hoguera Invernal' },
  { id: 'heal_meseta', zoneId: 'meseta', tx: 24, ty: 40, label: 'Altar Liga Añil' }
];

export const WORLD_CHESTS = [
  {
    id: 'chest_ruta1',
    zoneId: 'ruta1',
    tx: 4,
    ty: 21,
    tier: 'normal',
    label: 'Cofre de Ruta 1: +180 Monedas y Poké Ball x4.',
    grant: (data) => { data.addCoins(180); data.addBagItem('pokeball', 4); }
  },
  {
    id: 'chest_bosque',
    zoneId: 'bosque',
    tx: 4,
    ty: 4,
    tier: 'snow',
    label: 'Cofre del Bosque: +1 Caja Nevado y +1 Ticket de Ruleta.',
    grant: (data) => { data.addBox('snow', 1); data.addTickets(1); }
  },
  {
    id: 'chest_montemoon',
    zoneId: 'montemoon',
    tx: 47,
    ty: 4,
    tier: 'normal',
    label: 'Cofre Lunar: +250 Monedas y Caramelo Raro x2.',
    grant: (data) => { data.addCoins(250); data.addBagItem('rarecandy', 2); }
  },
  {
    id: 'chest_celeste',
    zoneId: 'celeste',
    tx: 59,
    ty: 17,
    tier: 'normal',
    label: 'Cofre del Puerto: Super Ball x3 y +2 Fichas de Actividad.',
    grant: (data) => { data.addBagItem('greatball', 3); data.addActivityTokens(2); }
  },
  {
    id: 'chest_central',
    zoneId: 'central',
    tx: 21,
    ty: 29,
    tier: 'normal',
    label: 'Cofre de Alta Tensión: +300 Monedas e Hiperpoción x3.',
    grant: (data) => { data.addCoins(300); data.addBagItem('hyperpotion', 3); }
  },
  {
    id: 'chest_cumbre_gold',
    zoneId: 'cumbre',
    tx: 59,
    ty: 23,
    tier: 'gold',
    label: 'Cofre Navideño Dorado: +1 Caja Dorada de Navidad y +400 Monedas.',
    grant: (data) => { data.addBox('gold', 1); data.addCoins(400); }
  },
  {
    id: 'chest_cumbre_tickets',
    zoneId: 'cumbre',
    tx: 43,
    ty: 43,
    tier: 'snow',
    label: 'Cofre Bajo la Nieve: +1 Caja Nevado y +2 Tickets de Ruleta.',
    grant: (data) => { data.addBox('snow', 1); data.addTickets(2); }
  },
  {
    id: 'chest_meseta_legend',
    zoneId: 'meseta',
    tx: 37,
    ty: 42,
    tier: 'legend',
    label: 'Tesoro del Campeón: +1 Caja Legendaria Festiva, +500 Monedas y +2 Fichas.',
    grant: (data) => { data.addBox('legend', 1); data.addCoins(500); data.addActivityTokens(2); }
  }
];

export const WORLD_NPCS = [
  {
    id: 'npc_oak',
    name: 'Profesor Oak',
    kind: 'trainer',
    palette: { hat: '#cbd5e1', hatTrim: '#f8fafc', hair: '#94a3b8', skin: '#f3c6a5', shirt: '#f8fafc', pants: '#475569', shoes: '#1e293b' },
    tx: 11,
    ty: 37,
    dir: 'S',
    questId: 'quest_oak_welcome',
    dialog: '¡Bienvenido al Mundo Abierto de PokéClasics! Pulsa Shift (o el botón Correr) para moverte rápido y explora cada bioma. ¡Toma este regalo inicial!',
    doneDialog: 'Tu compañero Pokémon caminará contigo por todo Kanto. Cura en las fuentes luminosas cuando lo necesites.',
    rewardLabel: '+200 Monedas y +1 Ticket de Ruleta',
    grant: (data) => { data.addCoins(200); data.addTickets(1); }
  },
  {
    id: 'npc_scout_ruta1',
    name: 'Explorador Tito',
    kind: 'trainer',
    palette: { hat: '#15803d', hatTrim: '#fde047', hair: '#451a03', skin: '#f3c6a5', shirt: '#16a34a', pants: '#78350f', shoes: '#1c1917' },
    tx: 12,
    ty: 26,
    dir: 'W',
    questId: 'quest_tito_tip',
    dialog: '¡Consejo táctico! Los ataques de Agua apagan el tipo Fuego y los de Eléctrico brillan contra Agua. Toma estas Balls para capturar Pokémon salvajes que pasean por la hierba.',
    doneDialog: 'Si ves un Pokémon brillando en dorado en el mapa, ¡es un Shiny salvaje! Corre hacia él para atraparlo.',
    rewardLabel: 'Poké Ball x3 y +1 Ticket de Ruleta',
    grant: (data) => { data.addBagItem('pokeball', 3); data.addTickets(1); }
  },
  {
    id: 'npc_bosque_bug',
    name: 'Cazabichos Leo',
    kind: 'trainer',
    palette: { hat: '#ca8a04', hatTrim: '#fef08a', hair: '#1c1917', skin: '#e8b48e', shirt: '#65a30d', pants: '#3f6212', shoes: '#1c1917' },
    tx: 10,
    ty: 11,
    dir: 'S',
    bossId: 'boss_leo',
    arena: 'grass',
    diff: 'novice',
    level: 14,
    enemies: [1, 214],
    rewardCoins: 200,
    rewardTickets: 1,
    rewardTokens: 1,
    dialog: '¡Mis Pokémon del Bosque Verde son rápidos! ¿Aceptas un duelo amistoso?'
  },
  {
    id: 'npc_brock',
    name: 'Líder Brock',
    kind: 'trainer',
    palette: { hat: '#44403c', hatTrim: '#a8a29e', hair: '#1c1917', skin: '#d6a57c', shirt: '#b45309', pants: '#15803d', shoes: '#292524' },
    tx: 26,
    ty: 6,
    dir: 'S',
    bossId: 'boss_brock',
    arena: 'ruins',
    diff: 'trainer',
    level: 17,
    enemies: [74, 95],
    rewardCoins: 320,
    rewardTickets: 1,
    rewardTokens: 2,
    dialog: 'Soy Brock, Líder de Ciudad Plateada. ¡Demuestra la fuerza de tu equipo contra mi defensa tipo Roca!'
  },
  {
    id: 'npc_sage_moon',
    name: 'Sabio Lunar',
    kind: 'trainer',
    palette: { hat: '#4c1d95', hatTrim: '#c084fc', hair: '#cbd5e1', skin: '#f3c6a5', shirt: '#6d28d9', pants: '#312e81', shoes: '#0f172a' },
    tx: 42,
    ty: 6,
    dir: 'S',
    questId: 'quest_moon_riddle',
    dialog: 'Pista secreta del Monte Moon: en Cumbre Nevada sopla un clima que daña a quienes no son de Hielo... su nombre abre un código secreto en Ajustes.',
    doneDialog: 'Los códigos secretos de la comunidad esconden Pokémon Shiny y Cajas Festivas. ¡Sigue investigando!',
    rewardLabel: '+250 Monedas y +2 Fichas de Actividad',
    grant: (data) => { data.addCoins(250); data.addActivityTokens(2); }
  },
  {
    id: 'npc_misty',
    name: 'Líder Misty',
    kind: 'trainer',
    palette: { hat: '#ea580c', hatTrim: '#fde047', hair: '#ea580c', skin: '#fde2c8', shirt: '#facc15', pants: '#2563eb', shoes: '#dc2626' },
    tx: 57,
    ty: 7,
    dir: 'S',
    bossId: 'boss_misty',
    arena: 'stadium',
    diff: 'trainer',
    level: 27,
    enemies: [131, 121],
    rewardCoins: 380,
    rewardTickets: 1,
    rewardTokens: 2,
    dialog: '¡Hola! Bienvenido a Villa Celeste. ¿Listo para enfrentar mi táctica ofensiva de tipo Agua?'
  },
  {
    id: 'npc_jpter_fan',
    name: 'Veterano PokéSurvivor',
    kind: 'trainer',
    palette: { hat: '#1d4ed8', hatTrim: '#facc15', hair: '#0f172a', skin: '#f3c6a5', shirt: '#0f766e', pants: '#1e293b', shoes: '#0f172a' },
    tx: 25,
    ty: 21,
    dir: 'S',
    questId: 'quest_jpter_tribute',
    dialog: '¡Guiño a JPTER78 y PokéSurvivor! ¿Probaste ya el modo Supervivencia en Modos de Fiesta o el código secreto "jpter"? Toma este impulso.',
    doneDialog: 'Canjea tus Fichas de Actividad en la Tienda Especial para llevarte Pokémon Shiny destacados.',
    rewardLabel: '+2 Tickets de Ruleta y +2 Fichas de Actividad',
    grant: (data) => { data.addTickets(2); data.addActivityTokens(2); }
  },
  {
    id: 'npc_giovanni',
    name: 'Jefe Giovanni',
    kind: 'trainer',
    palette: { hat: '#1e293b', hatTrim: '#ef4444', hair: '#0f172a', skin: '#f1c7a6', shirt: '#334155', pants: '#0f172a', shoes: '#020617' },
    tx: 35,
    ty: 24,
    dir: 'S',
    bossId: 'boss_giovanni',
    arena: 'volcano',
    diff: 'champion',
    level: 42,
    enemies: [306, 445, 248],
    rewardCoins: 550,
    rewardTickets: 2,
    rewardTokens: 3,
    dialog: 'Has llegado demasiado lejos, entrenador. ¡Comprueba el poder bruto de mi equipo en la Central!'
  },
  {
    id: 'npc_santa',
    name: 'Guardián Invernal',
    kind: 'trainer',
    palette: { hat: '#dc2626', hatTrim: '#ffffff', hair: '#f8fafc', skin: '#fde2c8', shirt: '#b91c1c', pants: '#7f1d1d', shoes: '#1c1917' },
    tx: 51,
    ty: 33,
    dir: 'S',
    questId: 'quest_xmas_santa',
    dialog: '¡Jo, jo, jo! ¡Feliz Navidad en Cumbre Nevada! Delibird y yo repartimos Cajas Festivas. ¡Acepta este regalo para celebrar las fiestas!',
    doneDialog: 'No olvides abrir cada día tu regalo del Calendario de Adviento antes del 25 de diciembre.',
    rewardLabel: '+1 Caja Nevado, +1 Ticket de Ruleta y +250 Monedas',
    grant: (data) => { data.addBox('snow', 1); data.addTickets(1); data.addCoins(250); }
  },
  {
    id: 'npc_champion',
    name: 'Campeón de Kanto',
    kind: 'trainer',
    palette: { hat: '#facc15', hatTrim: '#1d4ed8', hair: '#78350f', skin: '#f5cba7', shirt: '#1d4ed8', pants: '#1e1b4b', shoes: '#0f172a' },
    tx: 31,
    ty: 38,
    dir: 'S',
    bossId: 'boss_champion',
    arena: 'stadium',
    diff: 'champion',
    level: 52,
    enemies: [149, 6, 150, 445],
    rewardCoins: 1000,
    rewardTickets: 2,
    rewardTokens: 4,
    dialog: '¡Bienvenido a la Meseta Añil! Si vences a mi equipo de élite demostrarás ser el verdadero Campeón del Mundo Abierto.'
  },
  // Friendly world companion PMD sprites placed near landmarks
  {
    id: 'pmd_paleta_bulba',
    name: 'Bulbasaur de Oak',
    kind: 'pokemon',
    speciesId: 1,
    tx: 13,
    ty: 37,
    dir: 'SW',
    dialog: '¡Bulba-saur! (Se ve lleno de energía junto al Laboratorio del Profesor Oak.)'
  },
  {
    id: 'pmd_celeste_lapras',
    name: 'Lapras del Puerto',
    kind: 'pokemon',
    speciesId: 131,
    tx: 52,
    ty: 11,
    dir: 'S',
    dialog: '¡Laaapras! (Disfruta de la brisa marina junto al puente de Villa Celeste.)'
  },
  {
    id: 'pmd_cumbre_delibird',
    name: 'Delibird Festivo',
    kind: 'pokemon',
    speciesId: 225,
    shiny: true,
    tx: 53,
    ty: 33,
    dir: 'SW',
    dialog: '¡Deli-bird! (Prepara cajas de Navidad relucientes bajo los pinos nevados.)'
  }
];

function fillRect(grid, x1, y1, x2, y2, tile) {
  for (let y = Math.max(0, y1); y <= Math.min(WORLD_ROWS - 1, y2); y++) {
    for (let x = Math.max(0, x1); x <= Math.min(WORLD_COLS - 1, x2); x++) {
      grid[y][x] = tile;
    }
  }
}

export function buildWorldTileGrid() {
  const grid = Array.from({ length: WORLD_ROWS }, () => Array(WORLD_COLS).fill(WT.GRASS));

  // Base biome fills
  fillRect(grid, 1, 1, 18, 19, WT.GRASS);          // Bosque
  fillRect(grid, 19, 1, 34, 16, WT.PLAZA);         // Plateada
  fillRect(grid, 35, 1, 49, 16, WT.CAVE_FLOOR);    // Monte Moon
  fillRect(grid, 50, 1, 62, 20, WT.GRASS);         // Celeste
  fillRect(grid, 19, 17, 29, 33, WT.ELECTRIC_FLOOR); // Central Oeste
  fillRect(grid, 30, 17, 40, 33, WT.CAVE_FLOOR);   // Lavanda Este
  fillRect(grid, 41, 21, 62, 46, WT.SNOW);         // Cumbre Nevada
  fillRect(grid, 19, 34, 40, 46, WT.PLAZA);        // Meseta Añil

  // Outer world border
  for (let x = 0; x < WORLD_COLS; x++) {
    grid[0][x] = x >= 41 ? WT.SNOW_PINE : WT.TREE;
    grid[WORLD_ROWS - 1][x] = x >= 41 ? WT.SNOW_PINE : WT.TREE;
  }
  for (let y = 0; y < WORLD_ROWS; y++) {
    grid[y][0] = WT.TREE;
    grid[y][WORLD_COLS - 1] = y >= 21 ? WT.SNOW_PINE : WT.TREE;
  }

  // Regional dividers with wide openings
  for (let y = 1; y < 47; y++) {
    if (y >= 17 && y <= 19) continue;
    if (y >= 26 && y <= 28) continue;
    if (y >= 39 && y <= 41) continue;
    grid[y][18] = WT.TREE;
  }
  for (let x = 19; x < 63; x++) {
    if (x >= 25 && x <= 27) continue;
    if (x >= 41 && x <= 43) continue;
    if (x >= 54 && x <= 56) continue;
    grid[16][x] = x >= 35 && x <= 49 ? WT.WALL : WT.TREE;
  }
  for (let y = 21; y < 47; y++) {
    if (y >= 25 && y <= 27) continue;
    if (y >= 38 && y <= 40) continue;
    grid[y][40] = WT.SNOW_PINE;
  }

  // Paleta houses & Oak's Lab
  fillRect(grid, 4, 35, 6, 36, WT.WALL);
  fillRect(grid, 10, 35, 13, 36, WT.WALL);
  fillRect(grid, 5, 39, 7, 40, WT.PLAZA);

  // Plateada Gym & walls
  fillRect(grid, 24, 3, 28, 4, WT.WALL);
  fillRect(grid, 21, 7, 23, 9, WT.PLAZA);

  // Bosque Verde trees & tall grass patches
  fillRect(grid, 3, 6, 8, 15, WT.TALL_GRASS);
  fillRect(grid, 12, 7, 16, 15, WT.TALL_GRASS);
  fillRect(grid, 3, 2, 16, 3, WT.TREE);
  fillRect(grid, 3, 4, 6, 5, WT.GRASS);

  // Ruta 1 tall grass flanks
  fillRect(grid, 3, 23, 7, 31, WT.TALL_GRASS);
  fillRect(grid, 13, 23, 17, 31, WT.TALL_GRASS);
  fillRect(grid, 3, 20, 6, 22, WT.GRASS);

  // Monte Moon rocky pillars
  fillRect(grid, 37, 4, 39, 6, WT.WALL);
  fillRect(grid, 44, 11, 46, 13, WT.WALL);

  // Villa Celeste river + bridge
  fillRect(grid, 50, 12, 62, 14, WT.WATER);
  fillRect(grid, 53, 12, 57, 14, WT.BRIDGE);
  fillRect(grid, 51, 16, 55, 19, WT.TALL_GRASS);

  // Cumbre Nevada Christmas Pines + Snow Encounter Grass
  fillRect(grid, 43, 24, 47, 29, WT.ICE_GRASS);
  fillRect(grid, 55, 25, 60, 30, WT.ICE_GRASS);
  fillRect(grid, 48, 39, 58, 43, WT.ICE_GRASS);
  fillRect(grid, 43, 31, 45, 32, WT.SNOW_PINE);
  fillRect(grid, 57, 35, 59, 36, WT.SNOW_PINE);
  fillRect(grid, 48, 23, 50, 24, WT.SNOW_PINE);

  // Meseta Añil pillars
  fillRect(grid, 22, 36, 23, 37, WT.WALL);
  fillRect(grid, 37, 36, 38, 37, WT.WALL);

  // Paved main road network (guaranteed 3 tiles wide where crossing)
  fillRect(grid, 9, 8, 11, 42, WT.PATH);          // Paleta -> Ruta 1 -> Bosque
  fillRect(grid, 9, 8, 57, 10, WT.PATH);          // Bosque -> Plateada -> Monte Moon -> Celeste
  fillRect(grid, 54, 8, 56, 35, WT.PATH);         // Celeste -> Cumbre Nevada
  fillRect(grid, 25, 8, 27, 41, WT.PATH);         // Plateada -> Central -> Meseta
  fillRect(grid, 11, 26, 46, 27, WT.PATH);        // Ruta 1 -> Central -> Cumbre
  fillRect(grid, 11, 39, 52, 41, WT.PATH);        // Paleta -> Meseta -> Cumbre
  fillRect(grid, 42, 8, 43, 27, WT.PATH);         // Monte Moon -> Central

  // Re-lay bridge over river so road crossing Celeste looks clean
  fillRect(grid, 53, 12, 57, 14, WT.BRIDGE);

  // Ensure healing tiles, chests, and NPC tiles are always walkable
  for (const h of WORLD_HEALS) {
    grid[h.ty][h.tx] = WT.PLAZA;
  }
  for (const c of WORLD_CHESTS) {
    if (SOLID_TILES.has(grid[c.ty][c.tx])) {
      grid[c.ty][c.tx] = c.zoneId === 'cumbre' ? WT.SNOW : WT.GRASS;
    }
  }
  for (const n of WORLD_NPCS) {
    if (SOLID_TILES.has(grid[n.ty][n.tx])) {
      grid[n.ty][n.tx] = getZoneAtTile(n.tx, n.ty).id === 'cumbre' ? WT.SNOW : WT.PLAZA;
    }
  }

  return grid;
}

export function getZoneAtTile(tx, ty) {
  for (const z of WORLD_ZONES) {
    if (tx >= z.bounds.x1 && tx <= z.bounds.x2 && ty >= z.bounds.y1 && ty <= z.bounds.y2) {
      return z;
    }
  }
  return WORLD_ZONES[0];
}

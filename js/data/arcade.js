export const ROULETTE_PRIZES = [
  {
    id: 'POCION_MAXIMA',
    label: 'Poción Máxima',
    shortLabel: 'POC. MÁX.',
    color: '#0f766e',
    textColor: '#ccfbf1',
    weight: 35,
    tier: 'common',
    category: 'Curación',
    desc: 'Hiperpoción y Cura Total para restaurar al máximo a tu equipo en combate.'
  },
  {
    id: 'MONEDAS_1000',
    label: '1.000 Monedas',
    shortLabel: '1000 M',
    color: '#b45309',
    textColor: '#fef3c7',
    weight: 25,
    tier: 'uncommon',
    category: 'Economía',
    desc: 'Monedas doradas retro para comprar en la Tienda.'
  },
  {
    id: 'PIEDRA_EVOLUTIVA',
    label: 'Piedra Evolutiva',
    shortLabel: 'P. EVOL.',
    color: '#1e3a8a',
    textColor: '#dbeafe',
    weight: 15,
    tier: 'uncommon',
    category: 'Evolutivo',
    desc: 'Kit evolutivo con Caramelo Raro y +300 Monedas.'
  },
  {
    id: 'CARAMELO_RARO',
    label: 'Caramelo Raro',
    shortLabel: 'C. RARO',
    color: '#4338ca',
    textColor: '#e0e7ff',
    weight: 10,
    tier: 'rare',
    category: 'Entrenamiento',
    desc: 'Caramelo especial que sube 1 nivel al instante a un Pokémon en Caja PC.'
  },
  {
    id: 'HUEVO_MISTERIOSO',
    label: 'Huevo Misterioso',
    shortLabel: 'HUEVO ?',
    color: '#0284c7',
    textColor: '#e0f2fe',
    weight: 7,
    tier: 'rare',
    category: 'Especial',
    desc: 'Eclosiona un Pokémon sorpresa especial + 1 Caja Dorada.'
  },
  {
    id: 'GEMAS_500',
    label: '500 Gemas',
    shortLabel: '500 GEMAS',
    color: '#047857',
    textColor: '#d1fae5',
    weight: 4,
    tier: 'epic',
    category: 'Economía',
    desc: 'Lote supremo: +500 Monedas, +5 Fichas de Actividad y +2 Tickets de Ruleta.'
  },
  {
    id: 'TICKET_SHINY',
    label: 'Ticket Shiny',
    shortLabel: 'TKT. SHINY',
    color: '#6b21a8',
    textColor: '#fde047',
    weight: 3,
    tier: 'epic',
    category: 'Especial',
    desc: 'Cápsula Shiny para transformar a tu Pokémon en Shiny en Caja PC.'
  },
  {
    id: 'MASTER_BALL',
    label: 'Master Ball',
    shortLabel: 'MASTER BALL',
    color: '#ca8a04',
    textColor: '#141619',
    weight: 1,
    tier: 'legendary',
    category: 'Captura',
    desc: 'Captura infalible al 100% para cualquier Pokémon salvaje o legendario.'
  }
];

export const STREAK_REWARDS = [
  {
    day: 1,
    title: 'Día 1 · Bienvenida',
    desc: '+150 Monedas y +1 Ticket de Ruleta.',
    grant: (data) => {
      data.addCoins(150);
      data.addTickets(1);
    }
  },
  {
    day: 2,
    title: 'Día 2 · Ritmo Clásico',
    desc: '+220 Monedas, +1 Ticket de Ruleta y +1 Ficha de Actividad.',
    grant: (data) => {
      data.addCoins(220);
      data.addTickets(1);
      data.addActivityTokens(1);
    }
  },
  {
    day: 3,
    title: 'Día 3 · Regalo Invernal',
    desc: '+300 Monedas, +2 Fichas de Actividad y 1 Caja Nevado.',
    grant: (data) => {
      data.addCoins(300);
      data.addActivityTokens(2);
      data.addBox('snow', 1);
    }
  },
  {
    day: 4,
    title: 'Día 4 · Entrenamiento',
    desc: '+400 Monedas, +2 Tickets de Ruleta y Caramelo Raro x2.',
    grant: (data) => {
      data.addCoins(400);
      data.addTickets(2);
      data.addBagItem('rarecandy', 2);
    }
  },
  {
    day: 5,
    title: 'Día 5 · Cofre Dorado',
    desc: '+550 Monedas, +3 Fichas de Actividad y 1 Caja Dorada.',
    grant: (data) => {
      data.addCoins(550);
      data.addActivityTokens(3);
      data.addBox('gold', 1);
    }
  },
  {
    day: 6,
    title: 'Día 6 · Destello Shiny',
    desc: '+750 Monedas, +3 Tickets de Ruleta, +3 Fichas y Cápsula Shiny x1.',
    grant: (data) => {
      data.addCoins(750);
      data.addTickets(3);
      data.addActivityTokens(3);
      data.addBagItem('shinycapsule', 1);
    }
  },
  {
    day: 7,
    title: 'Día 7 · Gran Premio Racha',
    desc: '+1.500 Monedas, 1 Caja Legendaria Festiva, +4 Tickets de Ruleta y +5 Fichas.',
    grant: (data) => {
      data.addCoins(1500);
      data.addBox('legend', 1);
      data.addTickets(4);
      data.addActivityTokens(5);
    }
  }
];

export const DAILY_MISSIONS_POOL = [
  {
    id: 'dm_wins_2',
    event: 'wins',
    mode: 'sum',
    target: 2,
    title: 'Victoria Clásica',
    desc: 'Gana 2 combates en cualquier modo.',
    rewardTokens: 2,
    rewardTickets: 1,
    rewardCoins: 140
  },
  {
    id: 'dm_party_2',
    event: 'minigames',
    mode: 'sum',
    target: 2,
    title: 'Tarde de Salón',
    desc: 'Completa 2 partidas en Modos de Fiesta / Minijuegos.',
    rewardTokens: 2,
    rewardTickets: 1,
    rewardCoins: 120
  },
  {
    id: 'dm_spin_1',
    event: 'spins',
    mode: 'sum',
    target: 1,
    title: 'Giro del Día',
    desc: 'Gira la Ruleta Diaria al menos 1 vez.',
    rewardTokens: 2,
    rewardTickets: 0,
    rewardCoins: 100
  },
  {
    id: 'dm_tower_2',
    event: 'towerFloors',
    mode: 'sum',
    target: 2,
    title: 'Ascenso en Torre',
    desc: 'Supera 2 pisos en la Torre Batalla.',
    rewardTokens: 3,
    rewardTickets: 1,
    rewardCoins: 180
  },
  {
    id: 'dm_duel_8',
    event: 'duelHits',
    mode: 'sum',
    target: 8,
    title: 'Reflejos de Tipo',
    desc: 'Acierta 8 tipos súper eficaces en Duelo Relámpago.',
    rewardTokens: 2,
    rewardTickets: 1,
    rewardCoins: 130
  },
  {
    id: 'dm_chaos_1',
    event: 'chaosWins',
    mode: 'sum',
    target: 1,
    title: 'Dominador del Caos',
    desc: 'Gana 1 Batalla Caos en Modos de Fiesta.',
    rewardTokens: 3,
    rewardTickets: 1,
    rewardCoins: 160
  }
];

export const WEEKLY_CHALLENGES_POOL = [
  {
    id: 'wc_wins_10',
    event: 'wins',
    mode: 'sum',
    target: 10,
    title: 'Desafío Semanal: Campeón Constante',
    desc: 'Gana 10 combates esta semana.',
    rewardTokens: 6,
    rewardTickets: 4,
    rewardCoins: 650,
    boxId: 'gold'
  },
  {
    id: 'wc_survivor_5',
    event: 'survivorWave',
    mode: 'max',
    target: 5,
    title: 'Desafío Semanal: Espíritu PokéSurvivor',
    desc: 'Supera la Oleada 5 en Supervivencia Survivor.',
    rewardTokens: 7,
    rewardTickets: 4,
    rewardCoins: 700,
    boxId: 'gold'
  },
  {
    id: 'wc_party_6',
    event: 'minigames',
    mode: 'sum',
    target: 6,
    title: 'Desafío Semanal: Rey del Arcade',
    desc: 'Completa 6 partidas en Modos de Fiesta / Minijuegos.',
    rewardTokens: 6,
    rewardTickets: 4,
    rewardCoins: 600,
    boxId: 'gold'
  },
  {
    id: 'wc_tower_4',
    event: 'towerFloor',
    mode: 'max',
    target: 4,
    title: 'Desafío Semanal: Conquista la Torre',
    desc: 'Supera el Piso 4 de la Torre Batalla.',
    rewardTokens: 6,
    rewardTickets: 3,
    rewardCoins: 650,
    boxId: 'gold'
  }
];

export const SPECIAL_SHOP_WINDOW_MS = 6 * 3600 * 1000;

export const SPECIAL_FEATURED_SHINIES = [
  { id: 'sp_shiny_charizard', speciesId: 6, name: 'Charizard Shiny ★', item: 'brokencharm', moves: ['flamethrower', 'airslash', 'dragonpulse', 'roost'] },
  { id: 'sp_shiny_gengar', speciesId: 94, name: 'Gengar Shiny ★', item: 'choicespecs', moves: ['shadowball', 'sludgebomb', 'turboshock', 'nastyplot'] },
  { id: 'sp_shiny_tyranitar', speciesId: 248, name: 'Tyranitar Shiny ★', item: 'leftovers', moves: ['stoneedge', 'crunch', 'earthquake', 'dragondance'] },
  { id: 'sp_shiny_metagross', speciesId: 376, name: 'Metagross Shiny ★', item: 'choiceband', moves: ['ironhead', 'bulletpunch', 'earthquake', 'agility'] },
  { id: 'sp_shiny_gardevoir', speciesId: 282, name: 'Gardevoir Shiny ★', item: 'lifeorb', moves: ['moonblast', 'psychic', 'thunderbolt', 'calmmind'] },
  { id: 'sp_shiny_lucario', speciesId: 448, name: 'Lucario Shiny ★', item: 'brokencharm', moves: ['aurasphere', 'flashcannon', 'bulletpunch', 'nastyplot'] },
  { id: 'sp_shiny_garchomp', speciesId: 445, name: 'Garchomp Shiny ★', item: 'lifeorb', moves: ['earthquake', 'dragonclaw', 'stoneedge', 'swordsdance'] },
  { id: 'sp_shiny_volcarona', speciesId: 637, name: 'Volcarona Shiny ★', item: 'goldberry', moves: ['flamethrower', 'bugbuzz', 'gigadrain', 'agility'] }
];

const SPECIAL_ROTATING_POOL = [
  { id: 'sp_box_snow', kind: 'box', boxId: 'snow', qty: 1, name: 'Caja Nevado', costTokens: 3, minStreak: 0, stock: 2, desc: 'Caja invernal especial con monedas o Pokémon de hielo.' },
  { id: 'sp_box_gold', kind: 'box', boxId: 'gold', qty: 1, name: 'Caja Dorada de Navidad', costTokens: 6, minStreak: 2, stock: 1, desc: 'Caja dorada con alta probabilidad de Shiny u objeto roto.' },
  { id: 'sp_box_legend', kind: 'box', boxId: 'legend', qty: 1, name: 'Caja Legendaria Festiva', costTokens: 10, minStreak: 4, stock: 1, desc: 'La caja más rara con recompensas legendarias.' },
  { id: 'sp_booster_pack', kind: 'booster', name: 'Pack Potenciador', costTokens: 5, minStreak: 2, stock: 2, desc: 'Caramelo Raro x3 + Cápsula Shiny x1 para tu Caja PC.' },
  { id: 'sp_broken_charm', kind: 'item', itemId: 'brokencharm', name: 'Amuleto Roto (Exclusivo)', costTokens: 8, minStreak: 3, stock: 1, desc: 'Equipable: 100% Crítico garantizado y daño x1.4.' },
  { id: 'sp_vampire_claw', kind: 'item', itemId: 'vampireclaw', name: 'Garra Vampiro (Exclusiva)', costTokens: 8, minStreak: 3, stock: 1, desc: 'Equipable: Drena 50% del daño y roba +1 etapa rival.' },
  { id: 'sp_chaos_orb', kind: 'item', itemId: 'chaosorb', name: 'Orbe Caos (Exclusivo)', costTokens: 9, minStreak: 3, stock: 1, desc: 'Equipable: Todo ataque golpea de 2 a 5 veces.' },
  { id: 'sp_infinite_scarf', kind: 'item', itemId: 'infinitescarf', name: 'Banda Infinita (Exclusiva)', costTokens: 8, minStreak: 3, stock: 1, desc: 'Equipable: Prioridad +3 en todos los ataques y Velocidad x2.' },
  { id: 'sp_master_pack', kind: 'bag', bagId: 'masterball', qty: 1, name: 'Master Ball Especial', costTokens: 5, minStreak: 2, stock: 2, desc: 'Captura al 100% en Modo Historia.' }
];

export function getSpecialShopWindowId(nowMs = Date.now()) {
  return Math.floor(nowMs / SPECIAL_SHOP_WINDOW_MS);
}

export function getSpecialShopStock(windowId = getSpecialShopWindowId()) {
  const fixed = [
    { id: 'sp_ticket_1', kind: 'ticket', qty: 1, name: 'Ticket de Ruleta x1', costTokens: 2, minStreak: 0, stock: 5, desc: '1 tirada adicional inmediata en la Ruleta Diaria.' },
    { id: 'sp_ticket_3', kind: 'ticket', qty: 3, name: 'Pack 3 Tickets de Ruleta', costTokens: 5, minStreak: 0, stock: 2, desc: 'Ahorra 1 Ficha de Actividad con este lote de 3 Tickets.' }
  ];

  const pool = [...SPECIAL_ROTATING_POOL];
  const picked = [];
  let seed = (windowId * 2654435761) >>> 0;
  const nextRand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(nextRand() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }

  const shinyIdx = Math.floor(nextRand() * SPECIAL_FEATURED_SHINIES.length);
  const feat = SPECIAL_FEATURED_SHINIES[shinyIdx];
  const featuredSlot = {
    id: `${feat.id}_${windowId}`,
    kind: 'shiny',
    speciesId: feat.speciesId,
    heldItem: feat.item,
    moves: feat.moves,
    name: `${feat.name} (Nv.50)`,
    costTokens: 9,
    minStreak: 3,
    stock: 1,
    desc: 'Pokémon Shiny destacado rotativo Nv.50 con objeto equipado.'
  };

  return [...fixed, ...picked, featuredSlot];
}

export const SURVIVOR_UPGRADES = [
  {
    id: 'surv_heal',
    title: 'Botiquín PokéSurvivor',
    tag: 'CURACIÓN',
    desc: 'Recupera el 60% de PS máximos, limpia estados y restaura 5 PP a cada ataque.',
    apply: (fighter) => {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + Math.max(1, Math.floor(fighter.maxHp * 0.6)));
      fighter.status = null;
      fighter.sleepTurns = 0;
      fighter.moves.forEach(m => {
        m.currentPp = Math.min(m.maxPp, (m.currentPp || 0) + 5);
      });
    }
  },
  {
    id: 'surv_power',
    title: 'Sobrecarga Ofensiva',
    tag: 'ATAQUE +',
    desc: 'Aumenta +18% Ataque y At.Esp base y sube +1 etapa ofensiva permanente en la partida.',
    apply: (fighter) => {
      fighter.baseStats.atk = Math.floor(fighter.baseStats.atk * 1.18);
      fighter.baseStats.spa = Math.floor(fighter.baseStats.spa * 1.18);
      fighter.stages.atk = Math.min(30, (fighter.stages.atk || 0) + 1);
      fighter.stages.spa = Math.min(30, (fighter.stages.spa || 0) + 1);
    }
  },
  {
    id: 'surv_tank',
    title: 'Armadura Titán',
    tag: 'DEFENSA +',
    desc: 'Sube +3 Niveles (+22 PS máx., +18% Def/Def.Esp) y cura 35 PS extra.',
    apply: (fighter) => {
      fighter.level = Math.min(100, fighter.level + 3);
      fighter.maxHp += 22;
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 35);
      fighter.baseStats.def = Math.floor(fighter.baseStats.def * 1.18);
      fighter.baseStats.spd = Math.floor(fighter.baseStats.spd * 1.18);
    }
  },
  {
    id: 'surv_speed',
    title: 'Reflejos Turbo',
    tag: 'VELOCIDAD +',
    desc: 'Aumenta +22% Velocidad base y sube +2 etapas de Velocidad (+25% PS curados).',
    apply: (fighter) => {
      fighter.baseStats.spe = Math.floor(fighter.baseStats.spe * 1.22);
      fighter.stages.spe = Math.min(30, (fighter.stages.spe || 0) + 2);
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + Math.floor(fighter.maxHp * 0.25));
    }
  },
  {
    id: 'surv_relic',
    title: 'Reliquia Caótica',
    tag: 'OBJETO ROTO',
    desc: 'Equipa Garra Vampiro o Amuleto Roto para esta aventura Survivor y cura 30% PS.',
    apply: (fighter) => {
      fighter.item = fighter.item === 'vampireclaw' ? 'brokencharm' : 'vampireclaw';
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + Math.floor(fighter.maxHp * 0.3));
    }
  },
  {
    id: 'surv_fullpp',
    title: 'Éter Máximo + Vigor',
    tag: 'RECARGA',
    desc: 'Restaura todos los PP al máximo, cura 40% PS y sube +1 a todas las estadísticas.',
    apply: (fighter) => {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + Math.floor(fighter.maxHp * 0.4));
      fighter.moves.forEach(m => { m.currentPp = m.maxPp; });
      for (const k of Object.keys(fighter.stages)) {
        fighter.stages[k] = Math.min(30, (fighter.stages[k] || 0) + 1);
      }
    }
  }
];

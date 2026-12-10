export const ITEMS_DB = {
  none:         { id: 'none', name: 'Ninguno', desc: 'Sin objeto.' },
  leftovers:    { id: 'leftovers', name: 'Restos', desc: 'Recupera 1/16 PS cada turno.' },
  lifeorb:      { id: 'lifeorb', name: 'Vidasfera', desc: 'Sube 30% el daño; resta 10% PS al atacar.' },
  focussash:    { id: 'focussash', name: 'Banda Focus', desc: 'Resiste con 1 PS desde el máximo (1 uso).' },
  sitrusberry:  { id: 'sitrusberry', name: 'Baya Zidra', desc: 'Cura 25% PS al bajar de la mitad (1 uso).' },
  rockyhelmet:  { id: 'rockyhelmet', name: 'Casco Dentado', desc: 'Daña 1/6 PS al atacante físico.' },
  choiceband:   { id: 'choiceband', name: 'Cinta Elegida', desc: 'Sube el Ataque un 50%.' },
  choicespecs:  { id: 'choicespecs', name: 'Gafas Elegidas', desc: 'Sube el At.Esp un 50%.' },
  choicescarf:  { id: 'choicescarf', name: 'Pañuelo Elegido', desc: 'Sube la Velocidad un 50%.' },
  brokencharm:  { id: 'brokencharm', name: 'Amuleto Roto', desc: 'ROTO: Crítico garantizado (100%) y daño x1.4.', broken: true },
  infinitescarf:{ id: 'infinitescarf', name: 'Banda Infinita', desc: 'ROTO: Prioridad +3 a todo y Velocidad x2.', broken: true },
  vampireclaw:  { id: 'vampireclaw', name: 'Garra Vampiro', desc: 'ROTO: Drena 50% del daño y roba +1 etapa rival.', broken: true },
  chaosorb:     { id: 'chaosorb', name: 'Orbe Caos', desc: 'ROTO: Cada ataque golpea de 2 a 5 veces.', broken: true },
  goldberry:    { id: 'goldberry', name: 'Baya Dorada', desc: 'ROTO: Cura 100% PS al bajar del 50%.', broken: true }
};

export const ABILITIES_DB = {
  none:         { id: 'none', name: 'Sin Habilidad', desc: 'Sin efecto especial.' },
  intimidate:   { id: 'intimidate', name: 'Intimidación', desc: 'Baja el Ataque rival al entrar.' },
  levitate:     { id: 'levitate', name: 'Levitación', desc: 'Inmune a ataques de Tierra.' },
  drought:      { id: 'drought', name: 'Sequía', desc: 'Activa Sol al entrar.' },
  drizzle:      { id: 'drizzle', name: 'Llovizna', desc: 'Activa Lluvia al entrar.' },
  sandstream:   { id: 'sandstream', name: 'Chorro Arena', desc: 'Activa Tormenta de Arena.' },
  snowwarning:  { id: 'snowwarning', name: 'Nevada', desc: 'Activa Granizo al entrar.' },
  waterabsorb:  { id: 'waterabsorb', name: 'Absorbe Agua', desc: 'Los ataques de Agua curan 25% PS.' },
  flashfire:    { id: 'flashfire', name: 'Absorbe Fuego', desc: 'Inmune a Fuego y potencia sus ataques ígneos.' },
  roughskin:    { id: 'roughskin', name: 'Piel Tosca', desc: 'Daña 1/8 PS tras golpe físico.' },
  sturdy:       { id: 'sturdy', name: 'Robustez', desc: 'Aguanta golpes letales con 1 PS.' },
  blaze:        { id: 'blaze', name: 'Mar Llamas', desc: 'Fuego x1.5 bajo 1/3 PS.' },
  torrent:      { id: 'torrent', name: 'Torrente', desc: 'Agua x1.5 bajo 1/3 PS.' },
  overgrow:     { id: 'overgrow', name: 'Espesura', desc: 'Planta x1.5 bajo 1/3 PS.' },
  guts:         { id: 'guts', name: 'Agallas', desc: 'Ataque x1.5 con estado alterado.' },
  speedboost:   { id: 'speedboost', name: 'Impulso', desc: 'Velocidad +1 cada turno.' },
  pressure:     { id: 'pressure', name: 'Presión', desc: 'Consume 1 PP extra del rival.' },
  innerfocus:   { id: 'innerfocus', name: 'Fuerza Mental', desc: 'Evita Intimidación.' }
};

export const PRESET_MOVES = {
  flamethrower:  { id: 'flamethrower', name: 'Lanzallamas', type: 'fire', cat: 'special', power: 90, acc: 100, pp: 15, prio: 0, status: { type: 'brn', chance: 10 } },
  flareblitz:    { id: 'flareblitz', name: 'Envite Ígneo', type: 'fire', cat: 'physical', power: 120, acc: 100, pp: 15, prio: 0, recoil: 0.33, status: { type: 'brn', chance: 10 } },
  fireblast:     { id: 'fireblast', name: 'Llamarada', type: 'fire', cat: 'special', power: 110, acc: 85, pp: 5, prio: 0, status: { type: 'brn', chance: 10 } },
  willowisp:     { id: 'willowisp', name: 'Fuego Fatuo', type: 'fire', cat: 'status', power: 0, acc: 85, pp: 15, prio: 0, status: { type: 'brn', chance: 100 } },
  hydropump:     { id: 'hydropump', name: 'Hidrobomba', type: 'water', cat: 'special', power: 110, acc: 80, pp: 5, prio: 0 },
  surf:          { id: 'surf', name: 'Surf', type: 'water', cat: 'special', power: 90, acc: 100, pp: 15, prio: 0 },
  scald:         { id: 'scald', name: 'Escaldar', type: 'water', cat: 'special', power: 80, acc: 100, pp: 15, prio: 0, status: { type: 'brn', chance: 30 } },
  waterfall:     { id: 'waterfall', name: 'Cascada', type: 'water', cat: 'physical', power: 80, acc: 100, pp: 15, prio: 0 },
  aquajet:       { id: 'aquajet', name: 'Acua Jet', type: 'water', cat: 'physical', power: 40, acc: 100, pp: 20, prio: 1 },
  thunderbolt:   { id: 'thunderbolt', name: 'Rayo', type: 'electric', cat: 'special', power: 90, acc: 100, pp: 15, prio: 0, status: { type: 'par', chance: 10 } },
  thunder:       { id: 'thunder', name: 'Trueno', type: 'electric', cat: 'special', power: 110, acc: 70, pp: 10, prio: 0, status: { type: 'par', chance: 30 } },
  wildcharge:    { id: 'wildcharge', name: 'Voltio Cruel', type: 'electric', cat: 'physical', power: 90, acc: 100, pp: 15, prio: 0, recoil: 0.25 },
  thunderwave:   { id: 'thunderwave', name: 'Onda Trueno', type: 'electric', cat: 'status', power: 0, acc: 90, pp: 20, prio: 0, status: { type: 'par', chance: 100 } },
  gigadrain:     { id: 'gigadrain', name: 'Gigadrenado', type: 'grass', cat: 'special', power: 75, acc: 100, pp: 10, prio: 0, drain: 0.5 },
  energyball:    { id: 'energyball', name: 'Energibola', type: 'grass', cat: 'special', power: 90, acc: 100, pp: 10, prio: 0 },
  leafblade:     { id: 'leafblade', name: 'Hoja Aguda', type: 'grass', cat: 'physical', power: 90, acc: 100, pp: 15, prio: 0, highCrit: true },
  sleeppowder:   { id: 'sleeppowder', name: 'Somnífero', type: 'grass', cat: 'status', power: 0, acc: 75, pp: 15, prio: 0, status: { type: 'slp', chance: 100 } },
  icebeam:       { id: 'icebeam', name: 'Rayo Hielo', type: 'ice', cat: 'special', power: 90, acc: 100, pp: 10, prio: 0, status: { type: 'frz', chance: 10 } },
  blizzard:      { id: 'blizzard', name: 'Ventisca', type: 'ice', cat: 'special', power: 110, acc: 70, pp: 5, prio: 0, status: { type: 'frz', chance: 10 } },
  iceshard:      { id: 'iceshard', name: 'Canto Helado', type: 'ice', cat: 'physical', power: 40, acc: 100, pp: 30, prio: 1 },
  closecombat:   { id: 'closecombat', name: 'A Bocajarro', type: 'fighting', cat: 'physical', power: 120, acc: 100, pp: 5, prio: 0, selfDrop: { def: -1, spd: -1 } },
  aurasphere:    { id: 'aurasphere', name: 'Esfera Aural', type: 'fighting', cat: 'special', power: 80, acc: 999, pp: 20, prio: 0 },
  drainpunch:    { id: 'drainpunch', name: 'Puño Drenaje', type: 'fighting', cat: 'physical', power: 75, acc: 100, pp: 10, prio: 0, drain: 0.5 },
  sludgebomb:    { id: 'sludgebomb', name: 'Bomba Lodo', type: 'poison', cat: 'special', power: 90, acc: 100, pp: 10, prio: 0, status: { type: 'psn', chance: 30 } },
  toxic:         { id: 'toxic', name: 'Tóxico', type: 'poison', cat: 'status', power: 0, acc: 90, pp: 10, prio: 0, status: { type: 'psn', chance: 100 } },
  earthquake:    { id: 'earthquake', name: 'Terremoto', type: 'ground', cat: 'physical', power: 100, acc: 100, pp: 10, prio: 0 },
  earthpower:    { id: 'earthpower', name: 'Tierra Viva', type: 'ground', cat: 'special', power: 90, acc: 100, pp: 10, prio: 0 },
  airslash:      { id: 'airslash', name: 'Tajo Aéreo', type: 'flying', cat: 'special', power: 75, acc: 95, pp: 15, prio: 0 },
  bravebird:     { id: 'bravebird', name: 'Pájaro Osado', type: 'flying', cat: 'physical', power: 120, acc: 100, pp: 15, prio: 0, recoil: 0.33 },
  roost:         { id: 'roost', name: 'Respiro', type: 'flying', cat: 'status', power: 0, acc: 999, pp: 10, prio: 0, heal: 0.5 },
  psychic:       { id: 'psychic', name: 'Psíquico', type: 'psychic', cat: 'special', power: 90, acc: 100, pp: 10, prio: 0 },
  calmmind:      { id: 'calmmind', name: 'Paz Mental', type: 'psychic', cat: 'status', power: 0, acc: 999, pp: 20, prio: 0, selfBoost: { spa: 1, spd: 1 } },
  agility:       { id: 'agility', name: 'Agilidad', type: 'psychic', cat: 'status', power: 0, acc: 999, pp: 30, prio: 0, selfBoost: { spe: 2 } },
  bugbuzz:       { id: 'bugbuzz', name: 'Zumbido', type: 'bug', cat: 'special', power: 90, acc: 100, pp: 10, prio: 0 },
  xscissor:      { id: 'xscissor', name: 'Tijera X', type: 'bug', cat: 'physical', power: 80, acc: 100, pp: 15, prio: 0 },
  stoneedge:     { id: 'stoneedge', name: 'Roca Afilada', type: 'rock', cat: 'physical', power: 100, acc: 80, pp: 5, prio: 0, highCrit: true },
  rockslide:     { id: 'rockslide', name: 'Avalancha', type: 'rock', cat: 'physical', power: 75, acc: 90, pp: 10, prio: 0 },
  shadowball:    { id: 'shadowball', name: 'Bola Sombra', type: 'ghost', cat: 'special', power: 80, acc: 100, pp: 15, prio: 0 },
  shadowsneak:   { id: 'shadowsneak', name: 'Sombra Vil', type: 'ghost', cat: 'physical', power: 40, acc: 100, pp: 30, prio: 1 },
  dragonclaw:    { id: 'dragonclaw', name: 'Garra Dragón', type: 'dragon', cat: 'physical', power: 80, acc: 100, pp: 15, prio: 0 },
  dracometeor:   { id: 'dracometeor', name: 'Cometa Draco', type: 'dragon', cat: 'special', power: 130, acc: 90, pp: 5, prio: 0, selfDrop: { spa: -2 } },
  dragonpulse:   { id: 'dragonpulse', name: 'Pulso Dragón', type: 'dragon', cat: 'special', power: 85, acc: 100, pp: 10, prio: 0 },
  dragondance:   { id: 'dragondance', name: 'Danza Dragón', type: 'dragon', cat: 'status', power: 0, acc: 999, pp: 20, prio: 0, selfBoost: { atk: 1, spe: 1 } },
  crunch:        { id: 'crunch', name: 'Triturar', type: 'dark', cat: 'physical', power: 80, acc: 100, pp: 15, prio: 0 },
  darkpulse:     { id: 'darkpulse', name: 'Pulso Umbrío', type: 'dark', cat: 'special', power: 80, acc: 100, pp: 15, prio: 0 },
  nastyplot:     { id: 'nastyplot', name: 'Maquinación', type: 'dark', cat: 'status', power: 0, acc: 999, pp: 20, prio: 0, selfBoost: { spa: 2 } },
  bulletpunch:   { id: 'bulletpunch', name: 'Puño Bala', type: 'steel', cat: 'physical', power: 40, acc: 100, pp: 30, prio: 1 },
  ironhead:      { id: 'ironhead', name: 'Cabeza Hierro', type: 'steel', cat: 'physical', power: 80, acc: 100, pp: 15, prio: 0 },
  flashcannon:   { id: 'flashcannon', name: 'Foco Resplandor', type: 'steel', cat: 'special', power: 80, acc: 100, pp: 10, prio: 0 },
  moonblast:     { id: 'moonblast', name: 'Fuerza Lunar', type: 'fairy', cat: 'special', power: 95, acc: 100, pp: 15, prio: 0 },
  dazzlinggleam: { id: 'dazzlinggleam', name: 'Brillo Mágico', type: 'fairy', cat: 'special', power: 80, acc: 100, pp: 10, prio: 0 },
  quickattack:   { id: 'quickattack', name: 'Ataque Rápido', type: 'normal', cat: 'physical', power: 40, acc: 100, pp: 30, prio: 1 },
  extremespeed:  { id: 'extremespeed', name: 'Vel. Extrema', type: 'normal', cat: 'physical', power: 80, acc: 100, pp: 5, prio: 2 },
  bodyslam:      { id: 'bodyslam', name: 'Golpe Cuerpo', type: 'normal', cat: 'physical', power: 85, acc: 100, pp: 15, prio: 0, status: { type: 'par', chance: 30 } },
  swordsdance:   { id: 'swordsdance', name: 'Danza Espada', type: 'normal', cat: 'status', power: 0, acc: 999, pp: 20, prio: 0, selfBoost: { atk: 2 } },
  growl:         { id: 'growl', name: 'Gruñido', type: 'normal', cat: 'status', power: 0, acc: 100, pp: 40, prio: 0, foeDrop: { atk: -1 } },
  screech:       { id: 'screech', name: 'Chirrido', type: 'normal', cat: 'status', power: 0, acc: 85, pp: 40, prio: 0, foeDrop: { def: -2 } },
  recover:       { id: 'recover', name: 'Recuperación', type: 'normal', cat: 'status', power: 0, acc: 999, pp: 10, prio: 0, heal: 0.5 },
  sunnyday:      { id: 'sunnyday', name: 'Día Soleado', type: 'fire', cat: 'status', power: 0, acc: 999, pp: 5, prio: 0, weather: 'sun' },
  raindance:     { id: 'raindance', name: 'Danza Lluvia', type: 'water', cat: 'status', power: 0, acc: 999, pp: 5, prio: 0, weather: 'rain' },
  sandstorm:     { id: 'sandstorm', name: 'Tormenta Arena', type: 'rock', cat: 'status', power: 0, acc: 999, pp: 10, prio: 0, weather: 'sand' },
  hail:          { id: 'hail', name: 'Granizo', type: 'ice', cat: 'status', power: 0, acc: 999, pp: 10, prio: 0, weather: 'hail' },
  brokenburst:   { id: 'brokenburst', name: 'Ráfaga Rota', type: 'normal', cat: 'special', power: 45, acc: 999, pp: 15, prio: 2, hits: 5 },
  stattheft:     { id: 'stattheft', name: 'Robo Cósmico', type: 'dark', cat: 'physical', power: 85, acc: 100, pp: 10, prio: 0, stealStages: true },
  absolutestrike:{ id: 'absolutestrike', name: 'Golpe Absoluto', type: 'fighting', cat: 'physical', power: 130, acc: 100, pp: 10, prio: 1, alwaysCrit: true },
  turboshock:    { id: 'turboshock', name: 'Sobrecarga Turbo', type: 'electric', cat: 'special', power: 95, acc: 100, pp: 15, prio: 0, postSelfBoost: { spa: 2, spe: 2 } }
};

export const PRESET_POKEMON = [
  { id: 1,   name: 'Bulbasaur',  types: ['grass','poison'],   stats: { hp:45, atk:49, def:49, spa:65, spd:65, spe:45 },   ability: 'overgrow',   moves: ['gigadrain','sludgebomb','sleeppowder','bodyslam'] },
  { id: 3,   name: 'Venusaur',   types: ['grass','poison'],   stats: { hp:80, atk:82, def:83, spa:100, spd:100, spe:80 }, ability: 'overgrow',   moves: ['gigadrain','sludgebomb','sleeppowder','earthquake'] },
  { id: 4,   name: 'Charmander', types: ['fire'],             stats: { hp:39, atk:52, def:43, spa:60, spd:50, spe:65 },   ability: 'blaze',      moves: ['flamethrower','dragonpulse','quickattack','growl'] },
  { id: 6,   name: 'Charizard',  types: ['fire','flying'],    stats: { hp:78, atk:84, def:78, spa:109, spd:85, spe:100 }, ability: 'blaze',      moves: ['flamethrower','airslash','dragonpulse','roost'] },
  { id: 7,   name: 'Squirtle',   types: ['water'],            stats: { hp:44, atk:48, def:65, spa:50, spd:64, spe:43 },   ability: 'torrent',    moves: ['surf','icebeam','aquajet','bodyslam'] },
  { id: 9,   name: 'Blastoise',  types: ['water'],            stats: { hp:79, atk:83, def:100, spa:85, spd:105, spe:78 }, ability: 'torrent',    moves: ['scald','icebeam','darkpulse','aquajet'] },
  { id: 16,  name: 'Pidgey',     types: ['normal','flying'],  stats: { hp:40, atk:45, def:40, spa:35, spd:35, spe:56 },   ability: 'innerfocus', moves: ['quickattack','airslash','agility','roost'] },
  { id: 25,  name: 'Pikachu',    types: ['electric'],         stats: { hp:55, atk:80, def:50, spa:85, spd:60, spe:105 },  ability: 'innerfocus', moves: ['thunderbolt','quickattack','thunderwave','ironhead'] },
  { id: 59,  name: 'Arcanine',   types: ['fire'],             stats: { hp:90, atk:110, def:80, spa:100, spd:80, spe:95 }, ability: 'intimidate', moves: ['flareblitz','extremespeed','wildcharge','willowisp'] },
  { id: 65,  name: 'Alakazam',   types: ['psychic'],          stats: { hp:55, atk:50, def:45, spa:135, spd:95, spe:120 }, ability: 'innerfocus', moves: ['psychic','shadowball','aurasphere','calmmind'] },
  { id: 68,  name: 'Machamp',    types: ['fighting'],         stats: { hp:90, atk:130, def:80, spa:65, spd:85, spe:55 },  ability: 'guts',       moves: ['closecombat','stoneedge','bulletpunch','earthquake'] },
  { id: 74,  name: 'Geodude',    types: ['rock','ground'],    stats: { hp:40, atk:80, def:100, spa:30, spd:30, spe:20 },  ability: 'sturdy',     moves: ['rockslide','earthquake','bodyslam','sandstorm'] },
  { id: 94,  name: 'Gengar',     types: ['ghost','poison'],   stats: { hp:60, atk:65, def:60, spa:130, spd:75, spe:110 }, ability: 'levitate',   moves: ['shadowball','sludgebomb','nastyplot','willowisp'] },
  { id: 95,  name: 'Onix',       types: ['rock','ground'],    stats: { hp:35, atk:45, def:160, spa:30, spd:45, spe:70 },  ability: 'sturdy',     moves: ['rockslide','earthquake','ironhead','screech'] },
  { id: 121, name: 'Starmie',    types: ['water','psychic'],  stats: { hp:60, atk:75, def:85, spa:100, spd:85, spe:115 }, ability: 'innerfocus', moves: ['surf','psychic','icebeam','recover'] },
  { id: 130, name: 'Gyarados',   types: ['water','flying'],   stats: { hp:95, atk:125, def:79, spa:60, spd:100, spe:81 }, ability: 'intimidate', moves: ['waterfall','earthquake','dragondance','crunch'] },
  { id: 131, name: 'Lapras',     types: ['water','ice'],      stats: { hp:130, atk:85, def:80, spa:85, spd:95, spe:60 },  ability: 'waterabsorb',moves: ['icebeam','surf','thunderbolt','iceshard'] },
  { id: 135, name: 'Jolteon',    types: ['electric'],         stats: { hp:65, atk:65, def:60, spa:110, spd:95, spe:130 }, ability: 'pressure',   moves: ['thunderbolt','shadowball','thunderwave','agility'] },
  { id: 137, name: 'Porygon',    types: ['normal'],           stats: { hp:65, atk:60, def:70, spa:85, spd:75, spe:40 },  ability: 'innerfocus', moves: ['thunderbolt','icebeam','psychic','recover'] },
  { id: 143, name: 'Snorlax',    types: ['normal'],           stats: { hp:160, atk:110, def:65, spa:65, spd:110, spe:30 },ability: 'sturdy',     moves: ['bodyslam','earthquake','crunch','recover'] },
  { id: 144, name: 'Articuno',   types: ['ice','flying'],     stats: { hp:90, atk:85, def:100, spa:95, spd:125, spe:85 }, ability: 'snowwarning',moves: ['blizzard','icebeam','airslash','roost'] },
  { id: 149, name: 'Dragonite',  types: ['dragon','flying'],  stats: { hp:91, atk:134, def:95, spa:100, spd:100, spe:80 },ability: 'innerfocus', moves: ['dragonclaw','extremespeed','dragondance','roost'] },
  { id: 150, name: 'Mewtwo',     types: ['psychic'],          stats: { hp:106, atk:110, def:90, spa:154, spd:90, spe:130 },ability: 'pressure',  moves: ['psychic','aurasphere','icebeam','calmmind'] },
  { id: 196, name: 'Espeon',     types: ['psychic'],          stats: { hp:65, atk:65, def:60, spa:130, spd:95, spe:110 }, ability: 'innerfocus', moves: ['psychic','dazzlinggleam','shadowball','calmmind'] },
  { id: 212, name: 'Scizor',     types: ['bug','steel'],      stats: { hp:70, atk:130, def:100, spa:55, spd:80, spe:65 }, ability: 'sturdy',     moves: ['bulletpunch','xscissor','swordsdance','roost'] },
  { id: 214, name: 'Heracross',  types: ['bug','fighting'],   stats: { hp:80, atk:125, def:75, spa:40, spd:95, spe:85 },  ability: 'guts',       moves: ['closecombat','xscissor','stoneedge','swordsdance'] },
  { id: 215, name: 'Sneasel',    types: ['dark','ice'],       stats: { hp:55, atk:95, def:55, spa:35, spd:75, spe:115 },  ability: 'innerfocus', moves: ['iceshard','crunch','swordsdance','agility'] },
  { id: 225, name: 'Delibird',   types: ['ice','flying'],     stats: { hp:65, atk:85, def:65, spa:95, spd:65, spe:95 },   ability: 'snowwarning',moves: ['icebeam','iceshard','airslash','brokenburst'] },
  { id: 248, name: 'Tyranitar',  types: ['rock','dark'],      stats: { hp:100, atk:134, def:110, spa:95, spd:100, spe:61 },ability: 'sandstream', moves: ['stoneedge','crunch','earthquake','dragondance'] },
  { id: 282, name: 'Gardevoir',  types: ['psychic','fairy'],  stats: { hp:68, atk:65, def:65, spa:125, spd:115, spe:80 }, ability: 'innerfocus', moves: ['moonblast','psychic','thunderbolt','calmmind'] },
  { id: 306, name: 'Aggron',     types: ['steel','rock'],     stats: { hp:70, atk:110, def:180, spa:60, spd:60, spe:50 }, ability: 'sturdy',     moves: ['ironhead','rockslide','earthquake','screech'] },
  { id: 330, name: 'Flygon',     types: ['ground','dragon'],  stats: { hp:80, atk:100, def:80, spa:80, spd:80, spe:100 }, ability: 'levitate',   moves: ['earthquake','dragonclaw','stoneedge','dragondance'] },
  { id: 373, name: 'Salamence',  types: ['dragon','flying'],  stats: { hp:95, atk:135, def:80, spa:110, spd:80, spe:100 },ability: 'intimidate', moves: ['dragonclaw','earthquake','flamethrower','dragondance'] },
  { id: 376, name: 'Metagross',  types: ['steel','psychic'],  stats: { hp:80, atk:135, def:130, spa:95, spd:90, spe:70 }, ability: 'innerfocus', moves: ['ironhead','bulletpunch','earthquake','agility'] },
  { id: 445, name: 'Garchomp',   types: ['dragon','ground'],  stats: { hp:108, atk:130, def:95, spa:80, spd:85, spe:102 },ability: 'roughskin',  moves: ['earthquake','dragonclaw','stoneedge','swordsdance'] },
  { id: 448, name: 'Lucario',    types: ['fighting','steel'], stats: { hp:70, atk:110, def:70, spa:115, spd:70, spe:90 }, ability: 'innerfocus', moves: ['aurasphere','flashcannon','bulletpunch','nastyplot'] },
  { id: 461, name: 'Weavile',    types: ['dark','ice'],       stats: { hp:70, atk:120, def:65, spa:45, spd:85, spe:125 }, ability: 'pressure',   moves: ['iceshard','crunch','swordsdance','closecombat'] },
  { id: 473, name: 'Mamoswine',  types: ['ice','ground'],     stats: { hp:110, atk:130, def:80, spa:70, spd:60, spe:80 }, ability: 'snowwarning',moves: ['iceshard','earthquake','stoneedge','bodyslam'] },
  { id: 635, name: 'Hydreigon',  types: ['dark','dragon'],    stats: { hp:92, atk:105, def:90, spa:125, spd:90, spe:98 }, ability: 'levitate',   moves: ['darkpulse','dracometeor','flamethrower','nastyplot'] },
  { id: 637, name: 'Volcarona',  types: ['bug','fire'],       stats: { hp:85, atk:60, def:65, spa:135, spd:105, spe:100 },ability: 'flashfire',  moves: ['flamethrower','bugbuzz','gigadrain','agility'] }
];

export const STORY_STAGES = [
  { id: 0, title: 'Ruta 1 — Hierba Alta', kind: 'wild', arena: 'grass', diff: 'novice', level: 8, rewardCoins: 90, enemies: [16, 25], desc: 'Pokémon salvajes ideales para entrenar y capturar.' },
  { id: 1, title: 'Bosque Verde — Salvajes', kind: 'wild', arena: 'grass', diff: 'novice', level: 13, rewardCoins: 120, enemies: [1, 16, 214], desc: 'Encuentros variados entre la espesura.' },
  { id: 2, title: 'Gimnasio Plateado — Brock', kind: 'gym', arena: 'ruins', diff: 'trainer', level: 16, rewardCoins: 240, enemies: [74, 95], desc: 'Líder Brock: especialista en tipo Roca.' },
  { id: 3, title: 'Monte Moon — Salvajes', kind: 'wild', arena: 'volcano', diff: 'trainer', level: 22, rewardCoins: 170, enemies: [74, 282, 196], desc: 'Cueva profunda con especies raras capturables.' },
  { id: 4, title: 'Gimnasio Celeste — Misty', kind: 'gym', arena: 'stadium', diff: 'trainer', level: 26, rewardCoins: 300, enemies: [131, 121], desc: 'Líder Misty: dominio del tipo Agua.' },
  { id: 5, title: 'Cumbre Nevada — Evento', kind: 'wild', arena: 'snow', diff: 'trainer', level: 30, rewardCoins: 260, enemies: [215, 225, 473], desc: 'Ventisca navideña con Pokémon de tipo Hielo capturables.' },
  { id: 6, title: 'Central Eléctrica — Salvajes', kind: 'wild', arena: 'stadium', diff: 'trainer', level: 34, rewardCoins: 240, enemies: [25, 135, 376], desc: 'Zona de alta tensión con Pokémon rápidos.' },
  { id: 7, title: 'Torre Lavanda — Entrenadores', kind: 'gym', arena: 'ruins', diff: 'trainer', level: 38, rewardCoins: 360, enemies: [94, 65, 248], desc: 'Piso superior de la torre espectral.' },
  { id: 8, title: 'Silph S.A. — Jefe Giovanni', kind: 'gym', arena: 'volcano', diff: 'champion', level: 45, rewardCoins: 500, enemies: [306, 445, 248], desc: 'Batalla dura contra el líder del Team Rocket.' },
  { id: 9, title: 'Meseta Añil — Campeón', kind: 'gym', arena: 'stadium', diff: 'champion', level: 55, rewardCoins: 900, enemies: [149, 6, 150, 445], desc: 'Desafío final por el título de Campeón de Kanto.' }
];

export const SHOP_CATALOG = {
  broken: [
    { id: 'mod_uncappedBoosts', type: 'mod', modKey: 'uncappedBoosts', name: 'Sin Tope de Stats', price: 650, desc: 'Elimina el límite +6 de boosts: acumula estadísticas al infinito.' },
    { id: 'mod_comboMode', type: 'mod', modKey: 'comboMode', name: 'Cadena Combo', price: 500, desc: 'Cada golpe seguido sube el multiplicador de daño (+25% acumulable).' },
    { id: 'mod_doubleTap', type: 'mod', modKey: 'doubleTap', name: 'Doble Golpe Roto', price: 850, desc: 'Cada ataque ofensivo lanza un segundo golpe extra al 50% de daño.' },
    { id: 'mod_shinyLuck', type: 'mod', modKey: 'shinyLuck', name: 'Imán Shiny', price: 450, desc: 'Eleva la probabilidad de encuentros Shiny al 50%.' }
  ],
  items: [
    { id: 'brokencharm', type: 'item', name: 'Amuleto Roto', price: 700, desc: 'Equipable: Crítico 100% asegurado y +40% de daño.' },
    { id: 'infinitescarf', type: 'item', name: 'Banda Infinita', price: 650, desc: 'Equipable: Prioridad +3 en todo y Velocidad x2.' },
    { id: 'vampireclaw', type: 'item', name: 'Garra Vampiro', price: 600, desc: 'Equipable: Roba 50% PS y +1 etapa de stat rival al golpear.' },
    { id: 'chaosorb', type: 'item', name: 'Orbe Caos', price: 750, desc: 'Equipable: Todo ataque golpea 2 a 5 veces.' },
    { id: 'goldberry', type: 'item', name: 'Baya Dorada', price: 400, desc: 'Equipable: Cura 100% PS al bajar de la mitad.' },
    { id: 'lifeorb', type: 'item', name: 'Vidasfera', price: 220, desc: 'Equipable: +30% de daño a cambio de 10% PS.' },
    { id: 'leftovers', type: 'item', name: 'Restos', price: 200, desc: 'Equipable: Recupera 1/16 PS cada turno.' },
    { id: 'focussash', type: 'item', name: 'Banda Focus', price: 180, desc: 'Equipable: Aguanta un golpe letal con 1 PS.' }
  ],
  bag: [
    { id: 'pokeball', type: 'bag', qty: 5, name: 'Poké Ball x5', price: 80, desc: 'Captura Pokémon salvajes en Modo Historia.' },
    { id: 'greatball', type: 'bag', qty: 3, name: 'Super Ball x3', price: 140, desc: 'Mayor ratio de captura contra salvajes.' },
    { id: 'masterball', type: 'bag', qty: 1, name: 'Master Ball x1', price: 550, desc: 'Captura garantizada al 100% en cualquier combate salvaje.' },
    { id: 'potion', type: 'bag', qty: 3, name: 'Poción x3', price: 75, desc: 'Restaura 60 PS en combate desde Mochila.' },
    { id: 'hyperpotion', type: 'bag', qty: 2, name: 'Hiperpoción x2', price: 160, desc: 'Restaura 100% PS en combate desde Mochila.' },
    { id: 'fullheal', type: 'bag', qty: 3, name: 'Cura Total x3', price: 90, desc: 'Limpia quemadura, parálisis, sueño, veneno o hielo.' },
    { id: 'rarecandy', type: 'bag', qty: 1, name: 'Caramelo Raro', price: 180, desc: 'Sube +5 Niveles al Pokémon seleccionado en Caja PC.' },
    { id: 'shinycapsule', type: 'bag', qty: 1, name: 'Cápsula Shiny', price: 380, desc: 'Vuelve Shiny al Pokémon seleccionado en Caja PC.' }
  ],
  christmas: [
    { id: 'box_snow', type: 'box', boxId: 'snow', name: 'Caja Nevado', price: 260, desc: 'Premio invernal: monedas, objetos útiles o Pokémon de hielo (25% Shiny).' },
    { id: 'box_gold', type: 'box', boxId: 'gold', name: 'Caja Dorada de Navidad', price: 520, desc: 'Premio dorado: monedas altas, objeto roto o Pokémon fuerte (45% Shiny).' },
    { id: 'box_legend', type: 'box', boxId: 'legend', name: 'Caja Legendaria Festiva', price: 950, desc: 'Premio máximo: muchas monedas, mejora o Pokémon legendario (65% Shiny).' }
  ],
  gacha: [
    { id: 'pack_classic', type: 'gacha', tier: 'classic', name: 'Sobre Clásico', price: 220, desc: '1 Pokémon aleatorio (Nv.25-40) con 20% prob. Shiny.' },
    { id: 'pack_elite', type: 'gacha', tier: 'elite', name: 'Sobre Élite Roto', price: 480, desc: '1 Pokémon fuerte (Nv.50), 40% Shiny y objeto equipado.' }
  ]
};

export const ACHIEVEMENTS_DB = [
  { id: 'first_starter', name: 'Primer Compañero', desc: 'Elige tu primer Pokémon con el Profesor Oak.', rewardCoins: 150, check: s => s.starterPicked },
  { id: 'first_win', name: 'Bautismo de Combate', desc: 'Gana tu primer combate.', rewardCoins: 120, check: s => s.winsTotal >= 1 },
  { id: 'wins_10', name: 'Veterano de Consola', desc: 'Alcanza 10 victorias totales.', rewardCoins: 350, check: s => s.winsTotal >= 10 },
  { id: 'catch_3', name: 'Cazador de Ruta', desc: 'Captura 3 Pokémon salvajes en Modo Historia.', rewardCoins: 220, check: s => s.caughtCount >= 3 },
  { id: 'shiny_owner', name: 'Brillo Único', desc: 'Consigue al menos 1 Pokémon Shiny en tu equipo o PC.', rewardCoins: 300, check: s => s.shiniesOwned >= 1 },
  { id: 'tower_3', name: 'Aspirante de Torre', desc: 'Alcanza el Piso 3 en Torre Batalla.', rewardCoins: 250, check: s => s.towerBest >= 3 },
  { id: 'tower_7', name: 'Rey de la Torre', desc: 'Alcanza el Piso 7 en Torre Batalla.', rewardCoins: 700, check: s => s.towerBest >= 7 },
  { id: 'crit_10', name: 'Golpe Quirúrgico', desc: 'Acierta 10 golpes críticos en batalla.', rewardCoins: 240, check: s => s.critsLanded >= 10 },
  { id: 'combo_breaker', name: 'Combo Desatado', desc: 'Alcanza un multiplicador de Combo x2.0 o superior.', rewardCoins: 320, check: s => s.maxCombo >= 2.0 },
  { id: 'code_hunter', name: 'Cazacódigos', desc: 'Canjea 3 códigos distintos en Ajustes.', rewardCoins: 300, check: s => s.codesRedeemed >= 3 },
  { id: 'big_spender', name: 'Cliente VIP', desc: 'Gasta 1000 monedas en la Tienda.', rewardCoins: 400, check: s => s.coinsSpent >= 1000 },
  { id: 'kanto_champ', name: 'Campeón de Kanto', desc: 'Derrota al Campeón en el Modo Historia.', rewardCoins: 1000, check: s => s.storyCleared >= 10 },
  { id: 'winter_boxes', name: 'Espíritu Navideño', desc: 'Abre 3 Cajas Especiales de Navidad.', rewardCoins: 350, check: s => (s.boxesOpened || 0) >= 3 },
  { id: 'riddle_master', name: 'Buscador de Secretos', desc: 'Descubre 3 códigos secretos mediante acertijos o pistas.', rewardCoins: 500, check: s => (s.secretsFoundCount || 0) >= 3 },
  { id: 'roulette_fan', name: 'Giro de la Suerte', desc: 'Gira la Ruleta Diaria 3 veces.', rewardCoins: 250, check: s => (s.rouletteSpins || 0) >= 3 },
  { id: 'party_star', name: 'Estrella del Salón', desc: 'Completa 5 partidas en Modos de Fiesta / Minijuegos.', rewardCoins: 350, check: s => (s.partyGamesPlayed || 0) >= 5 },
  { id: 'streak_veteran', name: 'Constancia Clásica', desc: 'Alcanza una racha diaria de 3 días seguidos.', rewardCoins: 400, check: s => (s.bestStreak || 0) >= 3 }
];

export const PROMO_CODES = {
  'FELIZNAVIDAD': {
    category: 'christmas',
    label: 'Paquete Navideño: +1500 Monedas, 1 Caja Legendaria Festiva, Amuleto Roto, Master Ball x2 y Delibird Shiny.',
    apply: (data) => {
      data.addCoins(1500);
      data.addBox('legend', 1);
      data.unlockItem('brokencharm');
      data.addBagItem('masterball', 2);
      data.grantPokemon(data.buildMember(225, 50, {
        nickname: 'Delibird Festivo',
        shiny: true,
        item: 'brokencharm',
        moves: ['icebeam', 'iceshard', 'brokenburst', 'airslash']
      }));
    }
  },
  'REGALITO': {
    category: 'christmas',
    label: 'Lote Inicial: +500 Monedas, 1 Caja Nevado, Super Ball x5, Hiperpoción x5, Restos y Baya Zidra.',
    apply: (data) => {
      data.addCoins(500);
      data.addBox('snow', 1);
      data.addBagItem('greatball', 5);
      data.addBagItem('hyperpotion', 5);
      data.unlockItem('leftovers');
      data.unlockItem('sitrusberry');
    }
  },
  '72HW-WID': {
    category: 'normal',
    label: 'Pack Rompelímites: +1000 Monedas, Orbe Caos, Sin Tope de Stats y Caramelo Raro x3.',
    apply: (data) => {
      data.addCoins(1000);
      data.unlockItem('chaosorb');
      data.unlockMod('uncappedBoosts', true);
      data.addBagItem('rarecandy', 3);
    }
  },
  'NAVIDAD2026': {
    category: 'christmas',
    label: 'Especial Navidad 2026: +1800 Monedas, 2 Cajas Doradas de Navidad y Baya Dorada.',
    apply: (data) => {
      data.addCoins(1800);
      data.addBox('gold', 2);
      data.unlockItem('goldberry');
    }
  },
  'PAPANOEL': {
    category: 'christmas',
    label: 'Trineo de Papá Noel: +900 Monedas, Lapras Shiny Nv.50 y 1 Caja Nevado.',
    apply: (data) => {
      data.addCoins(900);
      data.addBox('snow', 1);
      data.grantPokemon(data.buildMember(131, 50, {
        nickname: 'Lapras Polar',
        shiny: true,
        item: 'leftovers',
        moves: ['icebeam', 'surf', 'thunderbolt', 'recover']
      }));
    }
  },
  'NIEVE': {
    category: 'christmas',
    label: 'Ambiente Invernal: +450 Monedas, 1 Caja Nevado, Hiperpoción x4 y nieve activada.',
    apply: (data) => {
      data.addCoins(450);
      data.addBox('snow', 1);
      data.addBagItem('hyperpotion', 4);
      data.settings.snowEnabled = true;
      data.saveSettings();
    }
  },
  'ADVIENTO': {
    category: 'christmas',
    label: 'Calendario de Adviento: +650 Monedas, 1 Caja Dorada de Navidad y Caramelo Raro x2.',
    apply: (data) => {
      data.addCoins(650);
      data.addBox('gold', 1);
      data.addBagItem('rarecandy', 2);
    }
  },
  'REGALO10': {
    category: 'youtube',
    minSubs: 10,
    label: 'Meta 10 Suscriptores: +750 Monedas, 1 Caja Nevado y Super Ball x3.',
    apply: (data) => {
      data.addCoins(750);
      data.addBox('snow', 1);
      data.addBagItem('greatball', 3);
    }
  },
  'SUB20': {
    category: 'youtube',
    minSubs: 20,
    label: 'Meta 20 Suscriptores: +900 Monedas, 1 Caja Dorada de Navidad y Cápsula Shiny x1.',
    apply: (data) => {
      data.addCoins(900);
      data.addBox('gold', 1);
      data.addBagItem('shinycapsule', 1);
    }
  },
  'SUB30': {
    category: 'youtube',
    minSubs: 30,
    label: 'Meta 30 Suscriptores: +1100 Monedas, 1 Caja Dorada de Navidad y Amuleto Roto.',
    apply: (data) => {
      data.addCoins(1100);
      data.addBox('gold', 1);
      data.unlockItem('brokencharm');
    }
  },
  'SUB40': {
    category: 'youtube',
    minSubs: 40,
    label: 'Meta 40 Suscriptores: +1300 Monedas, 1 Caja Legendaria Festiva y Master Ball x1.',
    apply: (data) => {
      data.addCoins(1300);
      data.addBox('legend', 1);
      data.addBagItem('masterball', 1);
    }
  },
  'SUB50': {
    category: 'youtube',
    minSubs: 50,
    label: 'Meta 50 Suscriptores: +2000 Monedas, 2 Cajas Legendarias Festivas y Articuno Shiny Nv.55.',
    apply: (data) => {
      data.addCoins(2000);
      data.addBox('legend', 2);
      data.grantPokemon(data.buildMember(144, 55, {
        shiny: true,
        item: 'goldberry',
        moves: ['blizzard', 'icebeam', 'airslash', 'roost']
      }));
    }
  },
  'CLASICO': {
    category: 'normal',
    label: 'Pack Clásico: +400 Monedas, Poké Ball x5, Banda Focus y Pikachu Vel. Extrema Nv.25.',
    apply: (data) => {
      data.addCoins(400);
      data.addBagItem('pokeball', 5);
      data.unlockItem('focussash');
      data.grantPokemon(data.buildMember(25, 25, {
        item: 'focussash',
        moves: ['thunderbolt', 'extremespeed', 'thunderwave', 'ironhead']
      }));
    }
  },
  'TURBO': {
    category: 'normal',
    label: 'Pack Turbo: +350 Monedas, Banda Infinita, Pañuelo Elegido y animaciones 2x.',
    apply: (data) => {
      data.addCoins(350);
      data.unlockItem('infinitescarf');
      data.unlockItem('choicescarf');
      data.settings.animSpeed = 2;
      data.saveSettings();
    }
  },
  'SHINY': {
    category: 'normal',
    label: 'Pack Brillante: +300 Monedas, Cápsula Shiny x2 e Imán Shiny activado.',
    apply: (data) => {
      data.addCoins(300);
      data.addBagItem('shinycapsule', 2);
      data.unlockMod('shinyLuck', true);
    }
  },
  'TORRE': {
    category: 'normal',
    label: 'Pack Torre: +600 Monedas, Vidasfera, Cinta Elegida, Gafas Elegidas e Hiperpoción x3.',
    apply: (data) => {
      data.addCoins(600);
      data.unlockItem('lifeorb');
      data.unlockItem('choiceband');
      data.unlockItem('choicespecs');
      data.addBagItem('hyperpotion', 3);
    }
  },
  'MONEDAS': {
    category: 'normal',
    label: 'Cofre Directo: +1200 Monedas para la Tienda.',
    apply: (data) => {
      data.addCoins(1200);
    }
  },
  'ROTO': {
    category: 'normal',
    label: 'Modo Roto Total: +500 Monedas, Garra Vampiro, Cadena Combo y Doble Golpe activos.',
    apply: (data) => {
      data.addCoins(500);
      data.unlockItem('vampireclaw');
      data.unlockMod('comboMode', true);
      data.unlockMod('doubleTap', true);
    }
  },
  'CAMPEON': {
    category: 'normal',
    label: 'Pack Campeón: +800 Monedas, Master Ball x1 y Dragonite Nv.50 con Golpe Absoluto.',
    apply: (data) => {
      data.addCoins(800);
      data.addBagItem('masterball', 1);
      data.grantPokemon(data.buildMember(149, 50, {
        item: 'lifeorb',
        moves: ['dragonclaw', 'absolutestrike', 'extremespeed', 'dragondance']
      }));
    }
  },
  'PMD': {
    category: 'normal',
    label: 'Pack Explorador PMD: +500 Monedas, Hiperpoción x3 y Gengar Shiny Nv.45.',
    apply: (data) => {
      data.addCoins(500);
      data.addBagItem('hyperpotion', 3);
      data.grantPokemon(data.buildMember(94, 45, {
        shiny: true,
        item: 'choicespecs',
        moves: ['shadowball', 'sludgebomb', 'turboshock', 'nastyplot']
      }));
    }
  },
  'BULBASAUR': {
    secret: true,
    category: 'secret',
    label: 'Secreto #1 (El Primero del Laboratorio): +400 Monedas, Bulbasaur Shiny Nv.15 y 1 Caja Nevado.',
    apply: (data) => {
      data.addCoins(400);
      data.addBox('snow', 1);
      data.grantPokemon(data.buildMember(1, 15, {
        shiny: true,
        item: 'leftovers',
        moves: ['gigadrain', 'sludgebomb', 'sleeppowder', 'bodyslam']
      }));
    }
  },
  'RUTA404': {
    secret: true,
    category: 'secret',
    label: 'Secreto #2 (La Ruta Inexistente 404): +666 Monedas, Porygon Glitch Shiny Nv.50 y 1 Caja Dorada.',
    apply: (data) => {
      data.addCoins(666);
      data.addBox('gold', 1);
      data.grantPokemon(data.buildMember(137, 50, {
        nickname: 'MissingNo.exe',
        shiny: true,
        item: 'chaosorb',
        moves: ['brokenburst', 'turboshock', 'icebeam', 'recover']
      }));
    }
  },
  'DELIBIRD': {
    secret: true,
    category: 'secret',
    label: 'Secreto #3 (El Mensajero): +550 Monedas, 1 Caja Nevado y Baya Dorada.',
    apply: (data) => {
      data.addCoins(550);
      data.addBox('snow', 1);
      data.unlockItem('goldberry');
    }
  },
  'GRANIZO': {
    secret: true,
    category: 'secret',
    label: 'Secreto #4 (Tormenta de la Cumbre): +600 Monedas, Snorlax Polar Nv.45 y Cápsula Shiny x1.',
    apply: (data) => {
      data.addCoins(600);
      data.addBagItem('shinycapsule', 1);
      data.grantPokemon(data.buildMember(143, 45, {
        item: 'leftovers',
        moves: ['bodyslam', 'blizzard', 'earthquake', 'recover']
      }));
    }
  },
  'POKESURVIVOR': {
    secret: true,
    category: 'secret',
    label: 'Secreto #5 (La Chispa Original): +1000 Monedas, 1 Caja Legendaria Festiva y Cadena Combo activa.',
    apply: (data) => {
      data.addCoins(1000);
      data.addBox('legend', 1);
      data.unlockMod('comboMode', true);
    }
  },
  'RULETA': {
    category: 'arcade',
    label: 'Pack Ruleta: +3 Tickets de Ruleta y +350 Monedas.',
    apply: (data) => {
      data.addTickets(3);
      data.addCoins(350);
    }
  },
  'FIESTA': {
    category: 'arcade',
    label: 'Pack Fiesta Arcade: Bonus permanente +50% Monedas en Minijuegos, +2 Tickets de Ruleta y +3 Fichas de Actividad.',
    apply: (data) => {
      data.unlockPartyBonus();
      data.addTickets(2);
      data.addActivityTokens(3);
    }
  },
  'ACTIVO': {
    category: 'arcade',
    label: 'Pack Actividad: +5 Fichas de Actividad, +400 Monedas y 1 Caja Nevado.',
    apply: (data) => {
      data.addActivityTokens(5);
      data.addCoins(400);
      data.addBox('snow', 1);
    }
  },
  'RACHA7': {
    category: 'arcade',
    label: 'Pack Racha Semanal: +6 Fichas de Actividad, +700 Monedas, +2 Tickets de Ruleta y 1 Caja Dorada.',
    apply: (data) => {
      data.addActivityTokens(6);
      data.addCoins(700);
      data.addTickets(2);
      data.addBox('gold', 1);
    }
  },
  'JPTER': {
    category: 'arcade',
    label: 'Homenaje a PokéSurvivor / JPTER78: +3 Tickets de Ruleta, +4 Fichas de Actividad, Garra Vampiro y +500 Monedas.',
    apply: (data) => {
      data.addTickets(3);
      data.addActivityTokens(4);
      data.unlockItem('vampireclaw');
      data.addCoins(500);
    }
  },

  // --- Códigos oficiales de Ruleta / Recompensas ---
  // Master Ball
  'PKCL-MSTR-7R4K9W': {
    category: 'roulette',
    label: 'Ruleta (Master Ball #1): +1 Master Ball legendaria en mochila.',
    apply: (data) => { data.addBagItem('masterball', 1); }
  },
  'PKCL-MSTR-2V8N5Q': {
    category: 'roulette',
    label: 'Ruleta (Master Ball #2): +1 Master Ball legendaria en mochila.',
    apply: (data) => { data.addBagItem('masterball', 1); }
  },
  'PKCL-MSTR-9T3L6M': {
    category: 'roulette',
    label: 'Ruleta (Master Ball #3): +1 Master Ball legendaria en mochila.',
    apply: (data) => { data.addBagItem('masterball', 1); }
  },

  // 1000 Monedas
  'PKCL-COIN-4H8P2X': {
    category: 'roulette',
    label: 'Ruleta (1000 Monedas #1): +1.000 Monedas para la Tienda.',
    apply: (data) => { data.addCoins(1000); }
  },
  'PKCL-COIN-6Z1R9B': {
    category: 'roulette',
    label: 'Ruleta (1000 Monedas #2): +1.000 Monedas para la Tienda.',
    apply: (data) => { data.addCoins(1000); }
  },
  'PKCL-COIN-3K7Y5D': {
    category: 'roulette',
    label: 'Ruleta (1000 Monedas #3): +1.000 Monedas para la Tienda.',
    apply: (data) => { data.addCoins(1000); }
  },

  // Caramelo Raro
  'PKCL-CRML-8N2V6T': {
    category: 'roulette',
    label: 'Ruleta (Caramelo Raro #1): +1 Caramelo Raro para Caja PC.',
    apply: (data) => { data.addBagItem('rarecandy', 1); }
  },
  'PKCL-CRML-5M9Q3L': {
    category: 'roulette',
    label: 'Ruleta (Caramelo Raro #2): +1 Caramelo Raro para Caja PC.',
    apply: (data) => { data.addBagItem('rarecandy', 1); }
  },
  'PKCL-CRML-1W7X4P': {
    category: 'roulette',
    label: 'Ruleta (Caramelo Raro #3): +1 Caramelo Raro para Caja PC.',
    apply: (data) => { data.addBagItem('rarecandy', 1); }
  },

  // Piedra Evolutiva
  'PKCL-STNE-6R3K8V': {
    category: 'roulette',
    label: 'Ruleta (Piedra Evolutiva #1): Kit Evolutivo (+1 Caramelo Raro y +300 Monedas).',
    apply: (data) => { data.addBagItem('rarecandy', 1); data.addCoins(300); }
  },
  'PKCL-STNE-9B2N7M': {
    category: 'roulette',
    label: 'Ruleta (Piedra Evolutiva #2): Kit Evolutivo (+1 Caramelo Raro y +300 Monedas).',
    apply: (data) => { data.addBagItem('rarecandy', 1); data.addCoins(300); }
  },
  'PKCL-STNE-4L6P1Q': {
    category: 'roulette',
    label: 'Ruleta (Piedra Evolutiva #3): Kit Evolutivo (+1 Caramelo Raro y +300 Monedas).',
    apply: (data) => { data.addBagItem('rarecandy', 1); data.addCoins(300); }
  },

  // Huevo Misterioso
  'PKCL-EGGS-5T8W2R': {
    category: 'roulette',
    label: 'Ruleta (Huevo Misterioso #1): Eclosión sorpresa en Caja PC + 1 Caja Dorada.',
    apply: (data) => {
      const pool = [133, 147, 175, 246, 371, 447];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      data.grantPokemon(data.buildMember(pick, 30, { shiny: Math.random() < 0.25, item: 'sitrusberry' }));
      data.addBox('gold', 1);
    }
  },
  'PKCL-EGGS-7Y4K9N': {
    category: 'roulette',
    label: 'Ruleta (Huevo Misterioso #2): Eclosión sorpresa en Caja PC + 1 Caja Dorada.',
    apply: (data) => {
      const pool = [133, 147, 175, 246, 371, 447];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      data.grantPokemon(data.buildMember(pick, 30, { shiny: Math.random() < 0.25, item: 'sitrusberry' }));
      data.addBox('gold', 1);
    }
  },
  'PKCL-EGGS-2Q6M3X': {
    category: 'roulette',
    label: 'Ruleta (Huevo Misterioso #3): Eclosión sorpresa en Caja PC + 1 Caja Dorada.',
    apply: (data) => {
      const pool = [133, 147, 175, 246, 371, 447];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      data.grantPokemon(data.buildMember(pick, 30, { shiny: Math.random() < 0.25, item: 'sitrusberry' }));
      data.addBox('gold', 1);
    }
  },

  // Poción Máxima
  'PKCL-POTN-3V9L6B': {
    category: 'roulette',
    label: 'Ruleta (Poción Máxima #1): +2 Hiperpociones y +1 Cura Total.',
    apply: (data) => { data.addBagItem('hyperpotion', 2); data.addBagItem('fullheal', 1); }
  },
  'PKCL-POTN-8P1T4K': {
    category: 'roulette',
    label: 'Ruleta (Poción Máxima #2): +2 Hiperpociones y +1 Cura Total.',
    apply: (data) => { data.addBagItem('hyperpotion', 2); data.addBagItem('fullheal', 1); }
  },
  'PKCL-POTN-6N5R2W': {
    category: 'roulette',
    label: 'Ruleta (Poción Máxima #3): +2 Hiperpociones y +1 Cura Total.',
    apply: (data) => { data.addBagItem('hyperpotion', 2); data.addBagItem('fullheal', 1); }
  },

  // Ticket Shiny
  'PKCL-SHNY-9K4M7Q': {
    category: 'roulette',
    label: 'Ruleta (Ticket Shiny #1): +1 Cápsula Shiny para Caja PC.',
    apply: (data) => { data.addBagItem('shinycapsule', 1); data.unlockMod('shinyLuck', true); }
  },
  'PKCL-SHNY-2X8V5L': {
    category: 'roulette',
    label: 'Ruleta (Ticket Shiny #2): +1 Cápsula Shiny para Caja PC.',
    apply: (data) => { data.addBagItem('shinycapsule', 1); data.unlockMod('shinyLuck', true); }
  },
  'PKCL-SHNY-7B3P1R': {
    category: 'roulette',
    label: 'Ruleta (Ticket Shiny #3): +1 Cápsula Shiny para Caja PC.',
    apply: (data) => { data.addBagItem('shinycapsule', 1); data.unlockMod('shinyLuck', true); }
  },

  // 500 Gemas
  'PKCL-GEMS-1R6N8T': {
    category: 'roulette',
    label: 'Ruleta (500 Gemas #1): +500 Monedas, +5 Fichas de Actividad y +2 Tickets de Ruleta.',
    apply: (data) => { data.addCoins(500); data.addActivityTokens(5); data.addTickets(2); }
  },
  'PKCL-GEMS-4W9K2V': {
    category: 'roulette',
    label: 'Ruleta (500 Gemas #2): +500 Monedas, +5 Fichas de Actividad y +2 Tickets de Ruleta.',
    apply: (data) => { data.addCoins(500); data.addActivityTokens(5); data.addTickets(2); }
  },
  'PKCL-GEMS-5M7Q3B': {
    category: 'roulette',
    label: 'Ruleta (500 Gemas #3): +500 Monedas, +5 Fichas de Actividad y +2 Tickets de Ruleta.',
    apply: (data) => { data.addCoins(500); data.addActivityTokens(5); data.addTickets(2); }
  }
};


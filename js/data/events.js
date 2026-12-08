export const BOX_TYPES = {
  snow: {
    id: 'snow',
    name: 'Caja Nevado',
    price: 260,
    tierLabel: 'Invernal',
    desc: 'Monedas (150-350), objetos de combate o Pokémon invernal (25% Shiny).'
  },
  gold: {
    id: 'gold',
    name: 'Caja Dorada de Navidad',
    price: 520,
    tierLabel: 'Dorada',
    desc: 'Monedas (400-800), objeto roto desbloqueable o Pokémon fuerte (45% Shiny).'
  },
  legend: {
    id: 'legend',
    name: 'Caja Legendaria Festiva',
    price: 950,
    tierLabel: 'Legendaria',
    desc: 'Monedas (700-1500), mejora especial o Pokémon legendario/élite (65% Shiny).'
  }
};

export const ADVENT_DAYS = [
  { day: 1,  title: '150 Monedas', desc: 'Inicio del Adviento: +150 monedas.', grant: d => d.addCoins(150) },
  { day: 2,  title: 'Poké Ball x4', desc: '+4 Poké Balls para Modo Historia.', grant: d => d.addBagItem('pokeball', 4) },
  { day: 3,  title: 'Caja Nevado', desc: '+1 Caja Nevado especial.', grant: d => d.addBox('snow', 1) },
  { day: 4,  title: 'Poción x4', desc: '+4 Pociones de mochila.', grant: d => d.addBagItem('potion', 4) },
  { day: 5,  title: '220 Monedas', desc: 'Bolsa invernal: +220 monedas.', grant: d => d.addCoins(220) },
  { day: 6,  title: 'Caja Nevado + 150 M', desc: '+1 Caja Nevado y +150 monedas.', grant: d => { d.addBox('snow', 1); d.addCoins(150); } },
  { day: 7,  title: 'Super Ball x3', desc: '+3 Super Balls de captura.', grant: d => d.addBagItem('greatball', 3) },
  { day: 8,  title: 'Caramelo Raro x2', desc: '+2 Caramelos Raros para subir niveles.', grant: d => d.addBagItem('rarecandy', 2) },
  { day: 9,  title: 'Restos', desc: 'Desbloquea el objeto equipable Restos (+150 M si ya lo tienes).', grant: d => d.meta.unlockedItems.includes('leftovers') ? d.addCoins(150) : d.unlockItem('leftovers') },
  { day: 10, title: 'Caja Dorada', desc: '+1 Caja Dorada de Navidad.', grant: d => d.addBox('gold', 1) },
  { day: 11, title: 'Hiperpoción x3', desc: '+3 Hiperpociones de curación total.', grant: d => d.addBagItem('hyperpotion', 3) },
  { day: 12, title: 'Sneasel Nv.25', desc: 'Sneasel Nv.25 se une a tu equipo o PC.', grant: d => d.grantPokemon(d.buildMember(215, 25, { item: 'focussash' })) },
  { day: 13, title: '350 Monedas', desc: 'Mitad de Adviento: +350 monedas.', grant: d => d.addCoins(350) },
  { day: 14, title: 'Cura Total x5', desc: '+5 Curas Totales contra estados.', grant: d => d.addBagItem('fullheal', 5) },
  { day: 15, title: 'Caja Dorada', desc: '+1 Caja Dorada de Navidad.', grant: d => d.addBox('gold', 1) },
  { day: 16, title: 'Cápsula Shiny', desc: '+1 Cápsula Shiny en tu mochila.', grant: d => d.addBagItem('shinycapsule', 1) },
  { day: 17, title: '450 Monedas', desc: 'Reserva festiva: +450 monedas.', grant: d => d.addCoins(450) },
  { day: 18, title: 'Mamoswine Nv.38', desc: 'Mamoswine Nv.38 listo para Cumbre Nevada.', grant: d => d.grantPokemon(d.buildMember(473, 38, { item: 'leftovers' })) },
  { day: 19, title: 'Caja Nevado x2', desc: '+2 Cajas Nevado de regalo.', grant: d => d.addBox('snow', 2) },
  { day: 20, title: 'Master Ball x1', desc: '+1 Master Ball de captura segura.', grant: d => d.addBagItem('masterball', 1) },
  { day: 21, title: 'Caja Dorada + 300 M', desc: '+1 Caja Dorada y +300 monedas.', grant: d => { d.addBox('gold', 1); d.addCoins(300); } },
  { day: 22, title: 'Weavile Shiny Nv.45', desc: 'Weavile Shiny Nv.45 con Canto Helado.', grant: d => d.grantPokemon(d.buildMember(461, 45, { shiny: true, item: 'lifeorb' })) },
  { day: 23, title: '700 Monedas', desc: 'Víspera festiva: +700 monedas.', grant: d => d.addCoins(700) },
  { day: 24, title: 'Caja Legendaria Festiva', desc: 'Nochebuena: +1 Caja Legendaria Festiva.', grant: d => d.addBox('legend', 1) },
  { day: 25, title: 'Gran Regalo de Navidad', desc: 'Articuno Shiny Nv.55, +1200 Monedas y Caja Legendaria Festiva.', grant: d => { d.addCoins(1200); d.addBox('legend', 1); d.grantPokemon(d.buildMember(144, 55, { shiny: true, item: 'goldberry' })); } }
];

export const RIDDLES_DB = [
  {
    id: 'riddle_starter',
    code: 'BULBASAUR',
    title: 'El Primero del Laboratorio',
    riddle: 'Soy el número 001 en la Pokédex de Kanto, llevo un bulbo en el lomo y siempre aparezco primero en la mesa del Profesor Oak. Escribe mi nombre en Ajustes -> Códigos.',
    hintLocation: 'Pista clásica en el Laboratorio de Oak'
  },
  {
    id: 'riddle_404',
    code: 'RUTA404',
    title: 'La Ruta Inexistente',
    riddle: 'Cuando un entrenador sale del mapa hacia una URL que no existe, cae en la página 404. Allí, un fallo clásico de Kanto revela un código de 7 caracteres.',
    hintLocation: 'Visita /404.html o escribe #ruta-perdida en la URL'
  },
  {
    id: 'riddle_delibird',
    code: 'DELIBIRD',
    title: 'El Mensajero de Diciembre',
    riddle: 'Vuelo repartiendo regalos en invierno, soy tipo Hielo/Volador y mi número Nacional es el 225. ¿Cómo me llamo?',
    hintLocation: 'Pista escondida en la descripción de Navidad'
  },
  {
    id: 'riddle_hail',
    code: 'GRANIZO',
    title: 'Tormenta de la Cumbre',
    riddle: 'En combate hay un clima invernal que daña cada turno a todos los Pokémon que no son de tipo Hielo. Escribe el nombre de ese clima en español.',
    hintLocation: 'Pista en el escenario Cumbre Nevada'
  },
  {
    id: 'riddle_origin',
    code: 'POKESURVIVOR',
    title: 'La Chispa Original',
    riddle: 'Antes de PokéClasics, JPTER78 creó un juego roguelike web que inspiró este proyecto. Escribe su nombre todo junto y sin tilde.',
    hintLocation: 'Pista en Créditos y pie del Menú Principal'
  }
];

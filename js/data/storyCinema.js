export const STORY_CHAPTERS = [
  {
    id: 1,
    code: 'CAPÍTULO 1',
    title: 'El Despertar en Kanto',
    setting: 'Pueblo Paleta · Bosque Verde · Ciudad Plateada',
    objective: 'Supera la Ruta 1, el Bosque Verde y vence al Líder Brock.',
    stageIds: [0, 1, 2],
    introScene: 'stage_0_intro',
    clearScene: 'chapter_1_clear',
    reward: { coins: 180, tokens: 2, tickets: 1, label: '+180 M · +2 Fichas · +1 Ticket' }
  },
  {
    id: 2,
    code: 'CAPÍTULO 2',
    title: 'Cristales y Marea Celeste',
    setting: 'Monte Moon · Gimnasio Celeste',
    objective: 'Cruza la cueva cristalina y derrota a la Líder Misty.',
    stageIds: [3, 4],
    introScene: 'stage_3_intro',
    clearScene: 'chapter_2_clear',
    reward: { coins: 260, tokens: 2, tickets: 1, label: '+260 M · +2 Fichas · +1 Ticket' }
  },
  {
    id: 3,
    code: 'CAPÍTULO 3',
    title: 'Tormenta Invernal y Alto Voltaje',
    setting: 'Cumbre Nevada · Central Eléctrica',
    objective: 'Supera la ventisca navideña y estabiliza la Central Eléctrica.',
    stageIds: [5, 6],
    introScene: 'stage_5_intro',
    clearScene: 'chapter_3_clear',
    reward: { coins: 350, tokens: 3, tickets: 1, boxId: 'snow', label: '+350 M · +3 Fichas · +1 Ticket · Caja Nevado' }
  },
  {
    id: 4,
    code: 'CAPÍTULO 4',
    title: 'La Sombra del Team Rocket',
    setting: 'Torre Lavanda · Silph S.A.',
    objective: 'Disipa la niebla espectral y frena los planes de Giovanni.',
    stageIds: [7, 8],
    introScene: 'stage_7_intro',
    clearScene: 'chapter_4_clear',
    reward: { coins: 450, tokens: 3, tickets: 2, boxId: 'gold', label: '+450 M · +3 Fichas · +2 Tickets · Caja Dorada' }
  },
  {
    id: 5,
    code: 'CAPÍTULO 5',
    title: 'La Gloria de la Meseta Añil',
    setting: 'Meseta Añil · Liga Pokémon',
    objective: 'Conquista el duelo definitivo y corónate Campeón de Kanto.',
    stageIds: [9],
    introScene: 'stage_9_intro',
    clearScene: 'chapter_5_clear',
    reward: { coins: 900, tokens: 5, tickets: 3, boxId: 'legend', label: '+900 M · +5 Fichas · +3 Tickets · Caja Legendaria' }
  }
];

export const CINEMA_SCENES = {
  intro_oak: {
    id: 'intro_oak',
    chapterLabel: 'PRÓLOGO',
    episodeTitle: 'El Laboratorio Bajo la Nieve',
    location: 'Laboratorio del Profesor Oak · Pueblo Paleta',
    backdrop: 'lab',
    particles: 'snow',
    mood: 'oak',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'none' },
        rightActor: { type: 'pokemon', id: 25, anim: 'float' },
        transition: 'fade',
        camera: 'wide',
        sfx: 'theme',
        text: 'Diciembre cubre Pueblo Paleta con una fina nevada, pero dentro del laboratorio brilla el entusiasmo de una nueva historia.'
      },
      {
        speaker: 'Profesor Oak',
        leftActor: { type: 'oak', anim: 'slide-in' },
        rightActor: { type: 'pokemon', id: 25, anim: 'float' },
        transition: 'wipe',
        camera: 'zoom-left',
        sfx: 'stat',
        text: '¡Bienvenido, {PLAYER}! Soy el Profesor Oak. Este invierno los 18 tipos vuelven a resonar con más fuerza que nunca.'
      },
      {
        speaker: 'Profesor Oak',
        leftActor: { type: 'oak', anim: 'float' },
        rightActor: { type: 'pokemon', id: 1, anim: 'slide-in' },
        transition: 'fade',
        camera: 'zoom-center',
        sfx: 'shiny',
        text: 'Sobre la mesa te esperan tres compañeros listos para recorrer Kanto contigo. Acércate y elige a tu primer aliado.'
      }
    ]
  },

  starter_picked: {
    id: 'starter_picked',
    chapterLabel: 'PRÓLOGO',
    episodeTitle: 'Un Vínculo para Toda la Aventura',
    location: 'Pueblo Paleta · Salida Norte',
    backdrop: 'route',
    particles: 'snow',
    mood: 'victory',
    beats: [
      {
        speaker: 'Profesor Oak',
        leftActor: { type: 'oak', anim: 'float' },
        rightActor: { type: 'starter', anim: 'slide-in' },
        transition: 'flash',
        camera: 'zoom-right',
        sfx: 'impact',
        text: '¡Excelente elección! {STARTER} siente tu determinación al instante y se coloca a tu lado.'
      },
      {
        speaker: '{STARTER}',
        leftActor: { type: 'starter', anim: 'lunge' },
        rightActor: { type: 'oak', anim: 'float' },
        transition: 'fade',
        camera: 'zoom-left',
        sfx: 'shiny',
        text: '¡{STARTER} suelta una mirada decidida hacia la Ruta 1! El invierno acaba de encender vuestra leyenda.'
      }
    ]
  },

  stage_0_intro: {
    id: 'stage_0_intro',
    chapterLabel: 'CAPÍTULO 1 · RUTA 1',
    episodeTitle: 'Primer Latido en la Hierba Alta',
    location: 'Ruta 1 · Amanecer Invernal',
    backdrop: 'route',
    particles: 'snow',
    mood: 'adventure',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'none' },
        transition: 'fade',
        camera: 'wide',
        sfx: 'theme',
        text: 'La brisa fría agita la hierba alta de la Ruta 1. Entre los arbustos resuenan pasos rápidos y chispas sueltas.'
      },
      {
        speaker: 'Pikachu Salvaje',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'pokemon', id: 25, anim: 'slide-in' },
        transition: 'flash',
        camera: 'shake',
        sfx: 'impact',
        text: '¡Un Pokémon salvaje salta al camino! Prepara tus ataques o usa una Poké Ball cuando baje sus PS.'
      }
    ]
  },

  stage_1_intro: {
    id: 'stage_1_intro',
    chapterLabel: 'CAPÍTULO 1 · BOSQUE VERDE',
    episodeTitle: 'Voces Entre la Espesura',
    location: 'Bosque Verde · Claro Antiguo',
    backdrop: 'forest',
    particles: 'leaves',
    mood: 'adventure',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'pokemon', id: 214, anim: 'float' },
        transition: 'wipe',
        camera: 'wide',
        sfx: 'theme',
        text: 'Hojas doradas caen entre los árboles centenarios del Bosque Verde. Un Pokémon fuerte vigila el sendero.'
      }
    ]
  },

  stage_2_intro: {
    id: 'stage_2_intro',
    chapterLabel: 'CAPÍTULO 1 · GIMNASIO PLATEADO',
    episodeTitle: 'La Muralla de Granito',
    location: 'Gimnasio de Ciudad Plateada',
    backdrop: 'gym_rock',
    particles: 'dust',
    mood: 'rival',
    beats: [
      {
        speaker: 'Líder Brock',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'brock', anim: 'slide-in' },
        transition: 'wipe',
        camera: 'zoom-right',
        sfx: 'theme',
        text: '¡Soy Brock, Líder del Gimnasio Plateada! Mi defensa de tipo Roca ha frenado a docenas de aspirantes.'
      },
      {
        speaker: 'Líder Brock',
        leftActor: { type: 'starter', anim: 'lunge' },
        rightActor: { type: 'pokemon', id: 95, anim: 'shake' },
        transition: 'flash',
        camera: 'shake',
        sfx: 'impact',
        text: '¡El suelo retumba bajo las rocas! Demuestra que conoces la tabla de tipos si quieres tu primera medalla.'
      }
    ]
  },

  chapter_1_clear: {
    id: 'chapter_1_clear',
    chapterLabel: 'FIN DEL CAPÍTULO 1',
    episodeTitle: 'Primera Medalla al Alba',
    location: 'Salida de Ciudad Plateada',
    backdrop: 'route',
    particles: 'gold',
    mood: 'victory',
    beats: [
      {
        speaker: 'Líder Brock',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'brock', anim: 'float' },
        transition: 'fade',
        camera: 'zoom-center',
        sfx: 'victory',
        text: 'Impresionante lectura de tipos, {PLAYER}. Con la Medalla Roca en tu bolsillo, las puertas hacia el Monte Moon se abren.'
      }
    ]
  },

  stage_3_intro: {
    id: 'stage_3_intro',
    chapterLabel: 'CAPÍTULO 2 · MONTE MOON',
    episodeTitle: 'Reflejos de Piedra Lunar',
    location: 'Monte Moon · Galería Cristalina',
    backdrop: 'cave',
    particles: 'sparks',
    mood: 'adventure',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'pokemon', id: 282, anim: 'float' },
        transition: 'fade',
        camera: 'zoom-right',
        sfx: 'shiny',
        text: 'Bajo la bóveda del Monte Moon brillan cristales psíquicos. Una silueta elegante aparece entre los destellos.'
      }
    ]
  },

  stage_4_intro: {
    id: 'stage_4_intro',
    chapterLabel: 'CAPÍTULO 2 · GIMNASIO CELESTE',
    episodeTitle: 'Danza Sobre el Agua',
    location: 'Gimnasio de Ciudad Celeste',
    backdrop: 'gym_water',
    particles: 'sparks',
    mood: 'rival',
    beats: [
      {
        speaker: 'Líder Misty',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'misty', anim: 'slide-in' },
        transition: 'wipe',
        camera: 'zoom-right',
        sfx: 'theme',
        text: '¡Bienvenido a Ciudad Celeste, {PLAYER}! ¿Crees que puedes seguir el ritmo de una ofensiva total de Agua?'
      },
      {
        speaker: 'Líder Misty',
        leftActor: { type: 'starter', anim: 'lunge' },
        rightActor: { type: 'pokemon', id: 121, anim: 'slide-in' },
        transition: 'flash',
        camera: 'shake',
        sfx: 'impact',
        text: '¡Lapras y Starmie entran al agua! El combate arranca a toda velocidad.'
      }
    ]
  },

  chapter_2_clear: {
    id: 'chapter_2_clear',
    chapterLabel: 'FIN DEL CAPÍTULO 2',
    episodeTitle: 'Brillo de la Medalla Cascada',
    location: 'Cabo de Ciudad Celeste',
    backdrop: 'gym_water',
    particles: 'gold',
    mood: 'victory',
    beats: [
      {
        speaker: 'Líder Misty',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'misty', anim: 'float' },
        transition: 'fade',
        camera: 'zoom-center',
        sfx: 'victory',
        text: '¡Qué gran estrategia! Pero escucha el viento del norte... una tormenta invernal acaba de desatarse en la Cumbre Nevada.'
      }
    ]
  },

  stage_5_intro: {
    id: 'stage_5_intro',
    chapterLabel: 'CAPÍTULO 3 · CUMBRE NEVADA',
    episodeTitle: 'El Mensaje de la Ventisca',
    location: 'Cumbre Nevada · Especial Navidad',
    backdrop: 'snow',
    particles: 'snow',
    mood: 'winter',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'pokemon', id: 225, shiny: true, anim: 'float' },
        transition: 'fade',
        camera: 'wide',
        sfx: 'winter',
        text: 'La ventisca navideña envuelve los pinos iluminados de la Cumbre. Un Delibird dorado desciende portando regalos y desafío.'
      },
      {
        speaker: 'Delibird Festivo',
        leftActor: { type: 'starter', anim: 'lunge' },
        rightActor: { type: 'pokemon', id: 473, anim: 'slide-in' },
        transition: 'flash',
        camera: 'shake',
        sfx: 'impact',
        text: 'El granizo azota el paso de montaña mientras los Pokémon de Hielo protegen el tesoro de diciembre.'
      }
    ]
  },

  stage_6_intro: {
    id: 'stage_6_intro',
    chapterLabel: 'CAPÍTULO 3 · CENTRAL ELÉCTRICA',
    episodeTitle: 'Sobrecarga en los Generadores',
    location: 'Central Eléctrica Abandonada',
    backdrop: 'power',
    particles: 'sparks',
    mood: 'rival',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'pokemon', id: 376, anim: 'slide-in' },
        transition: 'wipe',
        camera: 'shake',
        sfx: 'impact',
        text: 'Chispas azules recorren las turbinas. Jolteon y Metagross custodian el núcleo electromagnético.'
      }
    ]
  },

  chapter_3_clear: {
    id: 'chapter_3_clear',
    chapterLabel: 'FIN DEL CAPÍTULO 3',
    episodeTitle: 'Luces Encendidas en Kanto',
    location: 'Valle Eléctrico al Anochecer',
    backdrop: 'snow',
    particles: 'gold',
    mood: 'victory',
    beats: [
      {
        speaker: 'Profesor Oak',
        leftActor: { type: 'oak', anim: 'slide-in' },
        rightActor: { type: 'starter', anim: 'float' },
        transition: 'fade',
        camera: 'zoom-left',
        sfx: 'victory',
        text: '¡Has devuelto la calma a la montaña y a la central, {PLAYER}! Pero llegan rumores inquietantes desde Pueblo Lavanda...'
      }
    ]
  },

  stage_7_intro: {
    id: 'stage_7_intro',
    chapterLabel: 'CAPÍTULO 4 · TORRE LAVANDA',
    episodeTitle: 'Susurros en la Niebla Violeta',
    location: 'Torre Lavanda · Último Piso',
    backdrop: 'lavender',
    particles: 'embers',
    mood: 'twist',
    beats: [
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'pokemon', id: 94, shiny: true, anim: 'enter-fade' },
        transition: 'fade',
        camera: 'zoom-right',
        sfx: 'theme',
        text: 'Una sombra violeta envuelve las lápidas de la torre. Dos ojos carmesí se encienden justo frente a {STARTER}...'
      }
    ]
  },

  stage_8_intro: {
    id: 'stage_8_intro',
    chapterLabel: 'CAPÍTULO 4 · SILPH S.A.',
    episodeTitle: 'Confrontación en la Sala Ejecutiva',
    location: 'Torre Silph S.A. · Piso 11',
    backdrop: 'silph',
    particles: 'embers',
    mood: 'boss',
    beats: [
      {
        speaker: 'Jefe Giovanni',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'giovanni', anim: 'slide-in' },
        transition: 'wipe',
        camera: 'zoom-right',
        sfx: 'theme',
        text: 'Así que has llegado hasta mi despacho, {PLAYER}. El Team Rocket no cederá Silph S.A. ante un crío con sueños navideños.'
      },
      {
        speaker: 'Jefe Giovanni',
        leftActor: { type: 'starter', anim: 'lunge' },
        rightActor: { type: 'pokemon', id: 445, anim: 'shake' },
        transition: 'flash',
        camera: 'shake',
        sfx: 'impact',
        text: '¡Despliega toda tu fuerza! Si caes aquí, Kanto entero cambiará de manos esta noche.'
      }
    ]
  },

  chapter_4_clear: {
    id: 'chapter_4_clear',
    chapterLabel: 'FIN DEL CAPÍTULO 4',
    episodeTitle: 'El Ocaso del Team Rocket',
    location: 'Azotea de Silph S.A.',
    backdrop: 'silph',
    particles: 'gold',
    mood: 'victory',
    beats: [
      {
        speaker: 'Jefe Giovanni',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'giovanni', anim: 'float' },
        transition: 'fade',
        camera: 'wide',
        sfx: 'victory',
        text: 'Has ganado este asalto... Retirarémonos por ahora. Solo queda un obstáculo entre tú y la cima de la Meseta Añil.'
      }
    ]
  },

  stage_9_intro: {
    id: 'stage_9_intro',
    chapterLabel: 'CAPÍTULO 5 · GRAN FINAL',
    episodeTitle: 'Bajo los Focos del Campeón',
    location: 'Meseta Añil · Cámara del Trono',
    backdrop: 'indigo',
    particles: 'gold',
    mood: 'boss',
    beats: [
      {
        speaker: 'Campeón de Kanto',
        leftActor: { type: 'starter', anim: 'slide-in' },
        rightActor: { type: 'champion', anim: 'slide-in' },
        transition: 'fade',
        camera: 'wide',
        sfx: 'theme',
        text: 'Has recorrido todo Kanto bajo el frío de diciembre, superado gimnasios, tormentas y al Team Rocket.'
      },
      {
        speaker: 'Campeón de Kanto',
        leftActor: { type: 'starter', anim: 'float' },
        rightActor: { type: 'pokemon', id: 150, anim: 'slide-in' },
        transition: 'flash',
        camera: 'zoom-right',
        sfx: 'impact',
        text: '¡Dragonite, Charizard, Mewtwo y Garchomp esperan en la arena! Que empiece el combate definitivo.'
      }
    ]
  },

  chapter_5_clear: {
    id: 'chapter_5_clear',
    chapterLabel: 'EPÍLOGO · CAMPEÓN',
    episodeTitle: 'Una Leyenda de Invierno en Kanto',
    location: 'Salón de la Fama · Meseta Añil',
    backdrop: 'indigo',
    particles: 'gold',
    mood: 'victory',
    beats: [
      {
        speaker: 'Profesor Oak',
        leftActor: { type: 'oak', anim: 'slide-in' },
        rightActor: { type: 'starter', anim: 'float' },
        transition: 'fade',
        camera: 'zoom-center',
        sfx: 'victory',
        text: '¡Enhorabuena, {PLAYER}! Tu nombre y el de {STARTER} quedan grabados para siempre en el Salón de la Fama de PokéClasics.'
      },
      {
        speaker: 'Narrador',
        leftActor: { type: 'starter', anim: 'lunge' },
        rightActor: { type: 'pokemon', id: 225, shiny: true, anim: 'float' },
        transition: 'flash',
        camera: 'wide',
        sfx: 'shiny',
        text: 'Todas las rutas quedan abiertas para capturar Shinies, escalar la Torre Batalla o disfrutar de los eventos de Navidad.'
      }
    ]
  }
};

export function getStageChapter(stageId) {
  return STORY_CHAPTERS.find(ch => ch.stageIds.includes(stageId)) || STORY_CHAPTERS[0];
}

export function getStageIntroSceneId(stageId) {
  const id = `stage_${stageId}_intro`;
  return CINEMA_SCENES[id] ? id : null;
}

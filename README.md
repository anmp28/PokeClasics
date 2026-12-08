# PokéClasics

Juego de batallas Pokémon por turnos con estética clásica de consola portátil (GB / GBC / GBA), desarrollado con HTML5, CSS3 y JavaScript modular (ES Modules) sin frameworks pesados.

## Características

- **Inicio y Modo Historia cinematográfico:** Introducción clásica con el Profesor Oak, escenas con barras panorámicas (*letterbox*), fondos por escenario, registro de diálogos, rutas y gimnasios de Kanto (incluyendo el evento *Cumbre Nevada*) con PS/estado persistentes entre combates y captura con Poké Balls.
- **Combate táctico completo:** Tabla de 18 tipos, categorías físico/especial/estado, golpes críticos, cambios de estadísticas, climas con partículas, prioridades y 3 dificultades de IA.
- **Mecánicas rotas desbloqueables:** Boosts de estadísticas sin tope, cadena de combo creciente, doble golpe, objetos especiales y movimientos exclusivos.
- **Evento de Navidad y Adviento (v1.1.0):** Cuenta atrás en tiempo real hasta Navidad (25 de diciembre), segunda cuenta atrás diaria, Calendario de Adviento de 25 regalos, 3 Cajas Especiales animadas y nieve activable en pantalla.
- **Comunidad YouTube y Secretos:** Bloque integrado con últimos vídeos arriba y barra de metas de cada +10 suscriptores abajo, 5 acertijos secretos, logros en `localStorage`, Discord oficial (`dsc.gg/pokeclasics`) y página retro `404.html`.
- **Multijugador Online 1v1 y Cooperativo 2v2 (P2P):** Salas 1v1 o Cooperativo 2v2 por código corto (`#sala=XXXXXX`) o conexión manual directa por códigos SDP (`PC1:`), con confirmaciones y reintentos automáticos, reconexión exponencial, servidor TURN opcional configurable y Host autoritativo sincronizado por turno.
- **Ruleta Diaria, Modos de Fiesta y Racha (v1.3.0):** 1 tirada gratuita diaria en la Ruleta con Tickets de Ruleta, 4 Minijuegos Arcade (*Siluetas Retro*, *Batalla Caos*, *Duelo de Tipos 30s* y *Supervivencia Survivor*), ciclo de Racha Diaria de 7 días, 3 Misiones Diarias + Desafío Semanal y Tienda Especial con stock rotativo por Fichas de Actividad.
- **Controles táctiles para móvil (v1.5.0):** Joystick analógico configurable (modo, tamaño, opacidad y zona muerta) y botones `A`/`B` adaptados a pantalla táctil.
- **Sprites y Audio Retro:** Retratos y spritesheets animados de PMDCollab / SpriteCollab con soporte shiny, caché local con PokéAPI y sintetizador de efectos retro con Web Audio API.

## Estructura del proyecto

```text
.
├── index.html               # Marcado principal, Historia, Ruleta, Fiesta, Racha, YouTube, P2P y modales
├── 404.html                 # Página retro de error 404 con pista secreta
├── version.json             # Control de versión para aviso automático de actualización
├── live/                    # Estado del canal @ancor28 (estilo pokesurvivor-live)
│   ├── live.json            # Directo activo en YouTube
│   ├── video.json           # Último vídeo normal del canal
│   ├── subs.json            # Contador de suscriptores e hitos cada +10
│   └── aviso.json           # Aviso manual de vídeo destacado
├── .github/workflows/
│   └── live.yml             # Acción de GitHub (basada en JPTER78/pokesurvivor-live) cada 5 min
├── styles/
│   ├── theme.css            # Variables retro, tipografía, nieve en pantalla, joystick táctil y modales
│   ├── menu.css             # Menú principal, Historia, Ruleta, Fiesta, Racha/Misiones, P2P, Oak y Tienda
│   └── battle.css           # Escenarios de combate, HUD GBA, barras, badge Co-op y animaciones
├── js/
│   ├── main.js              # Punto de entrada ES Module
│   ├── audio/
│   │   └── soundfx.js       # Sintetizador Web Audio API estilo portátil clásica
│   ├── data/
│   │   ├── types.js         # Metadatos y tabla completa de efectividad de 18 tipos
│   │   ├── catalog.js       # Objetos, habilidades, movimientos, rutas, tienda, logros y códigos
│   │   ├── arcade.js        # Ruleta Diaria, Racha 1-7, Misiones, Tienda Especial y mejoras Survivor
│   │   ├── youtube.js       # Configuración fácil de vídeos, suscriptores y metas cada +10
│   │   └── events.js        # Cajas de Navidad, 25 días de Adviento y acertijos secretos
│   ├── engine/
│   │   └── battle.js        # Motor de combate 1v1, Cooperativo 2v2, IA, Caos, Survivor, capturas y P2P
│   ├── render/
│   │   └── sprites.js       # Reproductor de spritesheets AnimData.xml de SpriteCollab
│   ├── services/
│   │   ├── pokedata.js      # Gestión de datos, caché localStorage, guardado JSON y PokéAPI
│   │   └── p2p.js           # Gestor WebRTC / PeerJS, SDP manual, ACK/reintentos, TURN y reconexión
│   └── ui/
│       ├── cinema.js        # Secuencias cinematográficas del Modo Historia y registro de diálogos
│       ├── touchControls.js # Joystick virtual analógico y botones A/B para dispositivos táctiles
│       └── manager.js       # Controlador de pantallas, Historia, Ruleta, Fiesta, Racha, P2P y Tienda
├── CHANGELOG.md
├── CREDITS.md
└── README.md
```

## Cómo jugar y comunidad
- Juégalo dentro de la [página oficial](https://pokeclasics.vercel.app)
- Discord oficial para buscar rivales y parejas Co-op: [dsc.gg/pokeclasics](https://dsc.gg/pokeclasics)

### Controles en combate

- `1`–`4` (y `1`–`6` en cambio): Seleccionar ataque o Pokémon
- `Espacio` / `Enter`: Avanzar cuadro de diálogo
- `M`: Silenciar / activar audio
- `Esc`: Cerrar ventanas emergentes
- Móvil: Joystick virtual analógico + botones `A`/`B` configurables desde Ajustes

## Autor

Hecho por **Ancor Montalvo Pena**. Inspirado en **JPTER78** y **PokéSurvivor** (`pokesurvivor.com` · `github.com/JPTER78/pokesurvivor-live`).

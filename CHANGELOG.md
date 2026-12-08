# Changelog

## v1.5.0

- **Banner de anuncios globales y avisos en tiempo real (Firebase):** Barra superior personalizable conectada a Firebase (Realtime Database o Firestore, con respaldo local automático) para avisos globales con 3 estilos (*Info*, *Evento*, *Alerta*) y opción de cierre local persistente.
- **Cierre de servidores por mantenimiento en tiempo real:** Pantalla retro de bloqueo con mensaje personalizado y hora estimada de regreso, bloqueando el acceso al juego y al cooperativo P2P hasta su reactivación.
- **Gestión de Administrador protegida con clave cifrada:** Panel de control de servidores protegido por hash criptográfico SHA-256 (Web Crypto API) para omisión del mantenimiento y control del juego.
- **Panel de control y credenciales de Firebase:** Formulario completo para guardar o borrar credenciales (`apiKey`, `authDomain`, `databaseURL` / `projectId`, `appId`), botón de prueba de conexión en vivo, publicación/retirada de anuncios y herramientas de depuración (monedas, Fichas de Actividad y Tickets de Ruleta).
- **Interfaz clásica depurada (sin Mundo Abierto):** Regreso a menús claros, rápidos y ordenados en PC y móvil, con acceso directo al Modo Historia desde el botón principal y tarjeta de compañero.
- **Modo Historia cinematográfico y campaña persistente:** Escenarios cinemáticos (*Bosque*, *Gimnasio Roca*, *Torre Lavanda*), registro de diálogos en vivo, ritmo de escritura por puntuación, soporte para movimiento reducido, barra de estado del equipo en Historia con PS/estado persistentes entre combates y aviso ante equipo debilitado.
- **Cooperativo P2P 2v2 y red WebRTC reforzada:** Nuevo modo *Cooperativo 2v2* (Host + Invitado vs 4 jefes rivales coordinados) con recompensas compartidas, además de cola de confirmaciones (`_msgId` ACK/reintentos), reconexión exponencial automática y manual, respaldo de partida activa, servidor TURN opcional configurable y enlace manual directo por códigos SDP (`PC1:`) como respaldo de PeerJS.
- **Controles táctiles móviles y joystick analógico:** Joystick virtual flotante o fijo en `js/ui/touchControls.js` con zona muerta configurable (`10–35%`), botones `A`/`B` y navegación espacial, ajustable en tiempo real desde Ajustes.

## v1.3.0

- **Ruleta Diaria y Tickets de Ruleta:** 1 tirada gratuita por cada día natural con contador en tiempo real (`HH:MM:SS`), saldo de Tickets para tiradas extra, rueda visual animada con luces y sonidos Web Audio API, y premios que incluyen monedas, Fichas de Actividad, Tickets extra, Cajas de Navidad, objetos rotos y Pokémon Shiny / Legendario.
- **Modos de Fiesta / Minijuegos Retro:** nueva sección arcade con 4 modos rejugables que otorgan Tickets de Ruleta, monedas y Fichas de Actividad: *¿Quién es ese Pokémon? (Siluetas Retro)* con 4 opciones o respuesta escrita, *Batalla Caos / Todo Aleatorio* con mutaciones por turno y mecánicas rotas, *Duelo de Tipos Relámpago* contra reloj de 30s, y *Supervivencia Survivor* por oleadas con mejoras entre rondas en homenaje a JPTER78 / PokéSurvivor.
- **Racha Diaria, Misiones y Tienda Especial:** ciclo de 7 días de entrada consecutiva con premio grande en el Día 7, 3 misiones diarias + 1 Desafío de la Semana rotativo que otorgan Fichas de Actividad y Tickets, y nueva pestaña de *Tienda Especial* rotativa cada 6 horas con Fichas de Actividad y requisitos de racha.
- **Nuevos logros y códigos:** 3 logros adicionales (17 en total) y 5 códigos nuevos en Ajustes (`RULETA`, `FIESTA`, `ACTIVO`, `RACHA7`, `JPTER`), todo guardado automáticamente en `localStorage`.

## v1.2.0

- Multijugador Online 1v1 P2P (WebRTC / PeerJS) sin backend propio ni Firebase, usando servidores ICE/STUN públicos y códigos cortos de sala de 6 caracteres (o enlace `#sala=XXXXXX`).
- Aviso previo obligatorio al pulsar `Crear Sala (Host)` recomendando que actúe como Host el jugador con el ordenador más potente y la conexión más estable.
- Host autoritativo sincronizado: el navegador del Host valida turnos, calcula daño, climas y efectividad de los 18 tipos, y envía cada turno completo al invitado, con reconexión automática ante microcortes y salida limpia hacia la sala o el menú.
- Enlace oficial a la comunidad en Discord añadido en portada, bloque comunitario y sala P2P: `dsc.gg/pokeclasics`.

## v1.1.1

- Combate táctico ágil: efectividad de los 18 tipos visible desde el inicio y en la Tabla de 18 Tipos, etapas de estadísticas activas en HUD, detalles de clima cada turno y números flotantes de daño/curación.
- Menús de batalla más rápidos con selector de Velocidad de Combate (`Normal`, `Rápida`, `Turbo`), atajos de teclado (`1–4` en menú raíz y movimientos, `Esc`/`Retroceso` para volver) y salto instantáneo de diálogos.
- Persistencia fiable: saneado y validación de equipos/Caja PC/Torre al cargar o importar JSON, protección frente a límite de caché y sincronización continua de nivel y XP en Modo Historia.
- Progresión y Ajustes: botón `Titular` (#1) y estado de mejoras en Caja PC, opciones en Ajustes para FX visuales, audio y reinicio seguro de partida, y pausa de sprites/lienzos fuera de pantalla para mejorar fluidez en equipos modestos.

## v1.1.0

- Evento de Navidad con cuenta atrás en tiempo real hasta el 25 de diciembre, segunda cuenta atrás diaria y Calendario de Adviento con 25 recompensas distintas sincronizadas con la fecha actual.
- Tres Cajas Especiales de Navidad (*Caja Nevado*, *Caja Dorada de Navidad* y *Caja Legendaria Festiva*) con animación de apertura, pestaña en Tienda, nieve activable en pantalla y nueva etapa *Cumbre Nevada*.
- Bloque de comunidad de YouTube en el menú principal (`js/data/youtube.js`) con vídeos arriba y barra de metas cada +10 suscriptores abajo (`REGALO10`, `SUB20`–`SUB50`).
- Ampliación de códigos promocionales (normales, navideños, metas y 5 acertijos secretos), 2 logros nuevos (14 en total) y página retro `404.html` con pista secreta.

## v1.0.0

- Lanzamiento inicial de PokéClasics organizado de forma modular (`index.html`, `styles/` y `js/` con ES Modules).
- Introducción del Profesor Oak y Modo Historia en Kanto con elección de inicial, combates de ruta/gimnasio y captura con Poké Balls.
- Motor de combate con tabla de 18 tipos, fórmula real de daño, STAB, críticos, climas, prioridades y 3 dificultades de IA.
- Mecánicas rotas activables y desbloqueables: boosts sin tope, cadena de combo, doble golpe, objetos especiales y movimientos exclusivos.
- Sistema de monedas, Tienda de objetos/mejoras/sobres, 12 Logros persistentes en `localStorage` y menú de Códigos en Ajustes.
- Modos Combate Rápido (3v3 / 6v6), Torre Batalla por racha con récord guardado y Caja PC con reserva.
- Sprites animados y retratos de PMDCollab / SpriteCollab con soporte shiny, caché de PokéAPI y sintetizador retro Web Audio API.

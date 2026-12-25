# Hold the Fence

[English](README.md) | **Español**

Un juego 3D medieval de supervivencia que corre en el navegador. Defiende la puerta de oleadas infinitas de esqueletos y aventureros malditos, arriésgate a salir de la cerca por monedas y gástalas en torres y mejoras.

**▶ [Jugar en línea](https://zaulem.github.io/hold-the-fence/)**

![Partida de Hold the Fence](docs/screenshot.png)

## Características

- Oleadas infinitas con un jefe cada 10, 2 jefes en total
- 9 tipos de enemigos con reglas propias: arqueros que disparan a la puerta desde lejos, magos que curan, un clon que te persigue y más
- Versiones gigantes de los enemigos comunes desde la oleada 18
- 3 vidas y una barra de salud que se llena al terminar cada oleada
- 2 torres sin límite de nivel y con 2 especialidades: ballesta pesada o torre arcana, cada una con su propio modelo
- 4 casillas más en la tienda: daño, rapidez, alcance de las torres y puerta
- Eliges 1 de 3 mejoras al azar cada 5 oleadas
- Récord guardado en el dispositivo
- Inglés y español
- Instrucciones con todos los enemigos y torres, desde el menú o la pausa
- Controles de teclado y táctiles

## Cómo jugar

| Acción | Teclado | Táctil |
|---|---|---|
| Moverse | WASD o flechas | Arrastrar en cualquier parte |
| Disparar | Automático | Automático |
| Comprar | Pararse en una casilla (paga más rápido mientras más tiempo te quedes) | Igual |
| Pausar, reiniciar o cambiar idioma | P o Esc | Botón de pausa |

Las monedas que queden en el suelo se recogen al terminar la oleada. Si te golpean, pierdes salud; al llegar a cero pierdes una vida y vuelves a los 2 segundos. La partida termina cuando cae la puerta o pierdes las 3 vidas.

## Estructura del proyecto

| Archivo | Responsabilidad |
|---|---|
| `js/main.js` | Inicia el juego y conecta los sistemas |
| `js/config.js` | Valores de balance y constantes |
| `js/scene.js` | Renderizador, cámara, luces y escenario |
| `js/models.js` | Carga de modelos y animación de personajes |
| `js/hero.js` | Movimiento, disparo y daño recibido |
| `js/enemies.js` | Movimiento, ataques y ciclo de vida de los enemigos |
| `js/abilities.js` | Reglas especiales de los aventureros malditos |
| `js/enemy-arrows.js` | Flechas de los enemigos |
| `js/waves.js` | Qué aparece y cuándo |
| `js/towers.js` | Niveles, especialidades y puntería de las torres |
| `js/tower-models.js` | Aspecto y animación de cada tipo de torre |
| `js/range-indicator.js` | Círculos que muestran el alcance de las torres |
| `js/projectiles.js` | Proyectiles teledirigidos del héroe y las torres |
| `js/coins.js` | Monedas: caída, recolección y pagos |
| `js/shop.js` | Casillas que venden mejoras |
| `js/perks.js` | Mejoras que se eligen cada 5 oleadas |
| `js/score.js` | Puntos y récord |
| `js/particles.js` | Efectos de partículas |
| `js/shockwaves.js` | Ondas que muestran el área de una explosión |
| `js/input.js` | Teclado y joystick táctil |
| `js/audio.js` | Sonidos sintetizados |
| `js/ui.js` | HUD, panel lateral, menús y diálogos |
| `js/overlay.js` | Barras y números de daño sobre la escena 3D |
| `js/info-dialog.js` | Instrucciones y créditos |
| `js/guide.js` | Pistas de la primera partida y avisos de enemigos nuevos |
| `js/i18n.js` | Textos en inglés y español |
| `js/storage.js` | Acceso seguro a localStorage |

Para cambiar la dificultad, edita `js/config.js`.

## Ejecutarlo en tu computadora

El juego usa módulos de JavaScript, así que necesita un servidor local. Abrir `index.html` con doble clic no funciona.

- **VS Code:** instala la extensión Live Server, haz clic derecho en `index.html` y elige *Open with Live Server*.
- **Python:** ejecuta `python -m http.server 8000` en esta carpeta y abre <http://localhost:8000>.

Requiere internet: Three.js y las fuentes se cargan desde un CDN. No hay nada que instalar ni compilar.

## Hecho con

- JavaScript (módulos ES), HTML y CSS
- [Three.js](https://threejs.org/) r160

Este proyecto se desarrolló con asistencia de IA (Claude).

## Créditos y licencia

- Creado por Samuel Sáenz ([Zaulem](https://github.com/zaulem))
- Código: [MIT](LICENSE)
- Modelos y animaciones 3D: [KayKit](https://www.kaylousberg.com) de Kay Lousberg, [CC0](assets/LICENSE-KAYKIT.txt)

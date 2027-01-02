# XENO MARINE · Defensa de la Tierra

## ▶ [Jugar ahora: https://malbot042.github.io/alien/](https://malbot042.github.io/alien/)

Shooter retro con vista cenital en JavaScript, hecho con el motor [melonJS](https://melonjs.org). No hay que compilar nada: el motor va incluido en `lib/`. Eres un marine que frena una invasión alienígena en un recorrido **infinito** de sectores. En cada uno tienes que cumplir el objetivo, derrotar al jefe que custodia la salida y alcanzar la escotilla de extracción. Entre sector y sector puedes mejorar tu equipo en la armería.

Se juega con teclado y ratón, con mando o en el móvil con controles táctiles. La pantalla imita un CRT plano: líneas de barrido, rejilla RGB, separación de colores, brillo difuso y ruido, sin curvatura.

La vista se adapta al tamaño y la proporción de la ventana: en pantallas más anchas o más altas que 16:9 se ve más mapa.

## Ambientes
Cada sector tiene su propio escenario, con mapa, obstáculos, peligros, clima, música y jefe distintos. **El orden de los ambientes se baraja en cada partida**, así que nunca se empieza en el mismo sitio. Cada ciclo recorre los seis sin repetir y luego vuelve a empezar, cada vez más difícil:

| # | Ambiente | Mapa | Peligro | Clima | Jefe |
|---|---|---|---|---|---|
| 1 | Base en ruinas | Edificios derruidos | Ácido | Ceniza | Tanque infectado |
| 2 | Selva | Jungla, árboles | Pantano tóxico | Lluvia y relámpagos | Gusano devorador |
| 3 | Búnker militar | Salas y pasillos, torretas | Residuo radiactivo | Alarma roja | Meca parasitado |
| 4 | Interior de la montaña | Cuevas y cristales | Lava | Polvo | Gusano de lava |
| 5 | Casco de la nave nodriza | Placas alienígenas, torretas | Ácido | Esporas | Guardián del casco |
| 6 | Entrañas de la nave | Salas orgánicas, más nidos | Ácido alienígena | Esporas | Reina alienígena |

Además, cada mapa se genera al azar: ni siquiera el mismo ambiente se repite igual.

## Objetivos
El sector 1 solo pide llegar a la extracción. En los demás toca uno de estos objetivos, y la escotilla no se abre hasta cumplirlo y derrotar al jefe:
- **Destruir todos los nidos.**
- **Rescatar marines atrapados.** Quédate a su lado para liberarlos; después te siguen y disparan a los alienígenas.
- **Activar terminales.** Quédate junto a cada una unos segundos.
- **Resistir.** Tras vencer al jefe, aguanta 30 segundos de oleadas hasta que llegue la extracción.

## Armas
| Tecla | Arma | Cómo se consigue |
|---|---|---|
| 1 | Ametralladora (MK1 a MK3) | Desde el principio; se mejora con chips azules o en la armería |
| 2 | Lanzallamas: quema a varios a la vez | Desde el principio; el combustible se recarga solo o con bidones |
| 3 | Escopeta: mucho daño de cerca | Cajas, enemigos grandes y el mapa |

Las **granadas** rebotan y destruyen cajas y nidos.

## Habilidades
Al acabar cada sector eliges **una de tres habilidades** al azar, que duran toda la partida: balas que rebotan o atraviesan, tiro crítico, balas incendiarias, esquiva que deja fuego, granadas de racimo, escudo, curación por bajas, imán de objetos y más. Algunas suben de nivel si las vuelves a elegir. En la pausa ves las que llevas.

## Rachas
Cada 5 bajas seguidas sube el multiplicador de puntos, hasta ×3, y también ganas más créditos. La racha se pierde si te golpean o si pasas 4 segundos sin abatir a nadie.

## Avisos de peligro
- Flechas rojas en el borde: enemigos activos que se acercan desde fuera de la pantalla.
- Arco rojo alrededor del marine: de dónde vino el último golpe.
- Franja roja en el suelo: por dónde va a embestir un bruto o un jefe.

## Armería entre sectores
Los alienígenas abatidos y los sectores superados dan **créditos**. Al acabar cada sector puedes gastarlos en:
- **Mejoras permanentes:** vida máxima, armadura, cargador ampliado, velocidad y mejora de la ametralladora.
- **Consumibles:** granadas, botiquín y cartuchos.

## Enemigos
Rastreros que intentan rodearte, escupidores que buscan cobertura cuando les apuntas, brutos que embisten, nidos que generan crías, kamikazes que explotan, excavadores que van bajo tierra (selva y montaña), torretas (búnker y nave) y portadores que sueltan crías al morir.

## Dificultad
Se elige en la pantalla de título con clic, ←/→, 1/2/3 o la cruceta del mando.

| | Fácil | Medio | Difícil |
|---|---|---|---|
| Daño recibido | 55 % | 100 % | 145 % |
| Vida de los enemigos | 75 % | 100 % | 130 % |
| Oleadas | Menos frecuentes | Normales | Más frecuentes |
| Granadas iniciales | 6 | 4 | 3 |
| Objetos que sueltan los enemigos | Más | Normal | Menos |
| Puntos | ×0,75 | ×1 | ×1,5 |

## Partida guardada
El juego guarda tu avance solo, al empezar cada sector (desde el 2) y en la armería: sector, rango de la ametralladora, armas, habilidades, mejoras, créditos y puntos. Hay una partida guardada por dificultad, en tu navegador.
- **Enter** (o clic) en el título o tras morir: continuar desde el principio del último sector, con la vida llena.
- **R:** partida nueva. La guardada no se pierde hasta que llegas al sector 2 de la nueva.

## Récords
Cada dificultad guarda su propio **top 10 arcade** con iniciales de tres letras. Se ven en la pantalla de muerte y, alternándose con los controles, en la de título. Se guardan en tu navegador.

## Controles
| Teclado y ratón | Acción |
|---|---|
| WASD | Moverse; si no estás apuntando, el marine gira hacia donde camina |
| Ratón + clic izquierdo | Apuntar y disparar |
| J o Enter | Disparar con puntería automática al enemigo que haya delante, según hacia dónde camina o mira el marine; sigue al mismo blanco mientras mantienes la tecla |
| Flechas | Apuntar y disparar sin ratón: marcan la dirección y la mira se ajusta sola al enemigo visible más cercano en esa zona (dos flechas a la vez, diagonal) |
| (J, Enter y flechas) | Si no hay enemigos en esa dirección, la mira va a la caja o barril cercano que esté a la vista |
| Shift | Esquiva (invulnerable un instante; sirve para cruzar suelo peligroso) |
| Espacio, G, E o clic derecho | Granada: con ratón cae en el puntero; sin ratón busca sola el mejor grupo de enemigos a la vista |
| 1–3, Q, rueda | Cambiar de arma |
| R | Recargar |
| P / Esc | Pausa |
| M | Sonido |
| N | Mostrar u ocultar el minimapa |
| C | Filtro CRT, de 0 (sin filtro) a 5 (completo). También se elige en la pantalla de título y, con ←/→, en la pausa |
| Z | Zoom de la partida (no afecta a los menús): acerca un nivel en cada pulsación y, al llegar al tope, aleja (cerca, normal, lejos por defecto, muy lejos) |

**Mando:**
- Stick izquierdo o cruceta: moverse.
- Stick derecho: apuntar.
- RT/RB: disparar; sin usar el stick derecho, apunta solo al enemigo que haya delante.
- A: esquivar.
- LT/Y: granada.
- B/LB: cambiar de arma.
- X: recargar.
- Start: pausa.

**Móvil** (en horizontal):
- Mitad izquierda de la pantalla: joystick de movimiento.
- Mitad derecha: joystick de apuntado; dispara mientras arrastras.
- Botones: ESQ (esquiva), GRN (granada), ARM (cambiar arma), II (pausa) y Z (zoom).

> **¿Usas touchpad?** Muchos portátiles lo desactivan mientras se pulsan teclas, así que no podrás mover el puntero y caminar a la vez. Usa las **flechas** para apuntar y disparar, un ratón externo o un mando.

## Lectura del terreno
- **Muros y obstáculos** (árboles, roca, hormigón…): contorno negro y sombra proyectada. No se pueden atravesar.
- **Suelo peligroso:** borde luminoso que parpadea y señales de aviso amarillas. Quita vida mientras lo pisas y aparece un aviso en pantalla.
- **Baba alienígena** (manchas moradas): solo decorativa, se puede pisar sin daño.
- **Minimapa** (arriba a la derecha):
  - verde: salida;
  - morado: nidos;
  - naranja: torretas;
  - amarillo: objetos y terminales;
  - azul: marines aliados;
  - rojo: enemigos activos.

## Jugar en local
Descarga el repositorio y sírvelo con cualquier servidor web; por ejemplo, desde su carpeta:

```
python3 -m http.server 8080
```

Después abre <http://localhost:8080>. Abrir `index.html` con doble clic no funciona: el navegador no carga módulos de JavaScript desde archivos sueltos.

El juego usa WebGL 2. Si el equipo no lo tiene, funciona igual pero sin el filtro CRT.

## Código
`src/main.js` arranca melonJS y explica qué hace cada módulo. Para tocar el código (con Node instalado), ejecuta `npm install` una vez:

| Orden | Qué hace |
|---|---|
| `npm run format` | Da formato al código |
| `npm run check` | Revisa formato y errores |
| `npm run vendor` | Vuelve a generar `lib/melonjs.min.js` tras actualizar melonJS |

> Para que la dirección de GitHub Pages funcione, Pages debe estar activado en **Settings → Pages → Deploy from a branch → rama `main`, carpeta `/ (root)`**.

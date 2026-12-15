# DESIGN.md · Grano Negro App

App de pedidos de la cafetería **inventada** Grano Negro (pieza de portafolio). Son tres pantallas de una misma marca:

- **App** (Expo, celular y web): el cliente pide y el repartidor ve sus entregas.
- **Panel** (React + Vite, web): el local maneja pedidos y carta.

Parte del `DESIGN.md` de la landing (repo `grano-negro`) y **tiene que reconocerse como la misma marca**: mismos colores, mismas tres tipografías, mismo tono. Lo que cambia es la escala: una app se usa a un brazo de distancia y muchas veces por día, así que los títulos son más chicos, no hay scroll largo y las animaciones son cortas.

Todo dato del negocio (precios, dirección, horarios, teléfono) va marcado `PLACEHOLDER`.

> Esta dirección no se basa en ejemplos de UXKIN (no está conectado). Sale del DESIGN.md de la landing y de lo que pide una app de pedidos.

---

## 1. Color

Los mismos siete colores de la landing, con los mismos roles. Se suman solo los colores de estado que una app necesita.

| Token | Valor | Rol en la app |
|---|---|---|
| `espresso` | `#1E120C` | **Fondo principal** de la app y del panel. Texto sobre caramelo y crema. |
| `tostado` | `#4A2C1D` | Superficies sobre espresso: tarjetas, inputs, barra de pestañas. Bordes. |
| `crema` | `#F3E6D3` | **Texto principal** sobre espresso. Fondo de hojas claras (detalle de producto, ticket). |
| `espuma` | `#FFF8EE` | Anillo de foco sobre fondos oscuros. Brillos. |
| `caramelo` | `#D9822B` | **Primario, solo acciones**: botón principal, pestaña activa, links. |
| `cereza` | `#8E2C1F` | **Acento**: etiquetas de precio, sellos de la tarjeta de fidelidad, badge de cantidad. |
| `texto-suave` | `#C9B59E` | Texto secundario sobre espresso (~9:1). |
| `texto-suave-claro` | `#6B5444` | Texto secundario sobre crema (~5.6:1). |

Colores de estado (solo para estados de pedido y mensajes, nunca decorativos):

| Token | Valor | Uso |
|---|---|---|
| `exito` | `#7FB069` | Pedido entregado, "listo". Texto espresso encima (~7:1). |
| `aviso` | `#E8B04B` | Pedido en preparación. Texto espresso encima (~9:1). |
| `error` | `#E5604D` | Errores de formulario y pedido cancelado. Sobre espresso, como texto (~5:1). |

Reglas:
- **El caramelo es solo para acciones.** Si algo es caramelo, se puede tocar.
- La cereza nunca es un botón: es precio, sello o contador.
- Sin gradientes, sin efecto vidrio, sin sombras de color.
- **No hay modo claro aparte**: la app es oscura (espresso) como el hero de la landing, con hojas crema para los momentos de "papel" (detalle de producto, ticket del pedido).

Contrastes (mínimo 4.5:1): crema sobre espresso ~15:1 · crema sobre tostado ~10:1 · espresso sobre caramelo ~6:1 · crema sobre cereza ~9:1.

---

## 2. Tipografía

Las mismas tres familias de Google Fonts (licencia OFL):

- **Anton**: títulos, siempre en MAYÚSCULAS. Es lo que hace reconocible la marca.
- **Fraunces itálica** (400–600): frases cortas de acento ("recién molido", "tu pedido salió") y el texto en la espuma del ícono.
- **DM Sans** (400, 500, 700): todo lo demás: texto, botones, inputs, pestañas.

Escala fija (en una app no hay `clamp`; en el panel se usa la misma escala):

| Token | Tamaño / interlineado | Uso |
|---|---|---|
| `display` | 48 / 48 | Pantalla de bienvenida y login ("GRANO NEGRO") |
| `titulo` | 32 / 34 | Título de cada pantalla (Anton) |
| `subtitulo` | 22 / 26 | Nombre de producto en la lista, título de sección (Anton) |
| `acento` | 20 / 26 | Frase en Fraunces itálica |
| `cuerpo-l` | 18 / 26 | Precio, total, nombre en el detalle (DM Sans 700) |
| `cuerpo` | 16 / 24 | Texto normal, botones, inputs |
| `chico` | 14 / 20 | Texto secundario, descripciones |
| `etiqueta` | 12 / 16 | Etiquetas en mayúsculas, `letterSpacing: 1.4` (DM Sans 700) |

Nunca texto de lectura por debajo de 14px.

---

## 3. Espaciado y layout

- Escala de 4/8: `1: 4`, `2: 8`, `3: 16`, `4: 24`, `5: 32`, `6: 48`, `7: 64`.
- Margen lateral de pantalla: **20px** en el celular, 24px en tablet.
- Zona táctil mínima: **48×48px**.
- La app en web se muestra centrada con un ancho máximo de **480px** (como un celular), sobre espresso.
- Panel: barra lateral de 240px + contenido de hasta 1200px. Debajo de 768px la barra lateral pasa arriba.
- Como la landing, los títulos van alineados a la izquierda, no centrados (salvo el login).

---

## 4. Forma y profundidad

- Radios: `sm: 8` (precios, badges, inputs), `md: 16` (tarjetas), `lg: 24` (hojas que suben desde abajo), `pill: 999` (botones).
- **Sin sombras en la interfaz.** La profundidad sale del color: espresso → tostado → crema.
- La única sombra es la de las fotos de producto recortadas, como en la landing: `0 20px 30px rgba(30,18,12,0.35)`.
- Bordes: 1px `tostado` sobre espresso, 2px `currentColor` en botones secundarios.

---

## 5. Componentes

**Botones** (DM Sans 700, 16px, alto mínimo 52px, pill):
- *Primario*: fondo caramelo, texto espresso. Al presionar baja a 96% de escala y se oscurece 10%.
- *Secundario*: borde 2px crema, fondo transparente, texto crema.
- *Quieto*: solo texto caramelo, subrayado.
- *Deshabilitado*: fondo tostado, texto texto-suave. Nunca se usa opacidad sola.
- *Cargando*: el texto se cambia por "Un momento…" y el botón queda deshabilitado.
- *Foco* (teclado, web): `outline` 3px espuma con 3px de separación.

**Inputs**: fondo tostado, texto crema, radio 8, alto 52. La etiqueta va arriba en `etiqueta` (nunca solo placeholder). En foco: borde 2px caramelo. En error: borde 2px `error` y el mensaje debajo en `error`.

**Tarjeta de producto (lista)**: sin caja, como en la Carta de la landing. Foto recortada a la izquierda (o un círculo tostado con la inicial si no hay foto), nombre en Anton `subtitulo`, una línea de descripción en `chico`, y el precio en una etiqueta cereza (`PLACEHOLDER`). Separadas por una línea de 1px tostado.

**Chips de categoría**: pill, borde 1px tostado; el activo, fondo crema y texto espresso.

**Estado de pedido**: badge pill con el color de estado y texto espresso en `etiqueta`.

**Barra de pestañas (app)**: fondo tostado, ícono + texto; la activa en caramelo.

**Encabezado de pantalla**: título en Anton `titulo` a la izquierda, saludo o acento en Fraunces debajo, acción a la derecha (cerrar sesión, carrito).

**Panel**: barra lateral espresso con "GRANO NEGRO" en Anton arriba; el contenido usa tablas sobre tostado con filas separadas por 1px espresso.

**Estados vacíos**: un título corto en Anton, una frase en Fraunces itálica y, si hay, la acción para salir del vacío ("Todavía no hay pedidos asignados. *Cuando el local te asigne uno, aparece acá.*").

---

## 6. Ícono y marca

- **Ícono de la app**: la taza **vista desde arriba**, como el final del hero de la landing: taza blanca sobre espresso, la espuma con el latte art **"grano negro"** en Fraunces itálica, el asa a la derecha. Sin plato: así el nombre se lee también en chico. Sale del mismo 3D de la landing.
- **Versión de un color** (íconos temáticos de Android y avisos): la taza desde arriba con un grano en el medio, en blanco.
- Favicon de la app web: la misma taza, sin texto.
- Splash: fondo espresso con el mismo dibujo centrado.
- Favicon del panel: el mismo grano del favicon de la landing.
- En la app, el nombre "GRANO NEGRO" se escribe en Anton.

---

## 7. Movimiento

Corto y con propósito (nada de scroll largo como en la landing, y nada en bucle infinito):

- Curva base: `ease-out` (equivalente a `power3.out`). Duraciones: **150ms** (presionar), **250ms** (entrar a una pantalla, abrir una hoja), **400ms** (confirmar un pedido).
- Al entrar a una pantalla, el título sube 12px y aparece.
- Al agregar al carrito, el badge cereza hace un "pop" (escala 1 → 1.2 → 1).
- **Movimiento reducido**: si el sistema lo pide, todo aparece sin animar.

---

## 8. Imágenes e íconos

- Fotos de producto: las mismas de la landing (Unsplash, fondo sacado con rembg, WebP transparente). Créditos en `CREDITOS.md`.
- Todas las fotos llevan texto alternativo descriptivo.
- **Íconos**: SVG propios de trazo 2px, como en la landing (carrito, casa, pedido, moto, mapa, salir). No se usan emojis.
- Mapa (etapa 4): MapLibre + OpenStreetMap, con un estilo oscuro que acompañe al espresso.
- Nada de logos, fotos ni textos copiados de otras marcas.

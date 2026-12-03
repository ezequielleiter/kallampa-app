# Marca Kallampa — placa de tablero

El logo es una placa de identificación de tablero eléctrico: KALLAMPA en Archivo ancha 800 (la letra de los
títulos de la landing, `wdth 125`), grabado sobre una placa de tinta con dos tornillos. Las letras son contornos,
no texto: no depende de que la fuente esté instalada. Archivo tiene licencia OFL, se puede usar en un logo.

## Archivos (`public/brand/`)

| Archivo | Uso |
|---|---|
| `kallampa-lockup.svg` | Principal: placa tinta, letras y tornillos en señal. Sobre chapa, blanco o claro. |
| `kallampa-lockup-reverse.svg` | Placa señal, letras tinta. Sobre la banda de tinta u otros fondos oscuros. |
| `kallampa-lockup-mono.svg` | Un color, letras caladas de verdad. Térmica, grabado láser, sello, vinilo de corte. |
| `kallampa-mark.svg` / `-mono` | Placa cuadrada con K y tornillos. Avatar, sticker, etiqueta chica. |
| `kallampa-mark-small.svg` / `-mono` | Placa con K sin tornillos, para menos de 48 px. Es `src/app/icon.svg`. |

En la app se usa `<Logo />` (`src/components/kallampa/Logo.tsx`), que toma los contornos de
`logo-paths.ts` y los colores de los tokens (`--color-text`, `--color-accent-800`).

## Colores

| | HEX | RGB |
|---|---|---|
| Tinta | `#1c2733` | 28 39 51 |
| Señal | `#f2c230` | 242 194 48 |

Para imprimir, pedir la prueba de color contra estos HEX: no hay Pantone ni CMYK verificados todavía.

## Reglas

- **Aire alrededor:** como mínimo la altura de una letra de la placa, en todos los lados.
- **Tamaño mínimo:** placa horizontal de 24 px de alto en pantalla y de 6 mm de alto impresa. Por debajo
  de eso, usar la placa con K.
- **Un color:** usar siempre las versiones `-mono` (las letras son agujeros). No recolorear la versión de
  color a un solo tono: las letras desaparecen.
- **No:** estirar la placa, cambiar la tipografía, sacar los tornillos de la placa horizontal, poner letras
  amarillas sin placa sobre fondo claro (el amarillo no se lee como texto sobre chapa), sumar sombras o
  degradados.

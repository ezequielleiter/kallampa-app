// Invernadero de la landing (skill anatomy). Parte de la geometria del de
// fructificacion de monitoreo (mismas medidas, src/components/figuras/fructificacion)
// y le suma lo que la landing ofrece automatizar: calefactor, riego, luces y el
// controlador. Cada equipo va en un <g data-equipo> que la landing enciende.
// Se calcula en el servidor y sale como markup SVG en dos capas (`atras`, `adelante`).
import * as k from "@/components/iso/iso-kit";
import * as G from "@/components/iso/lathe.mjs";
import * as A from "@/components/iso/audit.mjs";
import { tubePieces, tubeSvg } from "@/components/iso/tube.mjs";
import {
  ALERO,
  ANCHO,
  ARCOS,
  BASE,
  BASE_ALTO,
  CANO,
  CANO_PVC,
  CODO,
  CUMBRERA,
  ESTANTES,
  FONDO,
  HEIGHT,
  HUMIDIFICADOR,
  MALLA,
  MEDIO_X,
  NUDO,
  P,
  PISO,
  PLASTICO,
  SENSOR,
  TACHO,
  LUGARES,
  TURBINA,
  WIDTH,
} from "@/components/figuras/fructificacion/view";

type P3 = [number, number, number];
type Capa = "atras" | "adelante";

const at = (p: P3) => k.iso(p, P);
const S = k.solidSvg;
const Ln = k.lineSvg;
const Dots = k.dotsSvg;
const path = (points: P3[], closed = false) => k.pathOf(points.map(at), closed);

const R = A.recorder(P);
const record = R.solid;

/** Equipo al que pertenecen las piezas que se ponen ahora (la landing lo enciende por variable). */
let aparato: string | null = null;
function deAparato(nombre: string, dibujar: () => void) {
  aparato = nombre;
  dibujar();
  aparato = null;
}

function put(capa: Capa, centro: P3, svg: string, shapes: unknown[], name: string, bias = 0) {
  const envuelto = aparato ? `<g data-equipo="${aparato}">${svg}</g>` : svg;
  R.put({ at: centro, bias, svg: envuelto, shapes, name: R.nameFor(name), capa });
}

/** Caras que miran a la camara: frente, costado derecho y faldon derecho del techo. */
const cerca = ([x, y, z]: P3) => y === FONDO || x === ANCHO || (z >= ALERO && x >= MEDIO_X);
const capaDe = (...ps: P3[]): Capa => (ps.every(cerca) ? "adelante" : "atras");

// --- Estructura: caños entre conectores ------------------------------------

const nodos = new Map<string, P3>();
const clave = (p: P3) => p.map((v) => v.toFixed(2)).join(",");
const nodo = (p: P3) => {
  nodos.set(clave(p), p);
  return p;
};
const lineas: [P3, P3][] = [];
const linea = (a: P3, b: P3) => lineas.push([nodo(a), nodo(b)]);


for (const y of ARCOS) {
  for (const x of [0, ANCHO]) linea([x, y, PISO], [x, y, ALERO]);
  linea([0, y, ALERO], [MEDIO_X, y, CUMBRERA]);
  linea([ANCHO, y, ALERO], [MEDIO_X, y, CUMBRERA]);
}
for (const y of [0, FONDO]) {
  linea([0, y, PISO], [ANCHO, y, PISO]);
  linea([0, y, ALERO], [ANCHO, y, ALERO]);
}
for (const x of [0, ANCHO]) {
  linea([x, 0, PISO], [x, FONDO, PISO]);
  linea([x, 0, ALERO], [x, FONDO, ALERO]);
}
linea([MEDIO_X, 0, CUMBRERA], [MEDIO_X, FONDO, CUMBRERA]);

for (const lado of [ESTANTES.izquierda, ESTANTES.derecha]) {
  const interior = lado.x0 === 0 ? lado.x1 : lado.x0;
  const tope = lado.niveles[lado.niveles.length - 1];
  for (const y of ARCOS) linea([interior, y, PISO], [interior, y, tope]);
  for (const z of lado.niveles) {
    for (const x of [lado.x0, lado.x1]) linea([x, 0, z], [x, FONDO, z]);
    for (const y of ARCOS) linea([lado.x0, y, z], [lado.x1, y, z]);
  }
}
// Los rieles de los estantes se apoyan en los postes interiores: sus nodos de abajo tocan el piso.
for (const lado of [ESTANTES.izquierda, ESTANTES.derecha]) {
  const interior = lado.x0 === 0 ? lado.x1 : lado.x0;
  linea([interior, 0, PISO], [interior, FONDO, PISO]);
}

/** Nodos que caen sobre un segmento (para cortar cada caño en sus uniones). */
function sobre(a: P3, b: P3) {
  const ab = G.sub3(b, a);
  const largo = G.len3(ab);
  const dir = G.mul3(ab, 1 / largo);
  return [...nodos.values()]
    .map((p) => {
      const t = G.dot3(G.sub3(p, a), dir);
      const resto = G.len3(G.sub3(G.sub3(p, a), G.mul3(dir, t)));
      return { p, t, resto };
    })
    .filter(({ t, resto }) => resto < 0.01 && t > -0.01 && t < largo + 0.01)
    .sort((m, n) => m.t - n.t)
    .map(({ p }) => p);
}

const tramos = new Map<string, [P3, P3]>();
for (const [a, b] of lineas) {
  const puntos = sobre(a, b);
  for (let i = 0; i + 1 < puntos.length; i++) {
    const [p, q] = [puntos[i], puntos[i + 1]];
    const id = [clave(p), clave(q)].sort().join("|");
    if (!tramos.has(id)) tramos.set(id, [p, q]);
  }
}

// El caño entra en el conector hasta que su borde toca la esfera.
const ENTRA = Math.sqrt(NUDO ** 2 - CANO ** 2);
const ESTRUCTURA = { owner: "estructura" };
for (const [a, b] of tramos.values()) {
  const largo = G.len3(G.sub3(b, a));
  const F = G.frameAlong(a, G.unit3(G.sub3(b, a)));
  const id = R.nameFor("estructura.caño");
  put(capaDe(a, b), G.lerp3(a, b, 0.5), S(G.disc(ENTRA, largo - ENTRA, CANO, F, P, { steps: 14 }), { tone: "mid", crease: "none" }), [record(A.disc(F, ENTRA, largo - ENTRA, CANO, { name: id, ...ESTRUCTURA }))], id);
}
for (const p of nodos.values()) {
  const id = R.nameFor("estructura.nudo");
  put(capaDe(p), p, S(G.sphereOf(p, NUDO, P, { steps: 24 }), { tone: "mid" }), [record(A.ball(p, NUDO, { name: id, ...ESTRUCTURA }))], id);
}

// --- Estantes de malla ------------------------------------------------------

for (const lado of [ESTANTES.izquierda, ESTANTES.derecha]) {
  for (const z of lado.niveles) {
    for (let i = 0; i + 1 < ARCOS.length; i++) {
      const plan = { x: lado.x0 + CANO, y: ARCOS[i] + CANO, w: lado.x1 - lado.x0 - CANO * 2, d: ARCOS[i + 1] - ARCOS[i] - CANO * 2, r: 0.6 };
      const z0 = z + CANO;
      const top = z0 + 0.4;
      const malla: string[] = [];
      for (let x = plan.x + MALLA[0]; x < plan.x + plan.w - 0.5; x += MALLA[0]) malla.push(k.lineOnTop([x, plan.y], [x, plan.y + plan.d], top, P));
      for (let y = plan.y + MALLA[1]; y < plan.y + plan.d - 0.5; y += MALLA[1]) malla.push(k.lineOnTop([plan.x, y], [plan.x + plan.w, y], top, P));
      const id = R.nameFor("estante.malla");
      put(
        "atras",
        [plan.x + plan.w / 2, plan.y + plan.d / 2, z0],
        S(k.slabOf(plan, z0, 0.4, P, 2), { tone: "mid", crease: "none", flat: true }) + Ln(malla.join(""), { tone: "faint" }),
        [record(A.box([plan.x, plan.y, z0], [plan.x + plan.w, plan.y + plan.d, top], { name: id, ...ESTRUCTURA }))],
        id
      );
    }
  }
}

// --- Humidificador ------------------------------------------------------------

const H = HUMIDIFICADOR;
const hPlan = { x: H.x, y: H.y, w: H.w, d: H.d, r: H.r };
deAparato("humidificador", () => {
  const patas = k.corners(hPlan, 4);
  const cuerpo = k.slabOf(hPlan, 1.2, H.alto - 1.2, P, 6, 0.8);
  const tapaPlan = k.insetPlan(hPlan, 1.2);
  const frente = H.y + H.d;
  const ventana = [
    [H.x + 6, frente, 6],
    [H.x + 6, frente, 24],
  ] as P3[];
  const markup =
    patas.map(([x, y]) => S(k.cylinder(x, y, 1.6, 0, 1.2, P, 16), { tone: "lo" })).join("") +
    S(cuerpo, { tone: "hi", inner: Ln(k.sideSeam(hPlan, 8, P, 6), { tone: "faint" }) }) +
    // Visor del deposito con la linea de nivel.
    Ln(path([...ventana, [H.x + 9, frente, 24], [H.x + 9, frente, 6]], true), { tone: "lo" }) +
    Ln(path([[H.x + 6, frente, 15], [H.x + 9, frente, 15]]), { tone: "mid" }) +
    S(k.slabOf(tapaPlan, H.alto, H.tapa, P, 6, 0.6), { tone: "hi" }) +
    Ln(k.planOutline(k.insetPlan(tapaPlan, 2), H.alto + H.tapa, P, 4), { tone: "faint" });
  const id = "humidificador.cuerpo";
  put("atras", [H.x + H.w / 2, H.y + H.d / 2, H.alto / 2], markup, [
    record(A.slab(hPlan, 1.2, H.alto - 1.2, { name: id })),
    record(A.slab(tapaPlan, H.alto, H.tapa, { name: `${id}.tapa` })),
    ...patas.map(([x, y]) => record(A.cylinder(x, y, 1.6, 0, 1.2, { name: R.nameFor("humidificador.pata") }))),
  ], id);

  // Perilla en el frente.
  const PF = G.frameAlong([H.x + H.w - 8, frente, 20], [0, 1, 0]);
  put("atras", [H.x + H.w - 8, frente + 1, 20], S(G.disc(0, 1.8, 2.4, PF, P), { tone: "mid" }) + Ln(G.ribsOf(PF, 0.3, 1.5, 2.4, 14, P).toString(), { tone: "faint" }), [record(A.disc(PF, 0, 1.8, 2.4, { name: "humidificador.perilla" }))], "humidificador.perilla", 0.1);

  // Boquilla de la niebla sobre la tapa.
  const BF = G.frameAlong([CANO_PVC.x, CANO_PVC.y, H.alto + H.tapa], [0, 0, 1]);
  put("atras", [CANO_PVC.x, CANO_PVC.y, H.alto + H.tapa + 1.5], S(G.disc(0, 3, CANO_PVC.r + 0.6, BF, P), { tone: "hi" }), [record(A.disc(BF, 0, 3, CANO_PVC.r + 0.6, { name: "humidificador.boquilla" }))], "humidificador.boquilla", 0.1);
});

// --- Caños y cables -------------------------------------------------------------

function tubo(capa: Capa, nombre: string, puntos: P3[], r: number, { tone = "hi", gaps = [] as [number, number][], ends = [true, true] as [boolean, boolean], limp = false, rings, bias = 0, maxLength = 14 }: { tone?: string; gaps?: [number, number][]; ends?: [boolean, boolean]; limp?: boolean; rings?: object; bias?: number; maxLength?: number } = {}) {
  const id = R.nameFor(nombre);
  R.route(id, puntos, r, { gaps, ends, limp, owner: id });
  tubePieces(puntos, r, P, { maxLength, gaps, rings }).forEach((pieza: { mid: P3; points: P3[]; radii: number[] }, i: number) =>
    put(capa, pieza.mid, tubeSvg(pieza, { tone }), [A.tube(pieza.points, pieza.radii)], `${id}:${i}`, bias)
  );
  return id;
}

// Caño de PVC con dos abrazaderas al riel del estante izquierdo.
const ABRAZADERA = 0.8;
const rielX = ESTANTES.izquierda.x1 + CANO;
const abrazaderas = ESTANTES.izquierda.niveles.filter((z) => z > CANO_PVC.desde + 3 && z < CANO_PVC.hasta - 3);
const pvc = tubo(
  "atras",
  "pvc.caño",
  [
    [CANO_PVC.x, CANO_PVC.y, CANO_PVC.desde],
    [CANO_PVC.x, CANO_PVC.y, CANO_PVC.hasta],
  ],
  CANO_PVC.r,
  { gaps: abrazaderas.map((z) => [z - CANO_PVC.desde - ABRAZADERA, z - CANO_PVC.desde + ABRAZADERA] as [number, number]) }
);
for (const z of abrazaderas) {
  const F = G.frameAlong([CANO_PVC.x, CANO_PVC.y, z], [0, 0, 1]);
  const id = R.nameFor("pvc.abrazadera");
  put("atras", [CANO_PVC.x, CANO_PVC.y, z], S(G.disc(-ABRAZADERA, ABRAZADERA, CANO_PVC.r + 0.6, F, P), { tone: "mid" }), [record(A.disc(F, -ABRAZADERA, ABRAZADERA, CANO_PVC.r + 0.6, { name: id, owner: pvc }))], id, 0.1);
  // Brazo hasta el riel del estante.
  const BF = G.frameAlong([CANO_PVC.x - CANO_PVC.r - 0.6, CANO_PVC.y, z], [-1, 0, 0]);
  const largo = CANO_PVC.x - CANO_PVC.r - 0.6 - rielX;
  const bid = R.nameFor("pvc.brazo");
  put("atras", [CANO_PVC.x - CANO_PVC.r - largo / 2, CANO_PVC.y, z], S(G.disc(0, largo, 0.6, BF, P, { steps: 12 }), { tone: "mid", crease: "none" }), [record(A.disc(BF, 0, largo, 0.6, { name: bid, owner: pvc }))], bid, 0.1);
}
// Manguito entre el caño y el codo.
const MANGUITO = 3.5;
{
  const F = G.frameAlong([CANO_PVC.x, CANO_PVC.y, CANO_PVC.hasta], [0, 0, 1]);
  put("atras", [CANO_PVC.x, CANO_PVC.y, CANO_PVC.hasta + MANGUITO / 2], S(G.disc(0, MANGUITO, CODO.r, F, P), { tone: "hi" }), [record(A.disc(F, 0, MANGUITO, CODO.r, { name: "pvc.manguito" }))], "pvc.manguito");
}
// Codo: arranca en el manguito y larga el vapor hacia el fondo.
tubo(
  "atras",
  "pvc.codo",
  G.fillet(
    [
      [CANO_PVC.x, CANO_PVC.y, CANO_PVC.hasta + MANGUITO],
      [CANO_PVC.x, CANO_PVC.y, CODO.z],
      CODO.boca,
    ],
    CODO.curva,
    10
  ),
  CODO.r,
  { ends: [true, false] }
);

// Zapatilla en el piso, al fondo en el medio.
const ZAPATILLA = { x: 58, y: 6, w: 18, d: 6, r: 1 };
{
  const top = 3;
  const tomas = [0, 1, 2].map((i) => [ZAPATILLA.x + 4 + i * 5, ZAPATILLA.y + 3] as [number, number]);
  put(
    "atras",
    [ZAPATILLA.x + ZAPATILLA.w / 2, ZAPATILLA.y + 3, 1.5],
    S(k.slabOf(ZAPATILLA, 0, top, P, 3, 0.4), { tone: "mid" }) +
      Ln(tomas.map(([x, y]) => k.ring(x, y, 1.2, top, P, 14)).join(""), { tone: "lo" }) +
      Dots(tomas.flatMap(([x, y]) => [at([x - 0.4, y, top]), at([x + 0.4, y, top])]), { size: 0.35, tone: "lo" }),
    [record(A.slab(ZAPATILLA, 0, top, { name: "zapatilla" }))],
    "zapatilla"
  );
}
const CABLE = 0.5;
// Cable del humidificador: sale por atras y va por el piso hasta la zapatilla.
tubo(
  "atras",
  "cable.humidificador",
  G.fillet(
    [
      [H.x + 15, H.y, 5],
      [H.x + 15, H.y - 4, 5],
      [H.x + 15, H.y - 9, 1],
      [66, 30, 1],
      [66, ZAPATILLA.y + ZAPATILLA.d, 1.5],
    ],
    6,
    10
  ),
  CABLE,
  { tone: "mid", limp: true }
);

// --- Turbina en linea --------------------------------------------------------

const T = TURBINA;
const TF = G.frameOf([T.x, T.boca, T.z], [0, -1, 0], [1, 0, 0], [0, 0, 1]);
const largoT = T.boca - T.salida;
const perfil: [number, number, number?][] = [
  [0, T.collarin],
  [5, T.collarin],
  [6, T.collarin + 1.5],
  [9, T.radio],
  [largoT - 9, T.radio],
  [largoT - 6, T.collarin + 1.5],
  [largoT - 5, T.collarin],
  [largoT, T.collarin],
];
aparato = "extraccion";
/** Palas del rotor vistas por la boca, en 36 angulos de un paso de pala (5 palas = 72°). */
export const ROTOR: string[] = Array.from({ length: 36 }, (_, i) =>
  G.spokesOf(TF, 1.6, 1.1, T.collarin - 0.9, 5, P, { phase: (i / 36) * ((Math.PI * 2) / 5), sweep: 0.55 })
);
{
  const id = "turbina.cuerpo";
  const cuerpo = G.solidOf(perfil, TF, P);
  const bandas = Ln([9.5, largoT - 9.5].map((s) => G.arcOf(TF, s, T.radio, P)).join(""), { tone: "faint" });
  // Boca: hueco oscuro, rotor (lo mueve live.tsx) y reja encima.
  const hueco = `<path class="fr-hueco" d="${G.circleOf(TF, 0, T.collarin - 0.5, P, 36)}"/>`;
  const reja = Ln(G.circleOf(TF, -0.05, T.collarin - 1.6, P, 36) + G.circleOf(TF, -0.05, T.collarin - 3, P, 28) + G.spokesOf(TF, -0.05, 0.6, T.collarin - 0.5, 6, P), { tone: "lo" });
  const cubo = `<path class="fr-cubo" d="${G.circleOf(TF, 1, 1.1, P, 16)}"/>`;
  const rotor = `<path class="iso-line fr-rotor" data-tone="mid" data-rotor d="${ROTOR[0]}"/>`;
  put("atras", [T.x, (T.boca + T.salida) / 2, T.z], S(cuerpo, { tone: "hi", inner: bandas }) + hueco + rotor + cubo + reja, [record(A.solid(TF, perfil, { name: id }))], id);

  // Cunas que la sostienen en el piso.
  for (const s of [12, largoT - 12]) {
    const y = T.boca - s;
    const plan = { x: T.x - 7, y: y - 1.5, w: 14, d: 3, r: 0.5 };
    const alto = T.z - T.radio;
    const cid = R.nameFor("turbina.cuna");
    put("atras", [T.x, y, alto / 2], S(k.slabOf(plan, 0, alto, P, 2, 0.3), { tone: "mid" }) + Dots(k.corners(plan, 1.2).map(([x, yy]) => at([x, yy, alto])), { size: 0.35 }), [record(A.slab(plan, 0, alto, { name: cid }))], cid, -0.1);
  }

  // Prensacable en el costado que da al pasillo.
  const GF = G.frameAlong([T.x - T.radio, T.boca - largoT / 2, T.z], [-1, 0, 0]);
  put("atras", [T.x - T.radio - 1, T.boca - largoT / 2, T.z], S(G.disc(-0.2, 2, 1.4, GF, P), { tone: "mid" }), [record(A.disc(GF, -0.2, 2, 1.4, { name: "turbina.prensacable", owner: id }))], "turbina.prensacable", 0.1);
}

// Conducto flexible de 4" que atraviesa el plastico del fondo con una abrazadera.
const conductoGap: [number, number] = [T.salida - 0.9, T.salida + 0.9];
const conducto = tubo(
  "atras",
  "conducto",
  [
    [T.x, T.salida, T.z],
    [T.x, T.afuera, T.z],
  ],
  T.collarin,
  { tone: "mid", gaps: [conductoGap], ends: [true, false], rings: { pitch: 1.6, tone: "lo" }, maxLength: 8 }
);
{
  const F = G.frameAlong([T.x, 0, T.z], [0, -1, 0]);
  put("atras", [T.x, 0, T.z], S(G.disc(-0.9, 0.9, T.collarin + 1, F, P), { tone: "mid" }), [record(A.disc(F, -0.9, 0.9, T.collarin + 1, { name: "conducto.abrazadera", owner: conducto }))], "conducto.abrazadera", 0.1);
}

// Regulador de velocidad en el piso, con su cable a la turbina y a la zapatilla.
const REGULADOR = { x: 84, y: 22, w: 8, d: 10, r: 1 };
{
  const alto = 5;
  const PF = G.frameAlong([REGULADOR.x + REGULADOR.w / 2, REGULADOR.y + REGULADOR.d / 2, alto], [0, 0, 1]);
  put(
    "atras",
    [REGULADOR.x + 4, REGULADOR.y + 5, alto / 2],
    S(k.slabOf(REGULADOR, 0, alto, P, 3, 0.4), { tone: "mid" }) + S(G.disc(0, 1.6, 2, PF, P), { tone: "hi" }) + Dots([at([REGULADOR.x + 4, REGULADOR.y + 3.6, alto + 1.6])], { size: 0.4, tone: "lo" }),
    [record(A.slab(REGULADOR, 0, alto, { name: "regulador" })), record(A.disc(PF, 0, 1.6, 2, { name: "regulador.perilla", owner: "regulador" }))],
    "regulador"
  );
}
aparato = null;
tubo(
  "atras",
  "cable.turbina",
  G.fillet(
    [
      [T.x - T.radio - 2, T.boca - largoT / 2, T.z],
      [REGULADOR.x + REGULADOR.w + 3, T.boca - largoT / 2, T.z],
      [REGULADOR.x + REGULADOR.w + 3, REGULADOR.y + 5, 2.5],
      [REGULADOR.x + REGULADOR.w, REGULADOR.y + 5, 2.5],
    ],
    3,
    10
  ),
  CABLE,
  { tone: "mid", limp: true }
);
tubo(
  "atras",
  "cable.regulador",
  G.fillet(
    [
      [REGULADOR.x, REGULADOR.y + 5, 1.5],
      [80, REGULADOR.y + 5, 1.5],
      [80, ZAPATILLA.y + 3, 1.5],
      [ZAPATILLA.x + ZAPATILLA.w, ZAPATILLA.y + 3, 1.5],
    ],
    5,
    10
  ),
  CABLE,
  { tone: "mid", limp: true }
);

// --- Sensor colgado de la cumbrera ----------------------------------------------

deAparato("sensor", () => {
  const plan = { x: SENSOR.x - SENSOR.w / 2, y: SENSOR.y - SENSOR.d / 2, w: SENSOR.w, d: SENSOR.d, r: 0.8 };
  const frente = plan.y + plan.d;
  const ranuras = [0, 1, 2, 3].map((i) => {
    const z = SENSOR.z0 + 2 + i * 1.8;
    return path([[plan.x + 1.2, frente, z], [plan.x + plan.w - 1.2, frente, z], [plan.x + plan.w - 1.2, frente, z + 0.7], [plan.x + 1.2, frente, z + 0.7]], true);
  });
  put("atras", [SENSOR.x, SENSOR.y, (SENSOR.z0 + SENSOR.z1) / 2], S(k.slabOf(plan, SENSOR.z0, SENSOR.z1 - SENSOR.z0, P, 3, 0.4), { tone: "hi" }) + Ln(ranuras.join(""), { tone: "lo" }), [record(A.slab(plan, SENSOR.z0, SENSOR.z1 - SENSOR.z0, { name: "sensor" }))], "sensor");
});
// Alambre rigido del que cuelga (toca el caño de la cumbrera por abajo).
tubo(
  "atras",
  "sensor.alambre",
  [
    [SENSOR.x, SENSOR.y, SENSOR.z1],
    [SENSOR.x, SENSOR.y, CUMBRERA - CANO],
  ],
  0.25,
  { tone: "mid" }
);

// --- Tachos con gírgolas -------------------------------------------------------------
// Uno por lugar. Los racimos salen por agujeros del lado que mira a la camara.

/** Racimos: angulo alrededor del balde (0 = +x), altura sobre la base y cuantos sombreros. */
const RACIMOS: [number, number, number][] = [
  [25, 14, 3],
  [80, 6, 2],
];
/**
 * Hongo de perfil: pie que sale del agujero y copa chata, como piezas
 * separadas (juntas, el relleno las une en un cono). El pie es largo para que
 * la copa, casi horizontal, no se meta en la pared del balde. A este tamaño
 * va sin sombreado suave.
 */
const PIE = { largo: 5.4, r: 0.6 };
const COPA: [number, number][] = [
  [PIE.largo, 1],
  [PIE.largo + 0.4, 2.4],
  [PIE.largo + 0.9, 2.9],
  [PIE.largo + 1.3, 2.3],
  [PIE.largo + 1.5, 0],
];
const radioTacho = (s: number) => TACHO.r0 + ((TACHO.r1 - TACHO.r0) * s) / TACHO.alto;
const rad = (g: number) => (g * Math.PI) / 180;

// La carpa de ejemplo no va llena: un tacho si y uno no, alternado entre estantes y niveles.
const orden = (eje: 0 | 1 | 2) => [...new Set(LUGARES.map((l) => l[eje]))].sort((a, b) => a - b);
const [XS, YS, ZS] = [orden(0), orden(1), orden(2)];
const TACHOS = LUGARES.filter(([x, y, z]) => (XS.indexOf(x) + YS.indexOf(y) + ZS.indexOf(z)) % 2 === 0);

TACHOS.forEach(([x, y, z], n) => {
  const id = R.nameFor("tacho");
  const F = G.frameAlong([x, y, z], [0, 0, 1]);
  const perfil: [number, number][] = [
    [0, TACHO.r0],
    [TACHO.alto - TACHO.labio * 2, radioTacho(TACHO.alto - TACHO.labio * 2)],
    [TACHO.alto - TACHO.labio * 2, TACHO.r1 + TACHO.labio],
    [TACHO.alto, TACHO.r1 + TACHO.labio],
  ];
  // Labio arriba, una nervadura y la tapa con su borde.
  const lineas = Ln([G.arcOf(F, 6, radioTacho(6), P)].join(""), { tone: "faint" });
  const tapa = Ln(G.circleOf(F, TACHO.alto, TACHO.r1 - 1.2, P, 40), { tone: "lo" });
  let svg = S(G.solidOf(perfil, F, P, { steps: 32 }), { tone: "mid", inner: lineas }) + tapa;
  // Cada tacho gira un poco su racimo para que no se vean todos iguales.
  const giro = ((n * 37) % 50) - 25;
  const shapes = [record(A.solid(F, perfil, { name: id }))];
  const hongos: { cerca: number; svg: string }[] = [];
  for (const [grados, s, cuantos] of RACIMOS) {
    for (let c = 0; c < cuantos; c++) {
      // Los hongos miran hacia arriba (asi se leen de perfil), abiertos en abanico.
      const a = rad(grados + giro + (c - (cuantos - 1) / 2) * 22);
      const alto = s + c * 2.2 - (cuantos - 1) * 1.1;
      const sube = rad(62 + c * 6);
      const escala = 1 - Math.abs(c - (cuantos - 1) / 2) * 0.25;
      const r = radioTacho(alto) - 0.3;
      const base: P3 = [x + Math.cos(a) * r, y + Math.sin(a) * r, z + alto];
      const dir: P3 = [Math.cos(a) * Math.cos(sube), Math.sin(a) * Math.cos(sube), Math.sin(sube)];
      const FS = G.frameAlong(base, dir);
      const largo = PIE.largo * escala;
      const copa = COPA.map(([q, w]): [number, number] => [q * escala, w * escala]);
      const hid = R.nameFor("tacho.hongo");
      // Con la camara a 45°, mas cerca = mayor x + y (y mas alto, a igual planta).
      hongos.push({ cerca: base[0] + base[1] + base[2] * 0.01, svg: S(G.disc(0, largo, PIE.r, FS, P, { steps: 10 }), { tone: "mid", crease: "none" }) + S(G.solidOf(copa, FS, P, { steps: 16 }), { tone: "hi", lit: true }) });
      shapes.push(record(A.disc(FS, 0, largo, PIE.r, { name: `${hid}.pie`, owner: id })), record(A.solid(FS, copa, { name: hid, owner: id })));
    }
  }
  svg += hongos
    .sort((m, q) => m.cerca - q.cerca)
    .map((h) => h.svg)
    .join("");
  put("atras", [x, y, z + TACHO.alto / 2], svg, shapes, id);
});

// --- Calefactor de aceite al frente del pasillo, junto a la puerta ----------------------

/** Siete aletas a lo largo de x, apoyadas en dos patas. */
const CAL = { x: 80, y: 176, d: 8, aletas: 7, paso: 3.2, ancho: 2.4, z0: 7, alto: 28 };
const aletaX = (i: number) => CAL.x + i * CAL.paso;
deAparato("calefactor", () => {
  for (let i = 0; i < CAL.aletas; i++) {
    const plan = { x: aletaX(i), y: CAL.y, w: CAL.ancho, d: CAL.d, r: 1.1 };
    const id = R.nameFor("calefactor.aleta");
    put("atras", [plan.x + plan.w / 2, CAL.y + CAL.d / 2, CAL.z0 + CAL.alto / 2], S(k.slabOf(plan, CAL.z0, CAL.alto, P, 4, 0.5), { tone: "hi" }), [record(A.slab(plan, CAL.z0, CAL.alto, { name: id }))], id);
  }
  // Cubos que unen las aletas abajo y arriba (por ahi circula el aceite).
  for (let i = 0; i + 1 < CAL.aletas; i++) {
    for (const z of [CAL.z0 + 3, CAL.z0 + CAL.alto - 3]) {
      const x0 = aletaX(i) + CAL.ancho;
      const F = G.frameAlong([x0, CAL.y + CAL.d / 2, z], [1, 0, 0]);
      const id = R.nameFor("calefactor.cubo");
      put("atras", [x0 + (CAL.paso - CAL.ancho) / 2, CAL.y + CAL.d / 2, z], S(G.disc(0, CAL.paso - CAL.ancho, 1.2, F, P, { steps: 12 }), { tone: "mid", crease: "none" }), [record(A.disc(F, 0, CAL.paso - CAL.ancho, 1.2, { name: id }))], id);
    }
  }
  // Patas: una barra en el piso y un poste hasta cada aleta de punta.
  for (const i of [0, CAL.aletas - 1]) {
    const cx = aletaX(i) + CAL.ancho / 2;
    const barra = { x: cx - 1.4, y: CAL.y - 4, w: 2.8, d: CAL.d + 8, r: 0.8 };
    const pid = R.nameFor("calefactor.pata");
    put("atras", [cx, CAL.y + CAL.d / 2, 1], S(k.slabOf(barra, 0, 2, P, 3, 0.4), { tone: "mid" }), [record(A.slab(barra, 0, 2, { name: pid }))], pid, -0.1);
    const F = G.frameAlong([cx, CAL.y + CAL.d / 2, 2], [0, 0, 1]);
    const sid = R.nameFor("calefactor.poste");
    put("atras", [cx, CAL.y + CAL.d / 2, (2 + CAL.z0) / 2], S(G.disc(0, CAL.z0 - 2, 1, F, P, { steps: 12 }), { tone: "mid", crease: "none" }), [record(A.disc(F, 0, CAL.z0 - 2, 1, { name: sid, owner: pid }))], sid);
  }
  // Perilla del termostato en la cara de la ultima aleta que da a la camara.
  const ult = aletaX(CAL.aletas - 1) + CAL.ancho;
  const KF = G.frameAlong([ult, CAL.y + CAL.d / 2, CAL.z0 + CAL.alto - 6], [1, 0, 0]);
  put("atras", [ult + 0.8, CAL.y + CAL.d / 2, CAL.z0 + CAL.alto - 6], S(G.disc(0, 1.6, 2, KF, P), { tone: "mid" }) + Ln(G.ribsOf(KF, 0.2, 1.4, 2, 12, P).toString(), { tone: "faint" }), [record(A.disc(KF, 0, 1.6, 2, { name: "calefactor.perilla" }))], "calefactor.perilla", 0.1);
});

// --- Riego: manguera sobre el estante de arriba a la derecha --------------------------

/** La manguera va apenas sobre la malla, sujeta con un precinto a cada travesaño. */
const RIEGO = { x: ANCHO - 5, r: 0.7, z: ESTANTES.derecha.niveles[1] + CANO + 0.4 + 0.7 + 0.5 };
/** Goteros a la altura de cada tacho del estante. */
const GOTEROS = TACHOS.filter(([x, , z]) => x > MEDIO_X && z > 60).map(([, y]) => y);
deAparato("riego", () => {
  tubo(
    "atras",
    "riego.manguera",
    G.fillet(
      [
        [ANCHO + 12, 6, RIEGO.z],
        [RIEGO.x, 6, RIEGO.z],
        [RIEGO.x, FONDO - 6, RIEGO.z],
      ],
      4,
      10
    ),
    RIEGO.r,
    { tone: "mid", ends: [false, false] }
  );
  // Precintos: del travesaño del estante a la manguera.
  for (const y of ARCOS.filter((a) => a > 6 && a < FONDO - 6)) {
    const z0 = ESTANTES.derecha.niveles[1] + CANO;
    const plan = { x: RIEGO.x - 0.6, y: y - 0.5, w: 1.2, d: 1, r: 0.2 };
    const id = R.nameFor("riego.precinto");
    put("atras", [RIEGO.x, y, z0 + 0.6], S(k.slabOf(plan, z0, RIEGO.z - RIEGO.r - z0 + 0.05, P, 1, 0.1), { tone: "mid" }), [record(A.slab(plan, z0, RIEGO.z - RIEGO.r - z0 + 0.05, { name: id, owner: "riego.manguera" }))], id, 0.1);
  }
  for (const y of GOTEROS) {
    const F = G.frameAlong([RIEGO.x, y, RIEGO.z + RIEGO.r - 0.1], [0, 0, 1]);
    const id = R.nameFor("riego.gotero");
    put("atras", [RIEGO.x, y, RIEGO.z + RIEGO.r + 0.6], S(G.disc(0, 1.4, 0.9, F, P, { steps: 12 }), { tone: "hi" }), [record(A.disc(F, 0, 1.4, 0.9, { name: id, owner: "riego.manguera" }))], id, 0.1);
  }
});

// --- Luces LED colgadas de los arcos, una sobre cada estante ---------------------------

const LUZ = { w: 4, y0: 50, d: 95, z: 134, alto: 2.2 };
/** Gancho: una bolita tangente por debajo al caño del arco (que sube del alero a la cumbrera). */
const pendiente = (CUMBRERA - ALERO) / MEDIO_X;
const GANCHO = 0.6;
const gancho = (x: number) => ALERO + Math.min(x, ANCHO - x) * pendiente - (CANO + GANCHO) * Math.sqrt(1 + pendiente ** 2);
deAparato("luz", () => {
  for (const cx of [ESTANTES.izquierda.x1 / 2, (ESTANTES.derecha.x0 + ANCHO) / 2]) {
    const plan = { x: cx - LUZ.w / 2, y: LUZ.y0, w: LUZ.w, d: LUZ.d, r: 0.8 };
    const id = R.nameFor("luz.barra");
    const difusor = Ln(k.planOutline(k.insetPlan(plan, 0.9), LUZ.z + LUZ.alto, P, 0.4), { tone: "faint" });
    put("atras", [cx, LUZ.y0 + LUZ.d / 2, LUZ.z + LUZ.alto / 2], S(k.slabOf(plan, LUZ.z, LUZ.alto, P, 2, 0.4), { tone: "hi", inner: difusor }), [record(A.slab(plan, LUZ.z, LUZ.alto, { name: id }))], id);
    for (const y of ARCOS.filter((a) => a > LUZ.y0 && a < LUZ.y0 + LUZ.d)) {
      const g: P3 = [cx, y, gancho(cx)];
      const gid = R.nameFor("luz.gancho");
      put("atras", g, S(G.sphereOf(g, GANCHO, P, { steps: 16 }), { tone: "mid" }), [record(A.ball(g, GANCHO, { name: gid }))], gid);
      tubo("atras", "luz.colgante", [[cx, y, LUZ.z + LUZ.alto], [cx, y, g[2] - GANCHO]], 0.25, { tone: "mid" });
    }
  }
});

// --- Controlador debajo del estante izquierdo, adelante, con su cable a la zapatilla ---

const CTRL = { x: 26, y: 180, w: 16, d: 7, r: 1, alto: 20 };
deAparato("controlador", () => {
  const frente = CTRL.y + CTRL.d;
  const pantalla = path([[CTRL.x + 3, frente, 9], [CTRL.x + 3, frente, 16], [CTRL.x + 13, frente, 16], [CTRL.x + 13, frente, 9]], true);
  put(
    "atras",
    [CTRL.x + CTRL.w / 2, CTRL.y + CTRL.d / 2, CTRL.alto / 2],
    S(k.slabOf(CTRL, 0, CTRL.alto, P, 4, 0.6), { tone: "hi", inner: Ln(k.sideSeam(CTRL, CTRL.alto - 3, P, 4), { tone: "faint" }) }) +
      `<path class="fl-pantalla" d="${pantalla}"/>` +
      Ln(pantalla, { tone: "lo" }) +
      `<circle class="fl-led" cx="${at([CTRL.x + 3.5, frente, 5])[0].toFixed(1)}" cy="${at([CTRL.x + 3.5, frente, 5])[1].toFixed(1)}" r="1"/>` +
      Dots(k.corners(CTRL, 1.4).map(([x, y]) => at([x, y, CTRL.alto])), { size: 0.35 }),
    [record(A.slab(CTRL, 0, CTRL.alto, { name: "controlador" }))],
    "controlador"
  );
});
tubo(
  "atras",
  "cable.controlador",
  G.fillet(
    [
      // Sale por atras, baja al piso y va bajo el estante hasta pasar por encima del riel.
      [34, CTRL.y, 3],
      [34, CTRL.y - 5, 3],
      [34, CTRL.y - 10, 1],
      [34, 12, 1],
      [38, 9, 1],
      [42, 9, 4.5],
      [48, 9, 4.5],
      [52, 9, 1.5],
      [ZAPATILLA.x, 9, 1.5],
    ],
    3,
    10
  ),
  CABLE,
  { tone: "mid", limp: true }
);

// --- Piso, plastico y armado de capas --------------------------------------------------

A.settle(R, P);
type Item = { key: number; svg: string; capa: Capa };
const items = (R.items as Item[]).slice().sort((a, b) => a.key - b.key);

const film = (puntos: P3[]) => `<path class="fr-plastico" d="${path(puntos, true)}"/>`;
const o = PLASTICO;
const PANELES = {
  fondo: [[-o, -o, 0], [ANCHO + o, -o, 0], [ANCHO + o, -o, ALERO], [MEDIO_X, -o, CUMBRERA + o], [-o, -o, ALERO]] as P3[],
  izquierda: [[-o, -o, 0], [-o, FONDO + o, 0], [-o, FONDO + o, ALERO], [-o, -o, ALERO]] as P3[],
  techoIzquierdo: [[-o, -o, ALERO], [-o, FONDO + o, ALERO], [MEDIO_X, FONDO + o, CUMBRERA + o], [MEDIO_X, -o, CUMBRERA + o]] as P3[],
  frente: [[-o, FONDO + o, 0], [ANCHO + o, FONDO + o, 0], [ANCHO + o, FONDO + o, ALERO], [MEDIO_X, FONDO + o, CUMBRERA + o], [-o, FONDO + o, ALERO]] as P3[],
  derecha: [[ANCHO + o, -o, 0], [ANCHO + o, FONDO + o, 0], [ANCHO + o, FONDO + o, ALERO], [ANCHO + o, -o, ALERO]] as P3[],
  techoDerecho: [[ANCHO + o, -o, ALERO], [ANCHO + o, FONDO + o, ALERO], [MEDIO_X, FONDO + o, CUMBRERA + o], [MEDIO_X, -o, CUMBRERA + o]] as P3[],
};
// Puerta con cierre en el frente: una U invertida con el tirador.
const yF = FONDO + o;
const puerta = path([[46, yF, 0], [46, yF, 138], [97, yF, 138], [97, yF, 0]]);
const tirador = at([97, yF, 96]);

const base = { x: BASE.x, y: BASE.y, w: BASE.w, d: BASE.d, r: BASE.r };
record(A.box([BASE.x, BASE.y, -BASE_ALTO], [BASE.x + BASE.w, BASE.y + BASE.d, 0], { name: "stand.piso", ground: true }));
const placa = { x: BASE.x + BASE.w - 46, y: BASE.y + BASE.d - 13, w: 34, d: 8, r: 1 };
const piso =
  `<path class="iso-halo" d="${k.haloOf(base, -BASE_ALTO, BASE_ALTO, P)}"/>` +
  S(k.slabOf(base, -BASE_ALTO, BASE_ALTO, P, 8, 1.2), { tone: "lo" }) +
  Ln(k.planOutline(k.insetPlan(base, 5), 0, P), { tone: "faint" }) +
  Dots(k.corners(base, 10).map(([x, y]) => at([x, y, 0])), { size: 0.5 }) +
  S(k.slabOf(placa, 0, 0.6, P, 3), { tone: "lo", crease: "none" }) +
  k.faceTextSvg(k.topMatrix([placa.x + 3, placa.y + 5.2], 0.6, P), "KALLAMPA", { size: 3.2, tone: "lo" }) +
  Dots([at([placa.x + 1.5, placa.y + 4, 0.6]), at([placa.x + placa.w - 1.5, placa.y + 4, 0.6])], { size: 0.35 });

export const ATRAS =
  piso +
  film(PANELES.fondo) +
  film(PANELES.izquierda) +
  film(PANELES.techoIzquierdo) +
  items
    .filter((i) => i.capa === "atras")
    .map((i) => i.svg)
    .join("");

export const ADELANTE =
  items
    .filter((i) => i.capa === "adelante")
    .map((i) => i.svg)
    .join("") +
  film(PANELES.techoDerecho) +
  film(PANELES.derecha) +
  film(PANELES.frente) +
  Ln(puerta, { tone: "lo" }) +
  Dots([tirador], { size: 0.8, tone: "mid" });

// Efectos (solo SVG, la landing no usa WebGL). Aire y calor: rafagas, un solo trazo
// corto que recorre cada linea de punta a punta (pathLength 100), asi entra y sale
// sin cortarse. Humedad: gotitas que derivan sobre una bruma difusa. El ritmo de cada
// linea (--i) lo desfasa figura.css para que no avancen todas juntas.
const N = 20;
const trazo = (clase: string, i: number, desde: P3, hacia: (s: number) => P3, largo: number) =>
  `<path class="iso-line ${clase}" pathLength="100" style="--i:${i}" d="${path(Array.from({ length: N + 1 }, (_, n) => G.add3(desde, hacia((n / N) * largo))))}"/>`;
const ola = (s: number, paso: number, fase: number) => Math.sin(s / paso + fase);

const niebla = [-2.4, -0.8, 0.8, 2.4].map((dx, i) => (s: number): P3 => [dx * (1 + s / 14) + ola(s, 7, i) * 1.4, -s, -0.005 * s * s - i * 0.6 + ola(s, 9, i * 2) * 0.8]);
export const EFECTOS =
  `<defs><filter id="fl-difuso" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>` +
  `<g class="fl-fx" data-fx="humidificador">` +
  niebla.map((f, i) => trazo("fl-bruma", i, CODO.boca, f, 38 + i * 5)).join("") +
  niebla.map((f, i) => trazo("fl-gota", i, CODO.boca, f, 42 + i * 6)).join("") +
  `</g><g class="fl-fx" data-fx="extraccion">` +
  // Entra por la toma (cinco hilos que convergen) y sale afuera abriendose en abanico.
  [-15, -10, -5, 0, 5, 10, 15]
    .map((dx, i) => trazo("fl-aire", i, [T.x + dx * 1.5, T.boca + 36, T.z + 3 + (i % 3) * 3], (s) => {
      const u = s / 36;
      return [-dx * 1.5 * u + ola(s, 6, i) * (1 - u) * 1.6, -s, -(3 + (i % 3) * 3) * u];
    }, 36))
    .join("") +
  [-8, -4.8, -1.6, 1.6, 4.8, 8]
    .map((dx, i) => trazo("fl-aire", i + 7, [T.x, T.afuera - 0.5, T.z], (s) => [dx * (s / 26) + ola(s, 5, i) * (s / 40), -s, ola(s, 7, i * 1.7) * (s / 30)], 48))
    .join("") +
  `</g><g class="fl-fx" data-fx="calefactor">` +
  // Aire caliente: sube de entre las aletas en volutas que se abren con la altura.
  [0.3, 1, 1.7, 2.4, 3.1, 3.8, 4.5, 5.2, 5.9]
    .map((a, i) => trazo("fl-calor", i, [aletaX(a) + CAL.ancho / 2, CAL.y + CAL.d / 2, CAL.z0 + CAL.alto + 0.8], (s) => [ola(s, 4.5, i * 1.3) * (0.6 + s / 16), ola(s, 6, i) * (s / 22), s], 30 + (i % 3) * 5))
    .join("") +
  `</g><g class="fl-fx" data-fx="riego">` +
  GOTEROS.map((y) => Ln(path([[RIEGO.x, y, RIEGO.z + RIEGO.r + 1.4], [RIEGO.x - 6, y, RIEGO.z + 3], [RIEGO.x - 12, y, RIEGO.z + 1.5]]), { tone: "mid", flow: true, free: "end" })).join("") +
  `</g>`;

export { WIDTH, HEIGHT, R as RECORDER };

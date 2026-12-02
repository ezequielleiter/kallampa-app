import "server-only";
import { ADELANTE, ATRAS, EFECTOS, HEIGHT, ROTOR, WIDTH } from "./geometry";

/** Arte estatico del invernadero de la landing: se arma en el servidor y viaja como markup. */
export interface ArteLanding {
  width: number;
  height: number;
  atras: string;
  adelante: string;
  efectos: string;
  rotor: string[];
}

export const ARTE_LANDING: ArteLanding = { width: WIDTH, height: HEIGHT, atras: ATRAS, adelante: ADELANTE, efectos: EFECTOS, rotor: ROTOR };

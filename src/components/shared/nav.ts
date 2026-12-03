import {
  PlantIcon,
  FlaskIcon,
  ThermometerSimpleIcon,
  CalendarBlankIcon,
  TreeStructureIcon,
  NoteIcon,
  BarcodeIcon,
  PackageIcon,
  ChartBarIcon,
  StorefrontIcon,
  WrenchIcon,
  GaugeIcon,
  HouseIcon,
  SunHorizonIcon,
  type Icon,
} from "@phosphor-icons/react";

export type NavLink = { href: string; key: NavKey; icon: Icon };

// Primera pagina despues del login; va arriba de los grupos, sin titulo.
export const NAV_INICIO: NavLink = { href: "/inicio", key: "inicio", icon: HouseIcon };

// Secciones del panel en el orden del cultivo: produccion (agenda, lotes,
// clonaciones y su trazabilidad), invernaderos, negocio y recursos. Iconos segun
// el DS (kallampa-ds/README.md, ICONOGRAPHY). Las claves son las de `nav.*` y
// `nav.grupos.*`.
export const NAV_GROUPS: {
  key: "produccion" | "invernaderos" | "negocio" | "recursos";
  links: NavLink[];
}[] = [
  {
    key: "produccion",
    links: [
      { href: "/hoy", key: "hoy", icon: SunHorizonIcon },
      { href: "/calendario", key: "calendario", icon: CalendarBlankIcon },
      { href: "/lotes", key: "produccion", icon: PlantIcon },
      { href: "/clonacion", key: "micelio", icon: FlaskIcon },
      { href: "/trazabilidad", key: "trazabilidad", icon: TreeStructureIcon },
    ],
  },
  {
    key: "invernaderos",
    links: [
      { href: "/invernaderos", key: "invernaderos", icon: ThermometerSimpleIcon },
      { href: "/monitoreo", key: "monitoreo", icon: GaugeIcon },
    ],
  },
  {
    key: "negocio",
    links: [
      { href: "/ventas", key: "ventas", icon: StorefrontIcon },
      { href: "/estadisticas", key: "estadisticas", icon: ChartBarIcon },
    ],
  },
  {
    key: "recursos",
    links: [
      { href: "/inventario", key: "catalogos", icon: PackageIcon },
      { href: "/herramientas", key: "herramientas", icon: WrenchIcon },
      { href: "/notas", key: "notas", icon: NoteIcon },
    ],
  },
];

// /identificador no va en la sidebar: la busqueda por N° de guia de la topbar
// hace lo mismo. Sigue en la lista para que la pagina tenga su breadcrumb.
export const NAV_LINKS: NavLink[] = [
  NAV_INICIO,
  ...NAV_GROUPS.flatMap((g) => g.links),
  { href: "/identificador", key: "frascos", icon: BarcodeIcon },
];

export type NavKey =
  | "inicio"
  | "hoy"
  | "produccion"
  | "micelio"
  | "invernaderos"
  | "calendario"
  | "trazabilidad"
  | "notas"
  | "frascos"
  | "catalogos"
  | "ventas"
  | "estadisticas"
  | "herramientas"
  | "monitoreo";

export function navLinkForPath(pathname: string | null) {
  if (!pathname) return undefined;
  return NAV_LINKS.find((l) => pathname.startsWith(l.href));
}

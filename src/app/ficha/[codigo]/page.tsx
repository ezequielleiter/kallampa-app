"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import {
  ArrowRightIcon,
  CameraIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageContainer } from "@/components/kallampa/PageHeader";
import { ProgressDays } from "@/components/kallampa/ProgressDays";
import { StatusTag, type StatusKind } from "@/components/kallampa/StatusTag";
import { useFormat } from "@/components/kallampa/useFormat";
import { useBreadcrumbs } from "@/components/shared/Breadcrumbs";
import { QrScannerDialog } from "@/components/shared/QrScannerDialog";
import { apiFetch } from "@/lib/api-client";
import { partesCodigo, urlEtiqueta } from "@/lib/etiqueta-codigo";
import "./ficha.css";

type Pieza =
  "jar" | "recipiente" | "placa" | "frascoLiquido" | "lote" | "clonacion";
type Enlace = { tipo: Pieza; codigo: string; estado?: string; href: string };
type Etiqueta = {
  tipo: "jar" | "recipiente" | "placa" | "frascoLiquido";
  codigo: string;
  estado: string;
  padre: { _id: string; numeroLote: string } | null;
  fungus: { nombre: string } | null;
  href: string | null;
  ficha: {
    fecha?: string | null;
    diasEsperados?: number | null;
    grano?: string | null;
    sustrato?: string | null;
    pesoKg?: number;
    camara?: string | null;
    oleadas?: number;
    cosechadoKg?: number;
    origen: Enlace[];
    derivados: Enlace[];
  };
};

const DIA = 86_400_000;
// Mismo calculo que el resto de la app: dias corridos desde la fecha de inicio.
const diasDesde = (fecha: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / DIA));

/** Ficha de una pieza (frasco, recipiente, placa) a la que se llega con el lector de QR de la app. */
export default function FichaPage() {
  const { codigo } = useParams<{ codigo: string }>();
  // key: al escanear otra pieza desde la ficha, arranca de cero.
  return <Ficha key={codigo} codigo={decodeURIComponent(codigo)} />;
}

function Ficha({ codigo }: { codigo: string }) {
  const t = useTranslations("pages.ficha");
  const [etq, setEtq] = useState<Etiqueta | null>(null);
  const [noEncontrada, setNoEncontrada] = useState(false);
  const [qr, setQr] = useState("");
  const [lectorOpen, setLectorOpen] = useState(false);
  useBreadcrumbs([{ label: t("crumb") }, { label: codigo }]);

  useEffect(() => {
    apiFetch<Etiqueta>(
      `/api/etiquetas?codigo=${encodeURIComponent(codigo)}`,
    ).then(setEtq, () => setNoEncontrada(true));
    QRCode.toString(urlEtiqueta(window.location.origin, codigo), {
      type: "svg",
      margin: 0,
      errorCorrectionLevel: "Q",
    }).then(setQr);
  }, [codigo]);

  const lector = (
    <QrScannerDialog open={lectorOpen} onOpenChange={setLectorOpen} />
  );
  const escanearOtra = (
    <Button variant="outline" onClick={() => setLectorOpen(true)}>
      <CameraIcon /> {t("escanearOtra")}
    </Button>
  );

  if (noEncontrada) {
    return (
      <PageContainer>
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="m-0 flex items-center gap-2 text-danger-text">
            <WarningCircleIcon className="size-4 shrink-0" />
            {t("noEncontrada", { codigo })}
          </p>
          {escanearOtra}
        </div>
        {lector}
      </PageContainer>
    );
  }

  const [lote, pieza] = partesCodigo(codigo);

  return (
    <PageContainer className="ficha">
      {/* La etiqueta que se acaba de escanear, tal como esta pegada en la pieza. */}
      <div className="ficha-marco">
        <figure
          className="ficha-etiqueta"
          aria-label={t("etiqueta", { codigo })}
        >
          <div className="ficha-qr" dangerouslySetInnerHTML={{ __html: qr }} />
          <figcaption className="ficha-codigo">
            <span className="ficha-lote">{lote}</span>
            <span className="ficha-pieza">{pieza}</span>
          </figcaption>
        </figure>
      </div>

      {!etq ? <EmptyState>{t("buscando")}</EmptyState> : <Detalle etq={etq} />}

      <div className="ficha-acciones">
        {etq?.href && etq.padre && (
          <Button render={<Link href={etq.href} />}>
            {t(
              etq.tipo === "jar" || etq.tipo === "recipiente"
                ? "verLote"
                : "verClonacion",
              { lote: etq.padre.numeroLote },
            )}
            <ArrowRightIcon />
          </Button>
        )}
        {escanearOtra}
      </div>
      {lector}
    </PageContainer>
  );
}

function Detalle({ etq }: { etq: Etiqueta }) {
  const t = useTranslations("pages.ficha");
  const f = useFormat();
  const { ficha } = etq;
  const dias = ficha.fecha ? diasDesde(ficha.fecha) : null;
  const total = ficha.diasEsperados ?? null;
  const enCurso = ["incubando", "colonizando", "fructificando"].includes(
    etq.estado,
  );

  // Solo lo que esta pieza tiene: cada fila aparece si hay dato.
  const filas: [string, React.ReactNode][] = [];
  if (enCurso && dias !== null && total)
    filas.push([
      t("dias"),
      <ProgressDays
        key="dias"
        value={dias}
        total={total}
        estado={etq.estado}
        late={dias > total}
        width={160}
      />,
    ]);
  if (ficha.fecha) filas.push([t(`fecha.${etq.tipo}`), f.fecha(ficha.fecha)]);
  if (ficha.grano) filas.push([t("grano"), ficha.grano]);
  if (ficha.sustrato)
    filas.push([t("sustrato"), `${ficha.sustrato}, ${f.kg(ficha.pesoKg)}`]);
  if (etq.tipo === "recipiente")
    filas.push([t("camara"), ficha.camara ?? t("sinCamara")]);
  if (ficha.oleadas)
    filas.push([
      t("cosecha"),
      t("cosechaValor", {
        kg: f.kg(ficha.cosechadoKg),
        oleadas: ficha.oleadas,
      }),
    ]);

  return (
    <section className="ficha-detalle" aria-labelledby="ficha-titulo">
      <div className="ficha-cabeza">
        <h1
          id="ficha-titulo"
          className="m-0 text-[22px] leading-tight font-bold"
        >
          {t(`tipo.${etq.tipo}`)}
          {etq.fungus && (
            <span className="font-normal text-text-muted">
              {" "}
              {t("de", { hongo: etq.fungus.nombre })}
            </span>
          )}
        </h1>
        <StatusTag kind={etq.tipo as StatusKind} estado={etq.estado} />
      </div>

      {filas.length > 0 && (
        <dl className="ficha-datos">
          {filas.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <Enlaces titulo={t("origen")} items={ficha.origen} />
      <Enlaces
        titulo={t(`derivados.${etq.tipo}`)}
        items={ficha.derivados}
        vacio={etq.tipo === "recipiente" ? undefined : t("sinDerivados")}
      />
    </section>
  );
}

function Enlaces({
  titulo,
  items,
  vacio,
}: {
  titulo: string;
  items: Enlace[];
  vacio?: string;
}) {
  const t = useTranslations("pages.ficha");
  if (!items.length && !vacio) return null;
  return (
    <div className="ficha-enlaces">
      <h2 className="m-0 text-[13px] font-semibold text-text-muted">
        {titulo}
      </h2>
      {items.length ? (
        <ul>
          {items.map((e) => (
            <li key={`${e.tipo}-${e.codigo}`}>
              <Link href={e.href} className="ficha-enlace">
                <span className="sr-only">{t(`tipo.${e.tipo}`)} </span>
                <span className="tabular-nums">{e.codigo}</span>
                {e.estado && (
                  <StatusTag kind={e.tipo as StatusKind} estado={e.estado} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-[13.5px] text-text-muted">{vacio}</p>
      )}
    </div>
  );
}

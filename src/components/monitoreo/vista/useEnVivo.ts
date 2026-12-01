"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { parseSensors, type SensorsVivo } from "@/lib/monitoreo/vivo";

/** `sensors` null si el equipo esta offline; `at` = ultimo estado recibido (epoch ms). */
export type Vivo = { sensors: SensorsVivo | null; at: number | null };
/** sin_config = falta cargar el broker en Configuracion. */
export type EstadoMqtt = "sin_config" | "conectando" | "conectado" | "error";

type MqttConfig = { host: string; port: number; username: string; password: string };

/**
 * Suscribe a `kallampa/+/#` en el broker MQTT de la cuenta (WebSocket TLS) y
 * devuelve el ultimo `estado` de cada equipo por su id (6 hex de la MAC, el
 * mismo `influxId`). `estado` es retenido: llega enseguida al suscribirse.
 */
export function useEnVivo() {
  const [estado, setEstado] = useState<EstadoMqtt>("conectando");
  const [vivo, setVivo] = useState<Record<string, Vivo>>({});

  useEffect(() => {
    let cerrar = () => {};
    let cancelado = false;
    (async () => {
      const cfg = await apiFetch<MqttConfig>("/api/auth/mqtt").catch(() => null);
      if (cancelado) return;
      if (!cfg?.host) return setEstado(cfg ? "sin_config" : "error");
      const { connect } = await import("mqtt");
      if (cancelado) return;
      const c = connect(`wss://${cfg.host}:${cfg.port}/mqtt`, {
        username: cfg.username,
        password: cfg.password,
        reconnectPeriod: 5000,
      });
      cerrar = () => c.end(true);
      // Los retenidos llegan en cualquier orden: un `estado` viejo despues de `online=0` no es vivo.
      const offline = new Set<string>();
      c.on("connect", () => {
        setEstado("conectado");
        c.subscribe("kallampa/+/#");
      });
      c.on("error", () => setEstado("error"));
      c.on("offline", () => setEstado("error"));
      c.on("message", (topic, payload) => {
        const [, id, tipo] = topic.split("/");
        if (!id) return;
        const texto = payload.toString();
        if (tipo === "online") {
          if (texto !== "0") return void offline.delete(id);
          offline.add(id);
          setVivo((p) => ({ ...p, [id]: { sensors: null, at: p[id]?.at ?? null } }));
        } else if (tipo === "estado" && !offline.has(id)) {
          let sensors: SensorsVivo | null = null;
          try {
            sensors = parseSensors(JSON.parse(texto)?.sensores);
          } catch {}
          if (sensors) setVivo((p) => ({ ...p, [id]: { sensors, at: Date.now() } }));
        }
      });
    })();
    return () => {
      cancelado = true;
      cerrar();
    };
  }, []);

  return { estado, vivo };
}

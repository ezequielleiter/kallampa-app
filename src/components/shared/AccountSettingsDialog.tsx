"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/kallampa/Field";
import { SegmentedControl } from "@/components/kallampa/SegmentedControl";
import { useAppLocale } from "@/components/shared/LocaleProvider";
import type { Locale } from "@/i18n/messages";

interface AccountSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Panel de configuraciones de cuenta: idioma y broker MQTT del monitoreo en vivo.
export function AccountSettingsDialog({ open, onOpenChange }: AccountSettingsDialogProps) {
  const t = useTranslations("components.accountSettingsDialog");
  const tCommon = useTranslations("common");
  const { locale, setLocale } = useAppLocale();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <Field label={tCommon("language")}>
          <SegmentedControl<Locale>
            aria-label={tCommon("language")}
            value={locale}
            onChange={setLocale}
            options={[
              { value: "es", label: "Español" },
              { value: "en", label: "English" },
            ]}
          />
        </Field>
        {open && <MqttSettings />}
      </DialogContent>
    </Dialog>
  );
}

type Mqtt = { host: string; port: number; username: string; password: string };

// Broker MQTT (p. ej. HiveMQ Cloud) del que el navegador lee los equipos en vivo.
function MqttSettings() {
  const t = useTranslations("components.accountSettingsDialog.mqtt");
  const [form, setForm] = useState({ host: "", port: "8884", username: "", password: "" });
  const [hayPassword, setHayPassword] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    apiFetch<Mqtt>("/api/auth/mqtt").then(
      (m) => {
        setForm({ host: m.host, port: String(m.port), username: m.username, password: "" });
        setHayPassword(!!m.password);
      },
      () => {}
    );
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const m = await apiFetch<Mqtt>("/api/auth/mqtt", { method: "PUT", body: JSON.stringify(form) });
      setForm((f) => ({ ...f, host: m.host, port: String(m.port), password: "" }));
      setHayPassword(!!m.password);
      toast.success(t("guardado"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("error"));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="flex flex-col gap-3 border-t border-divider pt-4" onSubmit={guardar} noValidate>
      <h3 className="m-0 text-sm font-medium">{t("titulo")}</h3>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label={t("servidor")} htmlFor="mqtt-host" hint={t("servidorAyuda")}>
          <Input id="mqtt-host" value={form.host} onChange={set("host")} placeholder="abc123.s1.eu.hivemq.cloud" autoComplete="off" />
        </Field>
        <Field label={t("puerto")} htmlFor="mqtt-port">
          <Input id="mqtt-port" inputMode="numeric" value={form.port} onChange={set("port")} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("usuario")} htmlFor="mqtt-user">
          <Input id="mqtt-user" value={form.username} onChange={set("username")} autoComplete="off" />
        </Field>
        <Field label={t("password")} htmlFor="mqtt-pass" hint={hayPassword ? t("passwordGuardada") : undefined}>
          <Input id="mqtt-pass" type="password" value={form.password} onChange={set("password")} autoComplete="new-password" />
        </Field>
      </div>
      <Button type="submit" size="sm" className="self-end" disabled={guardando}>
        {t("guardar")}
      </Button>
    </form>
  );
}

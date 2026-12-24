"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { saveConfigRow } from "@/server/actions/admin";

type V = string | number | boolean | null;

export function ConfigRow({ table, id, fields, values }: { table: string; id: string | null; fields: string[]; values: Record<string, unknown> }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const [state, setState] = useState<Record<string, V>>(values as Record<string, V>);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="grid gap-2 rounded-xl border-2 border-line p-3 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveConfigRow({ table, id, values: state });
        setMsg(r.ok ? "✓" : tc("error"));
        if (r.ok) router.refresh();
      });
    }}>
      {id ? null : <p className="font-extrabold sm:col-span-2">+ {t("editRow")}</p>}
      {fields.map((f) => {
        const v = state[f];
        const fid = `${id ?? "new"}-${f}`;
        if (typeof v === "boolean" || f === "needs_verification" || f === "applies_in_phase1") {
          return (
            <label key={f} htmlFor={fid} className="flex min-h-11 items-center gap-2 text-sm">
              <input id={fid} type="checkbox" checked={Boolean(v)} onChange={(e) => setState((s) => ({ ...s, [f]: e.target.checked }))} className="size-5" />
              {f}
            </label>
          );
        }
        return (
          <label key={f} htmlFor={fid} className="flex flex-col gap-1 text-sm font-extrabold">
            {f}
            <Input id={fid} value={v === null || v === undefined ? "" : String(v)} onChange={(e) => setState((s) => ({ ...s, [f]: e.target.value === "" ? null : e.target.value }))} />
          </label>
        );
      })}
      <div className="flex items-center gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={pending}>{t("saveRow")}</Button>
        {msg ? <Alert tone={msg === "✓" ? "ok" : "warn"} className="py-1">{msg}</Alert> : null}
      </div>
    </form>
  );
}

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
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="ask grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveConfigRow({ table, id, values: state });
        setMsg({ ok: r.ok, text: r.ok ? tc("saved") : tc("error") });
        if (r.ok) router.refresh();
      });
    }}>
      {id ? null : <h2 className="head col-span-full">{t("newRow")}</h2>}
      {fields.map((f) => {
        const v = state[f];
        const fid = `${id ?? "new"}-${f}`;
        if (typeof v === "boolean" || f === "needs_verification" || f === "applies_in_phase1") {
          return (
            <label key={f} htmlFor={fid} className="flex min-h-11 items-center gap-3 self-end">
              <input id={fid} type="checkbox" checked={Boolean(v)} onChange={(e) => setState((s) => ({ ...s, [f]: e.target.checked }))} className="tick" />
              {f.replaceAll("_", " ")}
            </label>
          );
        }
        return (
          <label key={f} htmlFor={fid} className="flex min-w-0 flex-col gap-1 font-bold">
            {f.replaceAll("_", " ")}
            <Input id={fid} value={v === null || v === undefined ? "" : String(v)} onChange={(e) => setState((s) => ({ ...s, [f]: e.target.value === "" ? null : e.target.value }))} />
          </label>
        );
      })}
      <div className="acts col-span-full">
        <Button type="submit" disabled={pending}>{t("saveRow")}</Button>
        {msg ? <Alert tone={msg.ok ? "ok" : "warn"}>{msg.text}</Alert> : null}
      </div>
    </form>
  );
}

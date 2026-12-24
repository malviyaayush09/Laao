import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CONFIG_TABLES, type ConfigTable } from "@/server/adminConfig";
import { userClient } from "@/server/db/clients";
import { ConfigRow } from "./config-row";

export default async function ConfigPage({ params }: { params: Promise<{ table: string }> }) {
  const { table } = await params;
  if (!(table in CONFIG_TABLES)) notFound();
  const tb = table as ConfigTable;
  const t = await getTranslations("admin");
  const db = await userClient();
  const { data } = await db.from(tb).select("*").limit(300);
  const fields = [...CONFIG_TABLES[tb].fields];
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl">{t("config")}: {tb}</h1>
      <p className="text-sm text-muted">{t("audit")}</p>
      {rows.map((r) => <ConfigRow key={String(r.id)} table={tb} id={String(r.id)} fields={fields} values={Object.fromEntries(fields.map((f) => [f, r[f] ?? null]))} />)}
      <ConfigRow table={tb} id={null} fields={fields} values={Object.fromEntries(fields.map((f) => [f, null]))} />
    </div>
  );
}

import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

export default async function AdminIndex() {
  return redirect({ href: "/admin/metrics", locale: await getLocale() });
}

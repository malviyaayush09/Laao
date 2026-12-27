import "server-only";
import { serviceClient } from "@/server/db/clients";

export interface RequestPhoto { id: string; url: string }

/** Short-lived links to a request's photos. Check that the viewer may see the request first: this reads with the server's own access. */
export async function requestPhotos(requestId: string): Promise<RequestPhoto[]> {
  const db = serviceClient();
  const { data } = await db.from("request_photos").select("id, storage_path").eq("request_id", requestId).order("position").limit(10);
  if (!data?.length) return [];
  const { data: signed } = await db.storage.from("request-photos").createSignedUrls(data.map((p) => p.storage_path), 600);
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return data.flatMap((p) => { const url = urlOf.get(p.storage_path); return url ? [{ id: p.id, url }] : []; });
}

/** Removes the photos of these requests, files first so a failure never leaves a file nobody can find. */
export async function deleteRequestPhotos(requestIds: string[]): Promise<void> {
  if (!requestIds.length) return;
  const db = serviceClient();
  const { data } = await db.from("request_photos").select("id, storage_path").in("request_id", requestIds).limit(1000);
  if (!data?.length) return;
  const gone = await db.storage.from("request-photos").remove(data.map((p) => p.storage_path));
  if (gone.error) throw gone.error;
  await db.from("request_photos").delete().in("id", data.map((p) => p.id));
}

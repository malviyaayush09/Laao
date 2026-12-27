import { addRequestPhoto } from "@/server/actions/requests";
import { MAX_UPLOAD_MB, prepareUpload, type UploadProblem } from "./upload";

/** Sends photos one at a time, so a slow phone connection isn't asked to do three at once. Stops at the first that fails. */
export async function sendRequestPhotos(requestId: string, files: File[]): Promise<{ ok: true } | { ok: false; why: UploadProblem | null }> {
  for (const file of files) {
    try {
      const ready = await prepareUpload(file, { pdf: false, clean: true });
      if ("problem" in ready) return { ok: false, why: ready };
      const fd = new FormData();
      fd.set("requestId", requestId);
      fd.set("file", ready.file);
      if (!(await addRequestPhoto(fd)).ok) return { ok: false, why: null };
    } catch {
      return { ok: false, why: null };
    }
  }
  return { ok: true };
}
export { MAX_UPLOAD_MB };

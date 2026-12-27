/**
 * Prepares a picked file for upload in the browser. Phone photos are routinely 5–12 MB, so photos are scaled down first;
 * anything still over the limit is refused here, with a reason, instead of failing on the server.
 */

/** Stays under the 4.5 MB request cap of the planned host (Vercel). The server action checks the same number. */
export const MAX_UPLOAD_MB = 4;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Photos on one request. */
export const MAX_REQUEST_PHOTOS = 3;
const MAX_EDGE = 2000; // plenty to read a receipt
const SHRINK_ABOVE = 1.5 * 1024 * 1024;

export type UploadProblem = { problem: "type" } | { problem: "too_big"; mb: number };

/** Checks type and size only. Null means the file can be sent as it is. */
export function uploadProblem(file: { type: string; size: number }, opts: { pdf: boolean }): UploadProblem | null {
  if (!IMAGE_TYPES.includes(file.type) && !(opts.pdf && file.type === "application/pdf")) return { problem: "type" };
  if (file.size > MAX_UPLOAD_BYTES) return { problem: "too_big", mb: Math.max(MAX_UPLOAD_MB + 0.1, Math.round((file.size / 1024 / 1024) * 10) / 10) };
  return null;
}

async function redrawPhoto(file: File, always: boolean): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
  if (!blob) throw new Error("not drawn");
  return always || blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
}

/** `clean` is for photos other people can see: it always redraws them, which drops the place and time phones hide inside a photo. */
export async function prepareUpload(file: File, opts: { pdf: boolean; clean?: boolean }): Promise<{ file: File } | UploadProblem> {
  let ready = file;
  if (IMAGE_TYPES.includes(file.type) && (opts.clean || file.size > SHRINK_ABOVE)) {
    try {
      ready = await redrawPhoto(file, Boolean(opts.clean));
    } catch {
      if (opts.clean) return { problem: "type" };
      // Not decodable here: fall through and let the size check decide.
    }
  }
  return uploadProblem(ready, opts) ?? { file: ready };
}

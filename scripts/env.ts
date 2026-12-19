/** Loads .env.local then .env for scripts (Next.js loads them itself for the app). */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing env var ${name}. Add it to .env.local (see .env.example).`);
    process.exit(1);
  }
  return v;
}

/** The dev database must be either local, or the one dedicated project named in LAAO_DEV_PROJECT_REF. */
export function assertDevDatabase(url: string): void {
  const host = new URL(url.replace(/^postgres(ql)?:/, "http:")).hostname;
  const local = ["localhost", "127.0.0.1", "::1"].includes(host);
  const ref = process.env.LAAO_DEV_PROJECT_REF;
  if (local) return;
  if (!ref || !url.includes(ref)) {
    console.error(
      "Refusing to touch a remote database. Set LAAO_DEV_PROJECT_REF in .env.local to the ref of your dedicated dev project.",
    );
    process.exit(1);
  }
}

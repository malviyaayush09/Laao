import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { fontVariables } from "./fonts";
import "./globals.css";

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <main className="pad flex flex-col items-start gap-6 pt-10">
          <h1 className="title">Not found</h1>
          <Link href="/" className={buttonVariants()}>Go home</Link>
        </main>
      </body>
    </html>
  );
}

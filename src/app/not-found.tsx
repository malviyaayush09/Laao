import Link from "next/link";
import "./globals.css";

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui", padding: 24 }}>
        <h1>Not found</h1>
        <p>
          <Link href="/">Go home</Link>
        </p>
      </body>
    </html>
  );
}

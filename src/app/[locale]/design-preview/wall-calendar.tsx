"use client";
import { useState } from "react";

/** 3. Wall Calendar. The calendar in every Indian kitchen: big numerals, red Sundays, and the family's notes written on the days. */
type Note = { text: string; short: string; more: string; act?: string; money?: string; kind: "do" | "land" | "want" };
const NOTES: Record<string, Note[]> = {
  "12-28": [{ short: "Reply to Priya", text: "Reply to Priya about the Kindle", more: "She offers you ₹2,200. Her offer ends at 11:40 in the morning.", act: "See the offer", kind: "do" }],
  "1-2": [
    { short: "Buy AirPods for Kavya", text: "Buy Kavya’s AirPods", more: "Pay ₹21,290 at the shop. She gives you ₹23,490 when you meet.", act: "Upload the receipt", kind: "do" },
    { short: "Collect Arjun’s kurtas", text: "Collect Arjun’s kurtas", more: "From Meera in San Jose. You keep ₹1,500.", act: "See the address", kind: "do" },
  ],
  "1-5": [{ short: "", text: "You fly home", more: "San Francisco to Bengaluru, with 1.9 kg still free.", act: "See your trip", kind: "land" }],
  "1-6": [{ short: "", text: "You land in Bengaluru", more: "Meet Kavya and Arjun, let them check their things, and enter their codes.", act: "See your trip", kind: "land" }],
  "1-14": [{ short: "Ananya lands with your LEGO", text: "Ananya lands with your LEGO", more: "Check it when you meet, then pay her ₹10,050.", act: "Message her", kind: "land" }],
  "1-20": [{ short: "Garmin for Sana, ₹2,000", text: "Sana wants a Garmin by today", more: "It’s 0.2 kg and she’ll give you ₹2,000.", act: "Offer to carry", kind: "want" }],
  "1-31": [],
  "1-27": [{ short: "Jeans for Dev, ₹900", text: "Dev wants Levi’s 511 by today", more: "They’re 0.7 kg and he’ll give you ₹900.", act: "Offer to carry", kind: "want" }],
};
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const START = Date.UTC(2026, 11, 27);
const cells = Array.from({ length: 35 }, (_, i) => {
  const d = new Date(START + i * 86_400_000);
  return { key: `${d.getUTCMonth() + 1}-${d.getUTCDate()}`, n: d.getUTCDate(), month: d.getUTCMonth() === 11 ? "December" : "January", dow: i % 7 };
});

export function WallCalendar() {
  const [on, setOn] = useState("1-2");
  const day = cells.find((c) => c.key === on) ?? cells[0]!;
  const notes = NOTES[on] ?? [];
  const nav = ["Home", "Explore", "Post", "Deals", "Profile"];
  return (
    <div className="wc">
      <header className="wc-rail">
        <a href="#home" className="wc-logo">Laao</a>
        <nav aria-label="Main">{nav.map((n) => <a key={n} href={`#${n}`} aria-current={n === "Home" ? "page" : undefined}>{n}</a>)}</nav>
        <a href="#n" className="wc-news">2 new</a>
      </header>
      <main className="wc-main">
        <section className="wc-sheet" aria-live="polite" key={on}>
          <div className={`wc-date ${day.dow === 0 ? "is-red" : ""}`}>
            <h1><span className={`wc-num ${day.n > 9 ? "is-two" : ""}`}>{day.n}</span><span className="wc-when">{DAYS[day.dow]}, <br />{day.month}</span></h1>
          </div>
          <div className="wc-notes">
            {notes.length ? notes.map((n) => (
              <article key={n.text}>
                <h2>{n.text}</h2><p>{n.more}</p>{n.act ? <a href="#do" className="wc-act">{n.act}</a> : null}
              </article>
            )) : <article><h2>Nothing on this day</h2><p>Flying or wanting something around now? Put it on the calendar.</p><a href="#post" className="wc-act">Post</a></article>}
          </div>
        </section>
        <section className="wc-month" aria-label="27 December to 30 January">
          <div className="wc-dow" aria-hidden>{DAYS.map((d) => <span key={d}><i>{d}</i><b>{d.slice(0, 1)}</b></span>)}</div>
          <ol>
            {cells.map((c, i) => {
              const list = NOTES[c.key] ?? [];
              return (
                <li key={c.key} className={c.dow === 0 ? "is-red" : ""}>
                  <button type="button" onClick={() => setOn(c.key)} aria-pressed={c.key === on} aria-label={`${DAYS[c.dow]} ${c.n} ${c.month}${list.length ? `, ${list.map((x) => x.text).join(", ")}` : ""}`}>
                    <span className="wc-n">{c.n}{c.n === 1 || i === 0 ? <small>{i === 0 ? "Today" : c.month}</small> : null}</span>
                    {list.filter((x) => x.short).map((x) => <span key={x.short} className={`wc-note is-${x.kind}`}>{x.short}</span>)}
                    {c.key === "1-5" ? <span className="wc-flight">You fly home, 1.9 kg free</span> : null}
                    {list.length ? <span className={`wc-mark is-${list[0]!.kind}`} /> : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </main>
      <nav className="wc-dock" aria-label="Main">{nav.map((n) => <a key={n} href={`#${n}`} aria-current={n === "Home" ? "page" : undefined}>{n}</a>)}</nav>
    </div>
  );
}

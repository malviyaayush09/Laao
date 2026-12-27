import { FitLine } from "./fit-line";

/** 2. Painted Shutters. Every deal is one sentence painted across the full width. Colour says whose turn it is; size says how soon. */
function Sign({ wide, narrow, stretch }: { wide: string[]; narrow: string[]; stretch?: number[] }) {
  return (
    <h2 aria-label={wide.join(" ")}>
      <span className="sh-wide" aria-hidden>{wide.map((l, i) => <FitLine key={l} stretch={stretch?.[i]}>{l}</FitLine>)}</span>
      <span className="sh-narrow" aria-hidden>{narrow.map((l) => <FitLine key={l}>{l}</FitLine>)}</span>
    </h2>
  );
}

export function Shutters() {
  const nav = [["Home", true], ["Explore", false], ["Post", false], ["Deals", false], ["Profile", false]] as const;
  const wants: [string, string][] = [["Garmin Forerunner 265", "₹2,000"], ["Levi’s 511 jeans", "₹900"], ["Kindle Paperwhite", "₹1,200"], ["Baby carrier", "₹1,400"]];
  return (
    <div className="sh">
      <header className="sh-top">
        <a href="#home" className="sh-logo"><span lang="hi">लाओ</span></a>
        <nav aria-label="Main">{nav.map(([n, on]) => <a key={n} href={`#${n}`} aria-current={on ? "page" : undefined}>{n}</a>)}</nav>
        <a href="#n" className="sh-news">2 new</a>
      </header>
      <main>
        <section className="sh-band sh-now">
          <Sign wide={["Buy Kavya’s AirPods", "by Saturday"]} narrow={["Buy Kavya’s", "AirPods by", "Saturday"]} stretch={[96, 121]} />
          <div className="sh-foot">
            <p>You pay ₹21,290 at the shop. She gives you <strong>₹23,490</strong> when you meet, so you keep ₹2,200.</p>
            <a href="#receipt" className="sh-act">Upload the receipt</a>
          </div>
        </section>
        <section className="sh-band sh-next">
          <Sign wide={["Priya offers ₹2,200 for a Kindle"]} narrow={["Priya offers ₹2,200", "for a Kindle"]} />
          <div className="sh-foot">
            <p>Reply by Monday, 11:40 in the morning.</p>
            <span className="sh-acts"><a href="#yes" className="sh-act">Accept</a><a href="#counter">Counter</a><a href="#no">Decline</a></span>
          </div>
        </section>
        <section className="sh-band sh-later">
          <Sign wide={["Collect Arjun’s two kurtas from Meera by Saturday"]} narrow={["Collect Arjun’s kurtas", "from Meera by Saturday"]} />
          <div className="sh-foot"><p>San Jose. You keep ₹1,500.</p><a href="#address" className="sh-act">See the address</a></div>
        </section>
        <section className="sh-band sh-theirs">
          <Sign wide={["Ananya is bringing your LEGO on Thursday 14 January"]} narrow={["Ananya is bringing", "your LEGO on 14 January"]} />
          <div className="sh-foot"><p>Nothing for you to do yet.</p><a href="#chat" className="sh-act">Message her</a></div>
        </section>
        <section className="sh-route" aria-labelledby="sh-r">
          <h2 id="sh-r">You have 1.9 kg spare. People on your route also want</h2>
          <p>{wants.map(([w, m], i) => <span key={w}><a href="#request">{w} <b>{m}</b></a>{i < wants.length - 1 ? ", " : ""}</span>)}</p>
        </section>
      </main>
      <nav className="sh-dock" aria-label="Main">{nav.map(([n, on]) => <a key={n} href={`#${n}`} aria-current={on ? "page" : undefined}>{n}</a>)}</nav>
    </div>
  );
}

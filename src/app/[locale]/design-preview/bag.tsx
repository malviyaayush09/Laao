import type { ReactNode } from "react";
import { AirPods, Bricks, Jeans, Kindle, Kurtas, Watch } from "./things";

/** 1. The Bag. A trip is an open suitcase; what you're bringing lies in it, and the empty part is what you can still earn from. */
function Packed({ at, art, tag }: { at: string; art: ReactNode; tag: { what: string; next: string; money: string; open?: boolean } }) {
  return (
    <div className={`bag-item ${at}`}>
      {art}
      <a href="#deal" className={`bag-tag ${tag.open ? "is-open" : ""}`}>
        <strong>{tag.next}</strong><span>{tag.what}</span><b>{tag.money}</b>
      </a>
    </div>
  );
}

export function Bag() {
  const wants = [
    { art: <Watch />, what: "Garmin Forerunner 265", who: "Sana, needs it by 20 January", money: "₹2,000", kg: "0.2 kg" },
    { art: <Jeans />, what: "Levi’s 511 jeans, 32/32", who: "Dev, needs it by 27 January", money: "₹900", kg: "0.7 kg" },
    { art: <Kindle />, what: "Kindle Paperwhite 16 GB", who: "Ishaan, any time", money: "₹1,200", kg: "0.3 kg" },
  ];
  return (
    <div className="bag">
      <header className="bag-top">
        <a href="#home" className="bag-logo">Laao</a>
        <nav aria-label="Main">
          <a href="#home" aria-current="page">Home</a><a href="#explore">Explore</a><a href="#deals">Deals</a><a href="#profile">Profile</a>
          <a href="#post" className="bag-post">Post</a>
        </nav>
        <a href="#n" className="bag-news">2 new</a>
      </header>
      <main className="bag-main">
        <section className="bag-case" aria-labelledby="bag-h">
          <div className="bag-lining">
            <span className="bag-strap" aria-hidden />
            <div className="bag-head">
              <h1 id="bag-h">San Francisco<br />to Bengaluru</h1>
              <p>You land on Wednesday 6 January</p>
            </div>
            <Packed at="at-kurta" art={<Kurtas />} tag={{ next: "Collect by Saturday", what: "2 kurtas for Arjun", money: "₹1,500" }} />
            <Packed at="at-pods" art={<AirPods />} tag={{ next: "Buy by Saturday", what: "AirPods Pro 3 for Kavya", money: "₹2,200" }} />
            <Packed at="at-kindle" art={<Kindle ghost />} tag={{ next: "Say yes or no", what: "Kindle for Priya", money: "₹2,200", open: true }} />
            <div className="bag-free">
              <p><strong>1.9 kg</strong> still free</p>
              <span>₹50,710 left before customs duty. Estimate. Not legal advice.</span>
            </div>
          </div>
        </section>
        <aside className="bag-side">
          <h2>These would fit</h2>
          <ul>
            {wants.map((w) => (
              <li key={w.what}><a href="#request">
                <span className="bag-art">{w.art}</span>
                <span><strong>{w.what}</strong><em>{w.who}</em></span>
                <span className="bag-pay"><strong>{w.money}</strong><em>{w.kg}</em></span>
              </a></li>
            ))}
          </ul>
          <h2>In someone else’s bag</h2>
          <a href="#deal" className="bag-other">
            <span className="bag-art"><Bricks /></span>
            <span><strong>Ananya has your LEGO Technic</strong><em>She lands on Thursday 14 January</em></span>
          </a>
        </aside>
      </main>
      <nav className="bag-dock" aria-label="Main">
        <a href="#home" aria-current="page">Home</a><a href="#explore">Explore</a><a href="#post" className="bag-post">Post</a><a href="#deals">Deals</a><a href="#profile">Profile</a>
      </nav>
    </div>
  );
}

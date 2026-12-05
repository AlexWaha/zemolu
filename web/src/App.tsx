import { useEffect, useState, type ReactNode } from 'react';
import { description, faq, features, promises, slides } from './content.ts';
import { author, links, version } from './links.ts';
import { Privacy } from './Privacy.tsx';

const paths = {
  code: 'm8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  image: 'M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6',
  sun: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  sync: 'M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5',
  cloud: 'M16 16l-4-4-4 4M12 12v9M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3',
  import: 'M12 3v12M7 10l5 5 5-5M4 21h16',
} as const;

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

function Cup() {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 7h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7zM17 9.5h1.5a2.5 2.5 0 0 1 0 5H17" />
      <path className="fill" d="M10 16.5l-2.4-2.3a1.5 1.5 0 0 1 2.4-1.8 1.5 1.5 0 0 1 2.4 1.8z" />
    </svg>
  );
}

function Install() {
  if (!links.store) return <span className="btn btn-soon">Chrome Web Store: coming soon</span>;
  return (
    <a className="btn btn-amber" href={links.store}>
      Add to Chrome, it's free
    </a>
  );
}

function TwoTone({ grey, dark }: { grey: string; dark: ReactNode }) {
  return (
    <h2 className="two-tone">
      <span>{grey}</span>
      <br />
      {dark}
    </h2>
  );
}

function Carousel() {
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setCur((c) => (c + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [paused]);

  return (
    <div className="shots">
      <div className="window">
        <div className="window-bar">
          <span className="dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="window-tab">
            <img src="/logo.svg" alt="" width="16" height="16" />
            New Tab
          </span>
        </div>
        <div className="window-body">
          {slides.map((s, i) => (
            <img
              key={s.id}
              className={i === cur ? 'on' : undefined}
              src={`/shots/${s.id}-1100.webp`}
              srcSet={`/shots/${s.id}-1100.webp 1100w, /shots/${s.id}.webp 2200w`}
              sizes="(max-width: 1100px) 100vw, 1016px"
              width="1100"
              height="653"
              alt={s.alt}
              loading={i === 0 ? 'eager' : 'lazy'}
              aria-hidden={i !== cur}
            />
          ))}
        </div>
      </div>
      <div className="shot-tabs" role="group" aria-label="Screenshots">
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={i === cur ? 'on' : undefined}
            aria-pressed={i === cur}
            onClick={() => {
              setCur(i);
              setPaused(true);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="shots-note">Demo screenshots with made-up sites.</p>
    </div>
  );
}

function Header({ base }: { base: string }) {
  return (
    <header className="top">
      <div className="wrap top-in">
        <a className="brand" href="/">
          <img src="/logo.svg" alt="" width="32" height="32" />
          Zemolu
          <span className="beta">BETA</span>
        </a>
        <a className="pill" href={links.repo} aria-label="GitHub">
          <Icon name="code" />
          <span>GitHub</span>
        </a>
        <a className="pill pill-amber" href={links.donate} aria-label="Donate on Ko-fi">
          <Cup />
          <span>Donate</span>
        </a>
        <nav className="nav" aria-label="Sections">
          <a href={base + '#story'}>Story</a>
          <a href={base + '#features'}>Features</a>
          <a href={base + '#privacy'}>Privacy</a>
          <a href={base + '#faq'}>FAQ</a>
        </nav>
      </div>
    </header>
  );
}

function Home() {
  return (
    <>
      <main>
        <section className="hero space">
          <div className="hero-in">
            <img className="hero-logo" src="/logo.svg" alt="Zemolu logo: a teal planet and its amber moon" width="150" height="150" />
            <h1>Zemolu</h1>
            <p className="tagline">Your sites, in orbit</p>
            <p className="lead">{description}</p>
            <div className="cta">
              <Install />
              <a className="btn btn-ghost" href={links.repo}>
                Source code
              </a>
            </div>
            <p className="beta-line">Public beta, version {version}</p>
          </div>
        </section>

        <Carousel />

        <section id="story" className="story">
          <TwoTone grey="Ten years of bookmarks vanished in one click." dark="So I gave them their own planet." />
          <p>
            For about ten years, Speed Dial 2 held 100+ of my sites. It is a good extension, no complaints there. Then
            Chrome flagged it as possibly corrupted and offered a Repair button. I clicked it, Chrome reinstalled the
            extension, and <mark>every tile disappeared</mark>.
          </p>
          <p>
            I was on the free plan, and cloud backup was a paid feature, so nothing came back. A free speed dial is only
            as safe as its backup.
          </p>
          <p>
            That is why I made Zemolu. It is free, open source, and runs with no servers, no accounts and no analytics.
            Your tiles sync through your browser and back up weekly to your own Google Drive, where Zemolu can only see
            its own backup files.
          </p>
          <p>It is a one-person public beta for people who just want their bookmarks and their freedom.</p>
          <div className="sign">
            <img src="/author.jpg" alt={author} width="56" height="56" />
            <div>
              <b>{author}</b>
              <br />
              <span>author of Zemolu</span>
            </div>
          </div>
        </section>

        <section id="features" className="features">
          <div className="wrap">
            <TwoTone grey="Everything a new tab needs." dark="Nothing it doesn't." />
            <div className="feature-grid">
              {features.map((f) => (
                <div className="feature" key={f.title}>
                  <Icon name={f.icon} />
                  <div>
                    <h3>{f.title}</h3>
                    <p>{f.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="privacy" className="wrap privacy">
          <TwoTone grey="No servers." dark="Your browser and your Drive." />
          <div className="promise-grid">
            {promises.map((p) => (
              <div className="promise" key={p.title}>
                <b>{p.title}</b>
                <span>{p.text}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap name-faq">
          <div className="name">
            <img src="/logo.svg" alt="" width="120" height="120" />
            <h2>Why "Zemolu"?</h2>
            <p>
              I came up with the name while watching sci-fi TV shows, staring at landscapes of planets no one has ever
              walked on. "Zemolu" means nothing at all. Yet in my head it became a real place: a distant, free planet
              with two moons, drifting so far out that no single click could ever wipe it away.
            </p>
          </div>
          <div id="faq" className="faq">
            <h2>Questions</h2>
            {faq.map((f) => (
              <div key={f.q}>
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <div className="bottom">
        <section id="support" className="support space">
          <div className="support-in">
            <h2>Fuel the orbit</h2>
            <p>
              Zemolu is a one-person project in public beta, improved bit by bit. Everything stays free either way, so
              only chip in if you feel like it.
            </p>
            <a className="btn btn-amber" href={links.donate}>
              Buy me a coffee
            </a>
          </div>
        </section>
        <Footer />
      </div>
    </>
  );
}

function Footer() {
  return (
    <footer className="wrap foot">
      <span className="foot-brand">
        <img src="/logo.svg" alt="" width="22" height="22" />
        Zemolu {version}
      </span>
      <span className="made">
        Made by <a href={links.author}>{author}</a>
      </span>
      <a href={links.repo}>GitHub</a>
      <a href={links.license}>License: GPL-3.0</a>
      <a href={links.donate}>Donate</a>
      <a href="/privacy/">Privacy policy</a>
      <span className="ai-note">
        Built with AI help. Architecture and code review by an engineer with more than ten years in software
        development.
      </span>
    </footer>
  );
}

export type Page = 'home' | 'privacy';

export function App({ page }: { page: Page }) {
  return (
    <>
      <Header base={page === 'home' ? '' : '/'} />
      {page === 'home' ? (
        <Home />
      ) : (
        <>
          <Privacy />
          <div className="bottom">
            <Footer />
          </div>
        </>
      )}
    </>
  );
}

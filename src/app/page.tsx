import Link from 'next/link';
import { Mail } from 'lucide-react';
import { FAQAccordion } from '@/components/landing/FAQAccordion';
import { FAQS } from '@/components/landing/faq-data';
import { PublicHeader } from '@/components/landing/PublicHeader';
import { Pricing } from '@/components/landing/Pricing';
import { ImportantBanner } from '@/components/landing/ImportantBanner';
import { Logo } from '@/components/landing/Logo';
import { NotebookHero } from '@/components/landing/home/NotebookHero';
import { MemoryCurve } from '@/components/landing/home/MemoryCurve';
import { FrontPage } from '@/components/landing/home/FrontPage';
import { FeatureNotebook } from '@/components/landing/home/FeatureNotebook';
import { Corrections } from '@/components/landing/home/Corrections';
import { InView } from '@/components/landing/home/InView';
import { notebookFontVars } from './notebook-fonts';
import './home.css';

const SOCIALS = [
  { label: 'X (Twitter)', href: '#', path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
  { label: 'Instagram', href: 'https://www.instagram.com/remindology', path: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0 3.678a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z' },
  { label: 'LinkedIn', href: '#', path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z' },
];

const FOOTER_COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: 'Product', links: [['Features', '#features'], ['Current Affairs', '#current-affairs'], ['Pricing', '#pricing'], ['FAQ', '#faq']] },
  { title: 'Company', links: [['About', '#'], ['Blog', '#'], ['Privacy Policy', '/privacy'], ['Terms of Service', '/terms']] },
  { title: 'Get Started', links: [['Sign Up Free', '/signup'], ['Sign In', '/login']] },
];

export default function LandingPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className={`theme-mono theme-chalk ${notebookFontVars} relative min-h-screen`}>

      {/* Floating "important update" card, shown only when an admin has flagged an article */}
      <ImportantBanner />

      {/* ═══ ANNOUNCEMENT (scrolls away) + FLOATING NAV ══════════ */}
      <div className="chalk-wood">
        <div className="ks-container flex items-center justify-center gap-3 h-9 text-center">
          <p className="text-[13px] text-ink-soft m-0">
            <span className="hidden sm:inline">
              Built for UPSC CSE, SSC &amp; State PSCs. K-12, JEE &amp; NEET on the roadmap.
            </span>
            <span className="sm:hidden">UPSC, SSC &amp; State PSC. More coming.</span>
          </p>
          <Link
            href="/signup"
            className="shrink-0 text-[13px] font-medium text-ink underline underline-offset-[3px] decoration-gold/60 hover:decoration-gold transition-colors"
          >
            Try free →
          </Link>
        </div>
      </div>

      <PublicHeader />

      <main className="nb-home">
        {/* ═══ HERO: the product, shown working ═══════════════════ */}
        <section className="nb-hero">
          <div className="ks-container">
            <div className="nb-hero-top">
              <h1>Read it once. Remember it on exam day.</h1>
              <div>
                <p>
                  Remindology turns what you read for UPSC, SSC and State PSC into short notes,
                  then tests you on them.
                </p>
                <div className="flex flex-wrap gap-3 mt-5">
                  <Link href="/signup" className="nb-btn is-marker">Start free</Link>
                  <Link href="/current-affairs" className="nb-btn is-outline">Read today&apos;s news</Link>
                </div>
              </div>
            </div>
            <NotebookHero />
          </div>
        </section>

        <section className="nb-section">
          <div className="ks-container"><MemoryCurve /></div>
        </section>

        <section id="current-affairs" className="nb-section is-tinted">
          <div className="ks-container">
            <h2 className="nb-h2">This morning&apos;s paper, already marked</h2>
            <p className="nb-lead">
              Each story is stamped with its GS paper and comes with background, Prelims facts, a
              Mains question and MCQs. No sign-up needed.
            </p>
            <FrontPage />
            <p className="nb-aside font-bold"><Link href="/current-affairs" className="nb-more">See all current affairs</Link></p>
          </div>
        </section>

        <section id="features" className="nb-section">
          <div className="ks-container">
            <h2 className="nb-h2">Open the notebook</h2>
            <p className="nb-lead">Here is what&apos;s inside, and what you can use today.</p>
            <FeatureNotebook />
          </div>
        </section>

        <section id="why" className="nb-section is-tinted">
          <div className="ks-container"><Corrections /></div>
        </section>

        <section id="pricing" className="nb-section">
          <div className="ks-container">
            <h2 className="nb-h2">Start free</h2>
            <p className="nb-lead">You don&apos;t need a credit card. Pro isn&apos;t open yet.</p>
            <Pricing />
            <p className="nb-aside text-[15px] text-ink-muted">
              Prices in INR, GST included where applicable. Founder pricing, locked in for early users.
            </p>
          </div>
        </section>

        <section id="faq" className="nb-section pt-0!">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
          />
          <div className="ks-container nb-split">
            <h2 className="nb-h2">Questions students ask</h2>
            <FAQAccordion />
          </div>
        </section>

        <InView className="nb-end">
          <div className="ks-container">
            <h2 className="nb-h2">Bring the chapter you&apos;re reading now</h2>
            <Link href="/signup" className="nb-btn is-navy">Start free</Link>
          </div>
        </InView>
      </main>

      {/* ═══ FOOTER ═════════════════════════════════════════════ */}
      <footer className="chalk-wood" style={{ borderTop: '6px solid var(--chalk-wood-dark)' }}>
        <div className="ks-container py-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-12 mb-14">
            <div className="sm:col-span-2 lg:col-span-2 grid gap-5 content-start">
              <Link href="/" className="inline-flex" aria-label="Remindology home">
                <Logo size={28} />
              </Link>
              <p className="text-sm text-ink-muted max-w-[300px] m-0" style={{ lineHeight: 1.7 }}>
                The AI study OS for competitive exams. Paste any material and get summaries,
                notes, MCQs, and a full prep toolkit in seconds.
              </p>
              <div className="flex items-center gap-2">
                {SOCIALS.map(({ label, href, path }) => (
                  <a
                    key={label}
                    href={href}
                    aria-label={label}
                    {...(href !== '#' && { target: '_blank', rel: 'noopener noreferrer' })}
                    className="h-9 w-9 rounded-md flex items-center justify-center border border-rule-strong text-ink-muted transition-colors hover:text-ink hover:border-ink"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                      <path d={path} />
                    </svg>
                  </a>
                ))}
              </div>
            </div>

            {FOOTER_COLUMNS.map(col => (
              <div key={col.title}>
                <h4 className="eyebrow mb-5">{col.title}</h4>
                <ul className="grid gap-3 list-none p-0 m-0">
                  {col.links.map(([l, h]) => (
                    <li key={l}>
                      <a href={h} className="nav-link text-sm!">{l}</a>
                    </li>
                  ))}
                  {col.title === 'Get Started' && (
                    <li>
                      <a href="mailto:remindology2026@gmail.com" className="nav-link text-sm! inline-flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="break-all sm:break-normal">remindology2026@gmail.com</span>
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </div>

          <div className="pt-8 border-t border-rule flex flex-col md:flex-row items-center justify-between gap-3">
            <p className="font-label text-[11px] uppercase tracking-[0.12em] text-ink-muted m-0">
              © 2026 Remindology. All rights reserved.
            </p>
            <p className="font-label text-[11px] uppercase tracking-[0.12em] text-ink-muted m-0">
              Made for students across India
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

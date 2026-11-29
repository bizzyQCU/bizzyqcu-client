import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PRIVACY_POLICY_SECTIONS, PRIVACY_POLICY_UPDATED } from '../components/PrivacyPolicyModal.jsx';

export default function PrivacyPolicy() {
  return (
    <main id="main-content" className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 pb-16">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0369A1] dark:text-amber-300 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to BizzyQCU Home</span>
        </Link>
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          {PRIVACY_POLICY_UPDATED}
        </span>
      </div>

      <article className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-6 sm:p-10 shadow-sm space-y-8">
        <header className="border-b border-slate-200 dark:border-slate-800 pb-6">
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white text-balance">
            BizzyQCU Privacy Policy
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[54ch] text-pretty">
            How we collect, verify, safeguard, and respect your personal information across Quezon City University’s campus marketplace.
          </p>

          {/* Quick section jump links */}
          <nav aria-label="Privacy policy sections" className="mt-5 flex flex-wrap gap-2">
            {PRIVACY_POLICY_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-amber-400/15 hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors"
              >
                {s.title}
              </a>
            ))}
          </nav>
        </header>

        <div className="space-y-7">
          {PRIVACY_POLICY_SECTIONS.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-24 space-y-2.5">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {section.title}
              </h2>
              <div className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {section.body.map((paragraph, i) => (
                  <p key={i} className="max-w-[54ch] text-pretty">{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <footer className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">Questions about your data?</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Reach our campus support officers for account verification or privacy inquiries.
            </p>
          </div>
          <Link
            to="/contact-admin"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs sm:text-sm font-extrabold transition-colors"
          >
            Contact Support Desk
          </Link>
        </footer>
      </article>
    </main>
  );
}

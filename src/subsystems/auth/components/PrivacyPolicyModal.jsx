import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import {
  acquireBodyScrollLock,
  getModalStackIndex,
  isTopModal,
  registerModal,
  releaseBodyScrollLock,
  unregisterModal,
} from '../../../lib/modalStack.js';

export const PRIVACY_POLICY_UPDATED = 'Last updated: November 2026 • RA 10173 Compliant';

export const PRIVACY_POLICY_SECTIONS = [
  {
    id: 'scope',
    title: '1. Scope & Data Protection Commitment',
    body: [
      'BizzyQCU is the campus e-commerce platform built for Quezon City University (QCU) students, faculty, and recognized student organizations. We collect, store, and process personal data strictly in compliance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173) and its Implementing Rules and Regulations.',
      'This Privacy Policy applies to all visitors, verified QCU buyers, approved campus sellers, and platform administrators accessing BizzyQCU.',
    ],
  },
  {
    id: 'collected',
    title: '2. Information We Collect',
    body: [
      'Account & Identity Verification Data: Full name, QCU ID number (YY-NNNN), QCU email address, uploaded photo of your QCU ID card, live camera selfie, and (for sellers) student organization or enterprise endorsement documents.',
      'Transaction & Fulfillment Data: Items ordered, campus building/room delivery notes, pickup locations, order support messages, and dispute/complaint records.',
      'Technical & Security Logs: Device passkey (WebAuthn public key identifiers only—biometrics never leave your device), session activity logs, and anonymized page visit metrics used to improve platform reliability.',
    ],
  },
  {
    id: 'payments',
    title: '3. Payment Processing (PayMongo & Cash)',
    body: [
      'Online GCash and e-wallet payments are securely processed through PayMongo. When you choose PayMongo checkout, you are redirected to PayMongo’s encrypted payment gateway.',
      'BizzyQCU stores only transaction references, payment status, and webhook confirmation timestamps—we never receive or store your GCash MPIN, wallet credentials, or card numbers.',
    ],
  },
  {
    id: 'usage',
    title: '4. How We Use & Share Your Information',
    body: [
      'Your identity documents are inspected exclusively by authorized BizzyQCU administrators to verify QCU community membership and prevent duplicate or fraudulent accounts.',
      'Order fulfillment details (buyer name, campus building/room or pickup choice, and order chat messages) are shared solely with the specific campus seller fulfilling your order.',
      'We never sell, rent, or trade user data to external advertisers or third-party data brokers.',
    ],
  },
  {
    id: 'rights',
    title: '5. Your Rights Under RA 10173',
    body: [
      'Under the Data Privacy Act of 2012, you have the right to be informed, to access your stored account data, to request correction of inaccurate records, to object to non-essential processing, and to request deletion or deactivation of your account once pending transactions are settled.',
      'To exercise any of these rights or raise a privacy concern, submit a ticket through our Support Desk or contact the BizzyQCU Data Privacy Team.',
    ],
  },
];

/**
 * Accessible RA 10173 Privacy Policy modal rendered via a document.body portal.
 */
export function PrivacyPolicyModal({ open, onClose }) {
  const reactId = useId();
  const modalRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [zIndex, setZIndex] = useState(60);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    const stackIdx = registerModal(reactId);
    setZIndex(60 + stackIdx * 2);
    acquireBodyScrollLock();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isTopModal(reactId)) {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const frameId = requestAnimationFrame(() => modalRef.current?.focus());

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', handleKeyDown);
      unregisterModal(reactId);
      releaseBodyScrollLock();
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open, reactId]);

  if (!open || typeof document === 'undefined') return null;

  const computedZ = Math.max(zIndex, 60 + getModalStackIndex(reactId) * 2);

  const scrollToSection = (sectionId) => {
    document.getElementById(`privacy-modal-${sectionId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      style={{ zIndex: computedZ }}
      className="fixed inset-0 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current?.();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="relative w-full max-w-3xl max-h-[min(720px,calc(100vh-48px))] flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl modal-spring focus:outline-none"
      >
        {/* Modal Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-200 dark:border-white/10 px-6 py-4 sm:px-7">
          <div>
            <h2
              id="privacy-modal-title"
              className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              BizzyQCU Privacy Policy
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {PRIVACY_POLICY_UPDATED}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Privacy Policy"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-[#8ACFF8] text-slate-500 hover:text-[#0369A1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/10 dark:hover:border-white/20 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7 space-y-6">
          <div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              How we collect, verify, safeguard, and respect your personal information across Quezon City University’s campus marketplace.
            </p>

            <nav aria-label="Privacy policy sections" className="mt-4 flex flex-wrap gap-2">
              {PRIVACY_POLICY_SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => scrollToSection(s.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-amber-400/15 hover:text-[#0284C7] dark:hover:text-amber-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                >
                  {s.title}
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-6">
            {PRIVACY_POLICY_SECTIONS.map((section) => (
              <section
                key={section.id}
                id={`privacy-modal-${section.id}`}
                className="scroll-mt-4 space-y-2.5"
              >
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  {section.title}
                </h3>
                <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {section.body.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="shrink-0 border-t border-slate-200 dark:border-white/10 bg-[#F8FAFC] dark:bg-white/[0.03] px-6 py-4 sm:px-7 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">Questions about your data?</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reach our campus support officers for account verification or privacy inquiries.
            </p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 shrink-0">
            <Link
              to="/contact-admin"
              onClick={onClose}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 hover:border-[#8ACFF8] text-[#0369A1] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/15 dark:hover:border-amber-400/40 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors"
            >
              Contact Support Desk
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs sm:text-sm font-extrabold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default PrivacyPolicyModal;

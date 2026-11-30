import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Icon } from './AuthUI.jsx';
import {
  acquireBodyScrollLock,
  getModalStackIndex,
  isTopModal,
  registerModal,
  releaseBodyScrollLock,
  unregisterModal,
} from '../../../lib/modalStack.js';

const EULA_SECTIONS = [
  {
    title: '1. Account Registration',
    paragraphs: [
      "Users must provide accurate and truthful information when creating an account. BizzyQCU may require QCU identification, verification information, or other documents to confirm a user's identity and eligibility.",
      'Users are responsible for keeping their account and login credentials secure.',
    ],
  },
  {
    title: '2. Account Verification',
    paragraphs: [
      'BizzyQCU may use identity verification methods, including QCU ID verification and live selfie verification.',
      "For passkey/WebAuthn authentication, biometric information and device PINs remain on the user's device. BizzyQCU only stores the authentication information necessary to recognize an authorized passkey or device.",
    ],
  },
  {
    title: '3. Buyer and Seller Responsibilities',
    paragraphs: [
      'Buyers must provide accurate information and place orders responsibly.',
      'Sellers must provide truthful product descriptions, prices, availability, and other relevant information. Sellers are responsible for fulfilling their accepted orders and ensuring that their products comply with BizzyQCU and applicable QCU rules.',
    ],
  },
  {
    title: '4. Payments and Transactions',
    paragraphs: [
      'BizzyQCU may use third-party payment providers such as PayMongo to process payments and seller payouts.',
      'Users must not use fraudulent, stolen, or unauthorized payment information. Payment transactions may also be subject to the terms and policies of the applicable payment provider.',
    ],
  },
  {
    title: '5. Prohibited Activities',
    lead: 'Users must not:',
    bullets: [
      'Provide false or misleading information;',
      'Impersonate another person;',
      'Create fraudulent accounts or transactions;',
      'Sell prohibited or unlawful products;',
      'Harass or abuse other users;',
      'Attempt unauthorized access to BizzyQCU;',
      'Upload malicious software or harmful content; or',
      "Violate another person's intellectual property or privacy rights.",
    ],
    afterBullets:
      'Violations may result in the removal of listings, cancellation of transactions, suspension, or termination of an account.',
  },
  {
    title: '6. Privacy',
    paragraphs: [
      'BizzyQCU may collect and process information necessary for account verification, transactions, security, and platform operations.',
      'Personal information will be handled according to the BizzyQCU Privacy Policy and applicable Philippine laws, including the Data Privacy Act of 2012 (Republic Act No. 10173).',
    ],
  },
  {
    title: '7. Platform Availability',
    paragraphs: [
      'BizzyQCU may occasionally be unavailable due to maintenance, updates, technical issues, or third-party service interruptions.',
      'BizzyQCU does not guarantee that the platform will always be available or error-free.',
    ],
  },
  {
    title: '8. Changes and Termination',
    paragraphs: [
      'BizzyQCU may update this EULA when necessary. Users may also have their accounts restricted, suspended, or terminated for violating this Agreement, platform policies, or applicable laws.',
    ],
  },
  {
    title: '9. Acceptance',
    lead: 'By checking “I Agree” or creating an account, you confirm that:',
    bullets: [
      'You have read and understood this EULA;',
      'The information you provide is accurate;',
      "You agree to follow BizzyQCU's rules and policies; and",
      'You agree to use BizzyQCU responsibly and lawfully.',
    ],
  },
];

function renderFormattedText(text) {
  if (text.includes('PayMongo')) {
    const parts = text.split('PayMongo');
    return (
      <>
        {parts[0]}
        <strong className="font-semibold text-slate-900 dark:text-white">PayMongo</strong>
        {parts[1]}
      </>
    );
  }
  if (text.includes('BizzyQCU Privacy Policy')) {
    const [beforePolicy, rest] = text.split('BizzyQCU Privacy Policy');
    const [middle, afterRa] = rest.split('Data Privacy Act of 2012 (Republic Act No. 10173)');
    return (
      <>
        {beforePolicy}
        <Link
          to="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline text-[#0284C7] hover:text-[#0369A1] dark:text-amber-300 dark:hover:text-amber-200"
        >
          BizzyQCU Privacy Policy
        </Link>
        {middle}
        <strong className="font-semibold text-slate-900 dark:text-white">
          Data Privacy Act of 2012 (Republic Act No. 10173)
        </strong>
        {afterRa}
      </>
    );
  }
  if (text.includes('“I Agree”')) {
    const parts = text.split('“I Agree”');
    return (
      <>
        {parts[0]}
        <strong className="font-semibold text-slate-900 dark:text-white">“I Agree”</strong>
        {parts[1]}
      </>
    );
  }
  return text;
}

/**
 * End-User License Agreement (EULA) confirmation modal displayed before final account creation.
 */
export function EulaModal({ open, accepted, onToggle, onClose, onConfirm }) {
  const reactId = useId();
  const modalRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [zIndex, setZIndex] = useState(60);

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
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const focusTimer = requestAnimationFrame(() => modalRef.current?.focus());

    return () => {
      cancelAnimationFrame(focusTimer);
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

  const handleConfirmClick = () => {
    if (!accepted) return;
    if (onConfirm) onConfirm();
    else onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eula-modal-title"
      style={{ zIndex: computedZ }}
      className="fixed inset-0 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="relative w-full max-w-2xl max-h-[min(680px,calc(100dvh-2rem))] flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl modal-spring focus:outline-none"
      >
        {/* Modal Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-200 dark:border-white/10 px-6 py-4 sm:px-7">
          <div>
            <h2 id="eula-modal-title" className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              End-User License Agreement (EULA) &amp; Privacy Notice
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close EULA"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-[#8ACFF8] text-slate-500 hover:text-[#0369A1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/10 dark:hover:border-white/20 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7 auth-card-scroll space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            Welcome to <strong className="font-semibold text-slate-900 dark:text-white">BizzyQCU</strong>, an online marketplace designed for the Quezon City University (QCU) community. Review and confirm this agreement before submitting your registration.
          </p>

          {EULA_SECTIONS.map((section) => (
            <section key={section.title} className="space-y-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">{section.title}</h3>
              {section.paragraphs?.map((p) => (
                <p key={p}>{renderFormattedText(p)}</p>
              ))}
              {section.lead && <p>{renderFormattedText(section.lead)}</p>}
              {section.bullets && (
                <ul className="list-disc pl-5 space-y-1">
                  {section.bullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {section.afterBullets && <p>{section.afterBullets}</p>}
            </section>
          ))}

          <div className="pt-3 border-t border-slate-200 dark:border-white/10 text-center">
            <p className="font-bold text-slate-900 dark:text-white">BizzyQCU</p>
            <p className="italic text-slate-500 dark:text-slate-400 text-xs">Made by Students. Loved on Campus.</p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="shrink-0 border-t border-slate-200 dark:border-white/10 bg-[#F8FAFC] dark:bg-white/[0.03] px-6 py-4 sm:px-7 space-y-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => onToggle(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded bg-white dark:bg-white/5 border-slate-300 dark:border-white/25 text-[#0284C7] dark:text-amber-500 focus:ring-[#8ACFF8] dark:focus:ring-amber-400 focus:ring-offset-white dark:focus:ring-offset-slate-900"
            />
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              I have read and agree to the BizzyQCU End-User License Agreement &amp; Privacy Policy.
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 border-[1.5px] dark:border border-[#8ACFF8] hover:border-[#0284C7] text-[#0369A1] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/15 dark:hover:border-amber-400/40 dark:text-slate-200 text-sm font-semibold transition-all active:scale-[0.98]"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!accepted}
              onClick={handleConfirmClick}
              className="px-5 py-2.5 rounded-xl font-extrabold text-sm text-white dark:text-slate-950 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 shadow-sm transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              I Agree &amp; Continue
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Inline signup form EULA consent row linking to the EULA modal & Privacy Policy.
 */
export function EulaConsentField({ id = 'eula-consent', accepted, error, disabled = false, onToggle, onOpenModal }) {
  return (
    <div>
      <div
        className={`rounded-xl border px-3 py-1.5 transition-colors flex items-center gap-2 ${
          error
            ? 'border-rose-400 bg-rose-50 dark:border-red-400/70 dark:bg-red-500/5'
            : accepted
              ? 'border-[#8ACFF8] bg-sky-50/50 dark:border-amber-400/45 dark:bg-amber-400/10'
              : 'border-slate-200 bg-[#F8FAFC] dark:border-white/10 dark:bg-white/[0.02]'
        }`}
      >
        <input
          id={id}
          type="checkbox"
          checked={accepted}
          disabled={disabled}
          onChange={(e) => {
            if (!accepted && e.target.checked) {
              onOpenModal();
            } else {
              onToggle(e.target.checked);
            }
          }}
          className="w-4 h-4 rounded bg-white dark:bg-white/5 border-slate-300 dark:border-white/20 text-[#0284C7] dark:text-amber-500 focus:ring-[#8ACFF8] dark:focus:ring-amber-400 focus:ring-offset-white dark:focus:ring-offset-slate-900 shrink-0 cursor-pointer"
        />
        <span className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
          <label htmlFor={id} className="cursor-pointer select-none">
            I agree to the{' '}
          </label>
          <button
            type="button"
            disabled={disabled}
            onClick={onOpenModal}
            className="text-[#0369A1] hover:text-[#0284C7] dark:text-amber-300 dark:hover:text-amber-200 font-bold underline disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded"
          >
            End-User License Agreement (EULA)
          </button>
          {' & '}
          <Link
            to="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0369A1] hover:text-[#0284C7] dark:text-amber-300 dark:hover:text-amber-200 font-bold underline"
          >
            Privacy Policy
          </Link>
          <span className="text-red-500 dark:text-red-400 font-bold ml-0.5" aria-hidden="true">*</span>
        </span>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-[11px] text-rose-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

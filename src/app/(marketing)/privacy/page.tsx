import type { Metadata } from 'next';
import { LegalPage } from '@/components/marketing/legal-page';
import { LEGAL, absoluteUrl } from '@/modules/marketing';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `How ${LEGAL.brand} collects, uses, and protects your personal information.`,
  alternates: { canonical: absoluteUrl('/privacy') },
};

const SECTIONS = [
  { id: 'who-we-are', heading: '1. Who we are' },
  { id: 'information-we-collect', heading: '2. Information we collect' },
  { id: 'how-we-use-your-information', heading: '3. How we use your information' },
  { id: 'our-legal-basis', heading: '4. Our legal basis' },
  { id: 'who-we-share-it-with', heading: '5. Who we share it with' },
  { id: 'international-transfers', heading: '6. International transfers' },
  { id: 'how-long-we-keep-it', heading: '7. How long we keep it' },
  { id: 'how-we-protect-it', heading: '8. How we protect it' },
  { id: 'your-rights-under-pipeda', heading: '9. Your rights under PIPEDA' },
  { id: 'cookies-and-local-storage', heading: '10. Cookies and local storage' },
  { id: 'marketing-email-casl', heading: '11. Marketing email (CASL)' },
  { id: 'children', heading: '12. Children' },
  { id: 'changes', heading: '13. Changes' },
  { id: 'contact', heading: '14. Contact' },
] as const;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      lastUpdated={LEGAL.effectiveDate}
      intro={`This policy explains what personal information ${LEGAL.brand} collects, why we collect it, and your rights under the Personal Information Protection and Electronic Documents Act (PIPEDA) of Canada.`}
      sections={[...SECTIONS]}
    >
      <h2 id="who-we-are" className="scroll-mt-24">1. Who we are</h2>
      <p>
        {LEGAL.entityName} operates the Service. This policy covers the personal information we
        handle when you use it. Our privacy contact is{' '}
        <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
      </p>

      <h2 id="information-we-collect" className="scroll-mt-24">2. Information we collect</h2>
      <ul>
        <li>
          <strong>Account information</strong> — your name, email address, and a securely hashed
          password (we never see your password in plain text).
        </li>
        <li>
          <strong>Learning information</strong> — your target class and exam date, diagnostic
          answers, practice and exam attempts, mastery scores, and study activity. This is the data
          that lets us personalize your path.
        </li>
        <li>
          <strong>Payment information</strong> — when you purchase, <strong>Stripe</strong> processes
          your payment. We receive confirmation and limited billing details (for example, that a
          payment succeeded and your subscription status), but{' '}
          <strong>we do not collect or store your full card number.</strong>
        </li>
        <li>
          <strong>Usage and analytics</strong> — the pages and features you use and product events
          (for example, lesson started, exam submitted), tied to your account or an anonymous
          identifier, which we use to improve the Service.
        </li>
        <li>
          <strong>Device and security information</strong> — your IP address, the approximate
          location derived from it, browser and device identifiers, and session activity.{' '}
          <strong>
            We collect this to keep your account secure and to prevent account sharing, scraping, and
            fraud
          </strong>{' '}
          (see &quot;How we use your information&quot;). We do not collect your hardware (MAC) address
          and we do not use covert fingerprinting beyond what is described here.
        </li>
      </ul>

      <h2 id="how-we-use-your-information" className="scroll-mt-24">3. How we use your information</h2>
      <p>We use your information to:</p>
      <ul>
        <li>provide and personalize the Service;</li>
        <li>process payments and manage your subscription and entitlements;</li>
        <li>operate, secure, and improve the Service;</li>
        <li>
          detect and prevent fraud, abuse, account sharing, and unauthorized scraping — including
          flagging unusual device, location, or volume patterns and, where warranted, limiting or
          pausing access pending verification;
        </li>
        <li>communicate with you about your account; and</li>
        <li>only with your consent, send you marketing email.</li>
      </ul>

      <h2 id="our-legal-basis" className="scroll-mt-24">4. Our legal basis</h2>
      <p>
        We rely on your consent (which you may withdraw), the necessity of processing to provide a
        service you have requested, and our legitimate interest in keeping the Service secure and
        preventing fraud.
      </p>

      <h2 id="who-we-share-it-with" className="scroll-mt-24">5. Who we share it with</h2>
      <p>
        We do not sell your personal information. We share it only with service providers who help us
        run the Service, under contract and only as needed: <strong>Stripe</strong> (payments),{' '}
        <strong>Supabase</strong> (database, authentication, and storage), <strong>Vercel</strong>{' '}
        (application hosting), our email provider (transactional email and, with your consent,
        marketing email), and privacy-respecting analytics. We may also disclose information if
        required by law or to protect rights and safety.
      </p>

      <h2 id="international-transfers" className="scroll-mt-24">6. International transfers</h2>
      <p>
        Some of these providers process data outside Canada (including in the United States). Where
        that happens, your information may be subject to the laws of those jurisdictions. We use
        reputable providers and appropriate contractual protections.
      </p>

      <h2 id="how-long-we-keep-it" className="scroll-mt-24">7. How long we keep it</h2>
      <p>
        We keep your information for as long as your account is active and as needed to provide the
        Service, meet legal and accounting obligations, and resolve disputes. You can ask us to
        delete your account; some records (such as transaction records) may be retained where the law
        requires.
      </p>

      <h2 id="how-we-protect-it" className="scroll-mt-24">8. How we protect it</h2>
      <p>
        We enforce row-level security so you can only access your own data, encrypt data in transit,
        keep payment processing with Stripe, and restrict server-side keys to our servers. No system
        is perfectly secure, but we take measures appropriate to the sensitivity of the data.
      </p>

      <h2 id="your-rights-under-pipeda" className="scroll-mt-24">9. Your rights under PIPEDA</h2>
      <p>
        You may request access to the personal information we hold about you, ask us to correct it,
        and withdraw your consent (subject to legal or contractual limits). To make a request, email{' '}
        <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>. If you are not satisfied
        with our response, you may contact the Office of the Privacy Commissioner of Canada.
      </p>

      <h2 id="cookies-and-local-storage" className="scroll-mt-24">10. Cookies and local storage</h2>
      <p>
        We use cookies and browser storage that are necessary to sign you in, keep your session,
        run the sign-up flow, and remember basic preferences. We do not use third-party advertising
        cookies.
      </p>

      <h2 id="marketing-email-casl" className="scroll-mt-24">11. Marketing email (CASL)</h2>
      <p>
        We send marketing email only if you have expressly consented, and every marketing message
        includes an unsubscribe link. Transactional messages about your account or purchases are sent
        as needed to operate the Service.
      </p>

      <h2 id="children" className="scroll-mt-24">12. Children</h2>
      <p>
        The Service is intended for adults pursuing professional certification and is not directed to
        children.
      </p>

      <h2 id="changes" className="scroll-mt-24">13. Changes</h2>
      <p>
        We may update this policy. We will change the &quot;Last updated&quot; date and, for material
        changes, take reasonable steps to notify you.
      </p>

      <h2 id="contact" className="scroll-mt-24">14. Contact</h2>
      <p>
        Privacy questions or requests:{' '}
        <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
      </p>
    </LegalPage>
  );
}

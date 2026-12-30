import { PLATFORM_CONTACT_EMAIL } from "../../utils/constants";
import { LegalSection } from "./LegalPageLayout.jsx";
import { LegalNoticeLink } from "./LegalNoticeLink.jsx";
import {
  LEGAL_BRAND,
  LEGAL_OPERATOR,
  LEGAL_WEBSITE,
  TERMS_VERSION,
  useNoticeLegalPath,
} from "./legalMeta.js";

/** Terms & Conditions body, reused by the public page and general-login consent. */
export default function TermsNoticeContent({ embed = false }) {
  const legalPath = useNoticeLegalPath(embed);
  const newTab = embed;

  return (
    <>
      <p className="rounded-xl border border-theme bg-theme-card/60 px-4 py-3 text-xs text-theme-muted sm:text-sm">
        Terms version: <span className="font-semibold text-theme-primary">{TERMS_VERSION}</span>
        . These Terms govern use of {LEGAL_BRAND} at {LEGAL_WEBSITE}.
      </p>

      <LegalSection title="Agreement">
        <p>
          By creating an account, signing in, browsing {LEGAL_WEBSITE}, or purchasing a paid plan,
          you agree to these Terms & Conditions, our{" "}
          <LegalNoticeLink to={legalPath("/privacy")} newTab={newTab}>
            Privacy Policy
          </LegalNoticeLink>
          ,{" "}
          <LegalNoticeLink to={legalPath("/refund")} newTab={newTab}>
            Cancellation & Refund Policy
          </LegalNoticeLink>
          , and{" "}
          <LegalNoticeLink to={legalPath("/shipping")} newTab={newTab}>
            Shipping Policy
          </LegalNoticeLink>
          . If you do not agree, do not use the platform.
        </p>
      </LegalSection>

      <LegalSection title="The platform">
        <p>
          One Stop Placement Prep is a digital placement-preparation platform. It provides
          company insights, AI mock interviews, PrepPath study plans, resources, and related tools.
          It is not a university, employer, or placement office, and it does not guarantee
          internships, jobs, or interview outcomes.
        </p>
      </LegalSection>

      <LegalSection title="No placement guarantee">
        <p>
          Our platform does not guarantee placements, internships, job offers, or any hiring
          outcome. We prepare you well for recruitment processes, help make you interview-ready,
          and aim to boost your confidence through practice, insights, and preparation tools.
          Final selection decisions rest solely with employers and your college placement
          processes.
        </p>
      </LegalSection>

      <LegalSection title="Independent platform disclaimer">
        <p>
          {LEGAL_BRAND} is an independent educational and interview-preparation platform. It is not
          affiliated with, endorsed by, sponsored by, or officially associated with any of the
          companies featured on this website unless expressly stated otherwise.
        </p>
        <p>
          Company names and trademarks belong to their respective owners and are used where
          appropriate to identify the companies being discussed. Any company logos displayed remain
          the property of their respective owners.
        </p>
        <p>
          Interview experiences and recruitment information are provided for educational and
          informational purposes. They may reflect individual candidates’ experiences and may not
          represent official company hiring procedures or current recruitment practices.
        </p>
        <p>
          Our AI mock interviews and preparation materials are independent simulations designed to
          help candidates prepare for recruitment processes. They are not official company
          interviews and do not guarantee selection or employment.
        </p>
      </LegalSection>

      <LegalSection title="AI-generated questions and solutions">
        <p>
          Some questions, solutions, explanations, feedback, PrepPath plans, behavioural-coach
          responses, mock-interview content, and related study material on {LEGAL_BRAND} may be
          generated or assisted by artificial intelligence. AI output can be incomplete, outdated,
          or incorrect.
        </p>
        <p>
          You should independently verify any question, answer, code, solution, or advice before
          relying on it for exams, interviews, coursework, or employment decisions. {LEGAL_BRAND}{" "}
          and {LEGAL_OPERATOR} do not warrant that AI-generated or AI-assisted content is accurate,
          complete, or fit for any particular purpose. Use of such content is at your own risk and
          for educational preparation only.
        </p>
      </LegalSection>

      <LegalSection title="Accounts and eligibility">
        <p>
          You must provide accurate information, keep your login secure, and use the service only
          for your own preparation. You are responsible for activity under your account. We may
          suspend or close accounts that are shared, automated, abusive, or used to scrape or
          redistribute content.
        </p>
        <p>
          Paid accounts are limited to 3 successful sign-ins in any 24-hour period on the same
          email. Free-trial accounts are not subject to this sign-in limit. After the limit is
          reached, further sign-ins on that email are blocked until the 24-hour window ends.
        </p>
      </LegalSection>

      <LegalSection title="User responsibilities">
        <ul className="list-disc space-y-1 pl-5">
          <li>Use the platform lawfully and in line with your college’s academic honesty rules.</li>
          <li>Do not upload malware, attempt to bypass paywalls, or attack our systems.</li>
          <li>Do not copy, sell, or publish paid company content, mock questions, or PrepPath output as your own product.</li>
          <li>
            Treat AI-generated feedback, questions, and solutions as guidance only — verify them
            yourself; they may be wrong.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Security, attacks, and misuse">
        <p>
          Any attempt to compromise the security, integrity, or availability of {LEGAL_BRAND},{" "}
          {LEGAL_OPERATOR}, our users, or our systems is strictly prohibited. This includes, without
          limitation: attempting or facilitating a data breach; unauthorized access to accounts,
          databases, or infrastructure; probing, scanning, or exploiting vulnerabilities; injecting
          or distributing malware, ransomware, spyware, or other harmful code; phishing, credential
          theft, denial-of-service or other attacks; or any similar activity intended to disrupt,
          damage, or steal data or services.
        </p>
        <p>
          If we detect or reasonably suspect such conduct, we may take any action we consider
          necessary, including suspending or permanently terminating accounts, blocking access,
          preserving evidence, notifying affected parties or authorities, pursuing civil remedies,
          and cooperating with law-enforcement or regulatory investigations. You may also face
          liability under applicable Indian cyber and criminal laws.
        </p>
      </LegalSection>

      <LegalSection title="Payment terms">
        <p>
          Paid access on the One Stop Placement Prep platform is sold as one-time plans for six
          months. There is no auto-renewal. Prices are shown in INR on the{" "}
          <LegalNoticeLink to={legalPath("/pricing")} newTab={newTab}>
            Pricing
          </LegalNoticeLink>{" "}
          page. Listed plan amounts are base prices; 18% GST is added at checkout and shown in
          the payment breakdown. Payments are processed by Razorpay.
          Access starts after Razorpay confirms a successful payment. Failed, cancelled, or
          incomplete checkouts do not create access. Paid accounts are limited to 3 successful
          sign-ins in any 24-hour period on the same email.
        </p>
      </LegalSection>

      <LegalSection title="Service conditions">
        <p>
          Free trial access includes teaser company cards (the first company in each category), one
          lifetime free AI mock of any company, and one lifetime free PrepPath plan. Resume builder,
          where offered, remains free. We may change features, limits, or catalogue content. We aim
          for high availability but do not warrant uninterrupted service.
        </p>
      </LegalSection>

      <LegalSection title="Liability and restrictions">
        <p>
          To the fullest extent permitted by Indian law, {LEGAL_OPERATOR} is not liable for loss of
          data, placement outcomes, third-party UPI/card failures, or indirect damages. Our
          aggregate liability for a paid plan is limited to the amount you paid for that plan.
          Content is for education only. We are not liable for decisions you make based on
          AI-generated or AI-assisted questions, solutions, or feedback that turn out to be
          inaccurate.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions:{" "}
          <a className="text-theme-accent underline" href={`mailto:${PLATFORM_CONTACT_EMAIL}`}>
            {PLATFORM_CONTACT_EMAIL}
          </a>
          . See{" "}
          <LegalNoticeLink to={legalPath("/contact")} newTab={newTab}>
            Contact Us
          </LegalNoticeLink>
          .
        </p>
      </LegalSection>
    </>
  );
}

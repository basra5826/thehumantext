import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, H2, LegalPage } from "../LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service · The Human Text",
  description: "The rules for using The Human Text website and API, plans, billing and cancellation.",
};

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms are an agreement between you and AAYHtech, which operates The Human Text (thehumantext.com) and its
        API. By using the service you agree to them. If you do not agree, please do not use the service.
      </p>

      <H2>What the service does</H2>
      <p>
        The Human Text rewrites text you provide into more natural wording while trying to keep its meaning, facts,
        names and numbers. It is a writing tool. Results come from an AI model and can contain mistakes, so always review
        the output before you use it.
      </p>

      <H2>Your account</H2>
      <p>
        You sign in with a Google account and are responsible for activity on your account and any API keys you create.
        Keep API keys secret; tell us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> if you think one was
        exposed, and revoke it from the API page.
      </p>

      <H2>Using it responsibly</H2>
      <p>You agree not to use The Human Text to:</p>
      <ul>
        <li>
          break the rules of your school, employer, publisher or any platform. If your institution does not allow
          AI-assisted writing, it is your responsibility to follow its rules.
        </li>
        <li>create spam, scams, fake reviews, misinformation, or content that is illegal, hateful or harassing;</li>
        <li>violate anyone&apos;s copyright or other rights in the text you submit;</li>
        <li>
          get around word limits, share or resell access, or overload, scrape or attack the service (use the API for
          automated access).
        </li>
      </ul>
      <p>We may suspend or close accounts that break these rules, without refund where the law allows.</p>

      <H2>No guarantees about AI detectors</H2>
      <p>
        AI detectors change often and disagree with each other. We do not promise that rewritten text will pass any
        particular detector, check or review.
      </p>

      <H2>Plans, billing and cancellation</H2>
      <ul>
        <li>Free words for guests and new accounts are set on the site and may change.</li>
        <li>
          The 3-day trial costs $1.99 once and includes the words shown on the Pricing section. Unless you cancel before
          the trial ends, it becomes Pro at $9.99 per month, charged automatically each month until you cancel.
        </li>
        <li>
          You can cancel any time from Manage or cancel on the website. Cancelling stops future charges; your plan stays
          active until the end of the period you paid for.
        </li>
        <li>
          Payments are processed by Stripe. Charges already made are not refundable, except where the law requires a
          refund. If you think you were charged by mistake, email us and we will look into it.
        </li>
        <li>Words do not carry over beyond what your plan states and have no cash value.</li>
        <li>We may change prices with notice; changes apply from your next billing period.</li>
      </ul>

      <H2>Promo codes</H2>
      <p>
        Promo codes add words once per account, may expire or have a limited number of uses, and cannot be exchanged for
        money. We may cancel codes that are misused.
      </p>

      <H2>Your content</H2>
      <p>
        You keep all rights to the text you submit and to the rewritten text. You give us permission to process your text
        only to provide the service. We do not store it or use it to train our models; see the{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <H2>Our service</H2>
      <p>
        The website, the model, the name The Human Text and the design belong to AAYHtech. You may not copy or resell the
        service itself.
      </p>

      <H2>Disclaimer and limits</H2>
      <p>
        The service is provided &quot;as is&quot;, without warranties of any kind, to the extent the law allows. AAYHtech
        is not liable for indirect or consequential losses, or for how you use the output. Our total liability for any
        claim is limited to the amount you paid us in the 12 months before the claim.
      </p>

      <H2>Changes to these terms</H2>
      <p>
        We may update these terms. We will change the date at the top, and for important changes we will let signed-in
        users know on the site. Continuing to use the service after a change means you accept the new terms.
      </p>

      <H2>Contact</H2>
      <p>
        Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}

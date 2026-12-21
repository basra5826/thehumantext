import type { Metadata } from "next";
import { CONTACT_EMAIL, H2, LegalPage } from "../LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy · The Human Text",
  description: "What The Human Text collects, what it never stores, and how to delete your data.",
};

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        The Human Text (thehumantext.com) is operated by AAYHtech (&quot;we&quot;, &quot;us&quot;). This policy explains
        what we collect when you use the website or the API, why, and the choices you have. If anything is unclear,
        write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <H2>The short version</H2>
      <ul>
        <li>We do not store the text you paste or the rewritten text. We only keep a count of words used.</li>
        <li>Your text is not used to train our models and is never sold or shared for advertising.</li>
        <li>We use no advertising trackers. The only cookie keeps you signed in.</li>
      </ul>

      <H2>Your text</H2>
      <p>
        When you press Humanize or call the API, your text is sent to our own rewriting model, which runs on servers we
        rent from Modal. The rewritten text is sent back to your browser or app. We do not save either version in our
        database. The comparison you see (highlighted changes, names and numbers check, sentence rhythm) is calculated in
        your browser.
      </p>

      <H2>What we collect</H2>
      <ul>
        <li>
          <b>Account details</b>, when you sign in with Google: your name, email address and profile picture, as shared
          by Google. We never see your Google password.
        </li>
        <li>
          <b>Usage records</b>: the number of words in each rewrite, the time, and whether it came from the website or the
          API. We use these to count your balance, prevent abuse and understand how the service is used.
        </li>
        <li>
          <b>Guests</b> (not signed in): a random ID stored in your browser and a one-way scrambled (hashed) version of
          your IP address, used only to enforce the free word limit. We do not keep your IP address itself.
        </li>
        <li>
          <b>Payments</b> are handled by Stripe. We never see or store your card number. We keep your Stripe customer and
          subscription IDs and your plan status.
        </li>
        <li>
          <b>API keys</b> are stored only in hashed form; we show you the full key once, when you create it.
        </li>
        <li>
          <b>Promo codes</b>: which codes your account has used, so each code works once per person.
        </li>
      </ul>

      <H2>Who helps us run the service</H2>
      <p>We share data only with the providers needed to run The Human Text, and only for that purpose:</p>
      <ul>
        <li>Vercel (website hosting)</li>
        <li>Convex (database for accounts, balances and usage counts)</li>
        <li>Modal (servers that run our rewriting model)</li>
        <li>Google (sign-in)</li>
        <li>Stripe (payments and subscriptions)</li>
      </ul>
      <p>We do not sell personal information. We may disclose information if the law requires it.</p>

      <H2>How long we keep data</H2>
      <p>
        We keep your account and usage records while your account is open. Payment records may be kept longer where tax
        or accounting rules require it. Guest records hold no name or email and are used only for the free limit.
      </p>

      <H2>Your choices</H2>
      <p>
        You can ask us to show, correct or delete your personal data, or to close your account, by emailing{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address you sign in with. You can cancel a
        subscription at any time from Manage or cancel on the website. You can also remove The Human Text&apos;s access to
        your Google account in your Google account settings.
      </p>

      <H2>Children</H2>
      <p>The Human Text is not meant for children under 13, and we do not knowingly collect their data.</p>

      <H2>Security</H2>
      <p>
        Connections to the site and API are encrypted (HTTPS). Access to our admin tools is limited to verified staff
        accounts, and every admin change is logged. No system is perfectly secure, but we work to protect your data.
      </p>

      <H2>Changes</H2>
      <p>
        If we change this policy, we will update the date at the top. For important changes we will let signed-in users
        know on the site.
      </p>
    </LegalPage>
  );
}

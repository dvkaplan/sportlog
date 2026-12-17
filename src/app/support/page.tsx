import Link from "next/link";
import type { Metadata } from "next";
import { PolicyPage, Section } from "@/components/Policy";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Support: ${SITE_NAME}` };

export default function SupportPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <PolicyPage kicker="Support" title="Help and contact" dated={false}
      intro={<>Questions, problems or feedback about {SITE_NAME} on the web or in the iPhone app: write to {mail}. A person reads every message.</>}>
      <Section n={1} title="Reporting a post or a person">
        <p>Every review, comment, debate, list and profile has a <strong>Report</strong> link. Tap it, pick a reason and send. Reports are reviewed by a person, and we aim to act within 24 hours. You can also write to {mail} with a link to what you saw.</p>
      </Section>
      <Section n={2} title="Blocking someone">
        <p>Open their profile and choose <strong>Block</strong>. You stop seeing what they post, and they can no longer notify you. You can unblock people from your account page.</p>
      </Section>
      <Section n={3} title="Notifications">
        <p>The app can notify you when someone follows you, likes or comments on your review, likes your list or replies to you. To turn them off, open your phone&apos;s Settings, choose Notifications, then {SITE_NAME}. Signing out of the app also stops them on that phone.</p>
      </Section>
      <Section n={4} title="Password and sign-in">
        <p>Forgot your password? On the <Link href="/auth">sign-in page</Link>, choose &ldquo;Forgot your password?&rdquo; and we email you a link to set a new one. To change the email address on your account, write to {mail} from the address you signed up with.</p>
      </Section>
      <Section n={5} title="Deleting your account">
        <p>Open <Link href="/profile">your account page</Link>, scroll to Account and choose <strong>Delete account</strong>. Your account, username and everything you posted are removed straight away and cannot be brought back. If you cannot sign in, write to {mail} and we will delete it for you.</p>
      </Section>
      <Section n={6} title="Wrong score, missing game or other data problem">
        <p>Scores and schedules update overnight. If something is still wrong a day later, send us the page link and what looks off, and we will fix it.</p>
      </Section>
      <Section n={7} title="More">
        <p>See the <Link href="/terms">terms of use</Link> and the <Link href="/privacy">privacy policy</Link>.</p>
      </Section>
    </PolicyPage>
  );
}

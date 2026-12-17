import Link from "next/link";
import type { Metadata } from "next";
import { PolicyPage, Section } from "@/components/Policy";
import { CONTACT_EMAIL, MIN_AGE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Privacy policy: ${SITE_NAME}` };

export default function PrivacyPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <PolicyPage kicker="Privacy policy" title="What we know about you"
      intro={<>This explains what {SITE_NAME} collects, what other people can see, who else handles it, and how to delete it. The short version: we collect what you give us to run the site, we do not sell it, and there are no advertising or analytics trackers.</>}>
      <Section n={1} title="Who runs Sportlog">
        <p>{SITE_NAME} is an independent fan project run from the United States. It is responsible for the information described here. This policy covers the {SITE_NAME} website and its apps. For anything about your information, write to {mail}.</p>
      </Section>
      <Section n={2} title="What we collect, and how">
        <ul>
          <li><strong>Account details you type in.</strong> Your email address and a password when you sign up. The password is stored in scrambled form by our sign-in provider. We cannot read it.</li>
          <li><strong>Your username,</strong> which you choose.</li>
          <li><strong>What you post and do, as you do it.</strong> Ratings, reviews, lists, comments, debates, votes, likes, the people, teams and players you follow, the people you block, and reports you send.</li>
          <li><strong>Technical records, collected automatically.</strong> Like every website, our hosting provider keeps short-lived logs of requests. They include your IP address, browser type and the page asked for. We use them only to keep the site running and to stop abuse.</li>
          <li><strong>A notification token, if you allow notifications in the app.</strong> Your phone gives the {SITE_NAME} app a token so we can send you notifications. It is linked to your account, used for nothing else, and removed when you sign out or delete your account. You can turn notifications off at any time in your phone&apos;s settings.</li>
          <li><strong>Page view counts.</strong> We count how often a player, team or event page is opened so we can show what is trending. The count is not linked to you.</li>
        </ul>
        <p>We do not collect your precise location, contacts, photos, payment details or advertising identifiers. We do not buy information about you from anyone.</p>
      </Section>
      <Section n={3} title="What other people can see">
        <p><strong>Public:</strong> your username, ratings, reviews, lists you mark public, comments, debates, likes, and which people you follow.</p>
        <p><strong>Private:</strong> your email address, your password, lists you mark private, the teams and players you follow, and who you have blocked. Reports you send are seen only by {SITE_NAME} moderators.</p>
      </Section>
      <Section n={4} title="How we use it, and why">
        <ul>
          <li><strong>To provide the service you signed up for:</strong> sign you in, save and show your posts, build feeds, rankings and trending lists, and tell you when someone follows you or responds to something you posted.</li>
          <li><strong>To keep the site safe,</strong> which we have a legitimate interest in doing: prevent spam and abuse, enforce posting limits, review reports, and remove content or accounts that break the <Link href="/terms">terms</Link>.</li>
          <li><strong>To contact you about your account,</strong> such as confirming your email address or resetting your password. We do not send marketing email.</li>
          <li><strong>To meet legal duties,</strong> when the law requires us to keep or hand over information.</li>
        </ul>
        <p>We do not sell your information. We do not share it for advertising. We do not use it to build a profile of you for anyone else, and no automated system makes decisions about you that have legal effects.</p>
      </Section>
      <Section n={5} title="Who else handles it">
        <p>These companies process information for us so the site and its apps can run. They may use it only to provide their service to {SITE_NAME}, under their own data protection terms, and must protect it at least as well as this policy promises:</p>
        <ul>
          <li><strong>Supabase</strong> stores the database, handles sign-in and sends account emails.</li>
          <li><strong>Vercel</strong> hosts the site and keeps the technical records described above.</li>
          <li><strong>Apple</strong> delivers notifications to iPhones. Apple receives the notification token and the text of the notification, such as &ldquo;@someone liked your review&rdquo;.</li>
        </ul>
        <p>Pages also show pictures and logos loaded directly from sports data providers, including ESPN, TheSportsDB, Wikipedia and league websites. When your browser loads a picture, that provider sees your IP address and browser type, as with any website that shows images from elsewhere. We do not send them your account details.</p>
        <p>We will hand over information if the law requires it, or if it is needed to protect someone from serious harm. If {SITE_NAME} is ever taken over by another operator, your information would move with it under this policy, and we would tell you first.</p>
      </Section>
      <Section n={6} title="Cookies, storage and tracking">
        <p>{SITE_NAME} keeps you signed in by saving a sign-in token in your browser&apos;s storage. It is needed for the site to work, and signing out removes it.</p>
        <p>{SITE_NAME} has no advertising or analytics code from other companies, and it does not follow you across other websites. Because there is no tracking to turn off, the site behaves the same whether or not your browser sends a Do Not Track or Global Privacy Control signal.</p>
      </Section>
      <Section n={7} title="Where it is kept and how it is protected">
        <p>Your information is stored on our providers&apos; servers in the United States and in other countries where they operate. If you use {SITE_NAME} from elsewhere, your information will be transferred to and stored in those countries, whose privacy laws may differ from yours.</p>
        <p>Connections to {SITE_NAME} are encrypted. Passwords are never stored in readable form. The database has rules so that only you can change what you posted, only you and {SITE_NAME} moderators can remove it, and private items are readable only by you.</p>
        <p>No website can promise perfect security. If we learn of a breach that affects your information, we will tell you by email and on the site without undue delay, and notify the authorities where the law requires it.</p>
      </Section>
      <Section n={8} title="How long we keep it">
        <p>We keep your account and what you posted until you delete them. Deleting a rating, review, list, comment or debate removes it straight away. Deleting your account removes your account, username and everything you posted, straight away.</p>
        <p>Technical records are kept by our hosting provider for a short period and then expire. Copies of deleted information may remain in routine backups for a limited time before they are overwritten.</p>
      </Section>
      <Section n={9} title="Your choices and rights">
        <p>Wherever you live, you can:</p>
        <ul>
          <li><strong>See and change</strong> your username, lists and posts on the site.</li>
          <li><strong>Delete</strong> any post, or your whole account, from <Link href="/profile">your account page</Link>.</li>
          <li><strong>Ask us</strong> for a copy of your information, to correct it, to delete it, to stop using it in a particular way, or to change the email address on your account, by writing to {mail} from that address. We answer within 30 days and never charge for it.</li>
        </ul>
        <p>Using these rights will never get you worse treatment. Where we rely on your consent, you can withdraw it at any time by deleting the content or your account.</p>
        <p><strong>If you live in the European Economic Area, the United Kingdom or Switzerland,</strong> you also have the right to object to how we use your information and to complain to your local data protection authority.</p>
        <p><strong>If you live in California or another US state with a privacy law,</strong> you have the right to know what we collect, to correct it and to delete it, as described above. We do not sell or share personal information as those laws define the terms, so there is nothing to opt out of.</p>
      </Section>
      <Section n={10} title="Children">
        <p>{SITE_NAME} is not for children under {MIN_AGE}, and we do not knowingly collect information from them. If we learn that a child under {MIN_AGE} has an account, we delete it and everything in it. If you believe a child under {MIN_AGE} has an account, write to {mail}.</p>
      </Section>
      <Section n={11} title="Changes and contact">
        <p>The date this policy took effect is shown at the top of the page. If it changes in a way that matters, we will post a notice on the site before the change takes effect.</p>
        <p>Questions or complaints: {mail}. See also the <Link href="/terms">terms of use</Link>.</p>
      </Section>
    </PolicyPage>
  );
}

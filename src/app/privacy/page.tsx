import Link from "next/link";
import type { Metadata } from "next";
import { PolicyPage, Section } from "@/components/Policy";
import { CONTACT_EMAIL, MIN_AGE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Privacy policy: ${SITE_NAME}` };

export default function PrivacyPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <PolicyPage kicker="Privacy policy" title="What we know about you"
      intro={<>This explains what {SITE_NAME} collects, what other people can see, and how to delete it. The short version: we collect what you give us to run the site, we do not sell it, and there are no advertising trackers.</>}>
      <Section n={1} title="What we collect">
        <ul>
          <li><strong>Account details.</strong> Your email address and a password. The password is stored in scrambled form by our sign-in provider; we cannot read it.</li>
          <li><strong>Your username.</strong></li>
          <li><strong>What you post and do.</strong> Ratings, reviews, lists, comments, debates, votes, likes, the people, teams and players you follow, the people you block, and reports you send.</li>
          <li><strong>Technical records.</strong> Like every website, our hosting provider keeps short-lived logs of requests, which include your IP address and browser type.</li>
          <li><strong>Page view counts.</strong> We count how often a player, team or event page is opened so we can show what is trending. The count is not linked to you.</li>
        </ul>
        <p>We do not collect your location, contacts, photos, payment details or advertising identifiers.</p>
      </Section>
      <Section n={2} title="What other people can see">
        <p><strong>Public:</strong> your username, ratings, reviews, lists you mark public, comments, debates, likes, and which people you follow.</p>
        <p><strong>Private:</strong> your email address, your password, lists you mark private, the teams and players you follow, and who you have blocked. Reports you send are seen only by {SITE_NAME} moderators.</p>
      </Section>
      <Section n={3} title="How we use it">
        <p>To run the site: sign you in, show your posts, build feeds and rankings, prevent spam and abuse, and review reports. We may email you about your account, such as a password reset. We do not send marketing email.</p>
        <p>We do not sell your information and we do not share it for advertising.</p>
      </Section>
      <Section n={4} title="Who else handles it">
        <ul>
          <li><strong>Supabase</strong> stores the database and handles sign-in.</li>
          <li><strong>Vercel</strong> hosts the site.</li>
        </ul>
        <p>Pages also load pictures and logos directly from sports data providers (including ESPN, TheSportsDB, Wikipedia and league websites). When your browser loads a picture, that provider sees your IP address, as with any website that shows images from elsewhere.</p>
        <p>We will hand over information if the law requires it.</p>
      </Section>
      <Section n={5} title="Cookies and storage on your device">
        <p>{SITE_NAME} keeps you signed in by saving a sign-in token in your browser&apos;s storage. It does not use advertising or analytics cookies.</p>
      </Section>
      <Section n={6} title="Deleting your information">
        <p>You can delete any rating, review, list, comment or debate you posted. You can delete your whole account from <Link href="/profile">your account page</Link>. That removes your account, username and everything you posted, straight away. Copies may remain in routine backups for a short time before they expire.</p>
        <p>You can also ask us for a copy of your information, or ask us to correct or delete it, by writing to {mail}.</p>
      </Section>
      <Section n={7} title="Children">
        <p>{SITE_NAME} is not for children under {MIN_AGE}, and we do not knowingly collect information from them. If you believe a child under {MIN_AGE} has an account, write to {mail} and we will remove it.</p>
      </Section>
      <Section n={8} title="Changes and contact">
        <p>If this policy changes in a way that matters, we will say so on the site. Questions: {mail}. See also the <Link href="/terms">terms of use</Link>.</p>
      </Section>
    </PolicyPage>
  );
}

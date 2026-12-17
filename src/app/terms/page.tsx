import Link from "next/link";
import type { Metadata } from "next";
import { PolicyPage, Section } from "@/components/Policy";
import { CONTACT_EMAIL, MIN_AGE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Terms of use: ${SITE_NAME}` };

export default function TermsPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <PolicyPage kicker="Terms of use" title={`Using ${SITE_NAME}`}
      intro={<>{SITE_NAME} is a place to rate, review and argue about sports. These are the rules for using it. By creating an account or using the site you agree to them.</>}>
      <Section n={1} title="Who can use it">
        <p>You must be at least {MIN_AGE} years old, or older if the law where you live sets a higher age for using a service like this. If you are under 18, use {SITE_NAME} only with a parent or guardian&apos;s permission.</p>
        <p>You are responsible for your account and for keeping your password to yourself. One person, one account.</p>
      </Section>
      <Section n={2} title="What you post">
        <p>Your ratings, reviews, lists, comments, debates and username are yours. By posting them you give {SITE_NAME} a free, worldwide, non-exclusive permission to store them, show them to other people on the site and in its apps, and feature them when showing people what {SITE_NAME} is. That permission ends when you delete the post or your account.</p>
        <p>Only post what you have the right to post. Do not paste in someone else&apos;s article, photo or other work.</p>
        <p>Most of what you post is public. Do not post anything you want kept private.</p>
        <p>You can delete your own posts at any time, and you can delete your whole account from <Link href="/profile">your account page</Link>.</p>
      </Section>
      <Section n={3} title="What is not allowed">
        <p>{SITE_NAME} is for strong opinions about sports. Trash talk about teams, players and takes is part of that. The following are not, and {SITE_NAME} does not tolerate them:</p>
        <ul>
          <li>Threatening, stalking or harassing another person, or encouraging others to.</li>
          <li>Threats of violence or sexual violence.</li>
          <li>Sexual content, and any content that sexualizes or exploits children.</li>
          <li>Posting someone&apos;s private information without their permission.</li>
          <li>Pretending to be another person, a team or a league.</li>
          <li>Spam, scams, advertising, or links to malware.</li>
          <li>Anything illegal, or that infringes someone else&apos;s rights.</li>
          <li>Abusing the service itself: automated posting, scraping, creating accounts in bulk, or trying to get around limits, blocks or bans.</li>
        </ul>
      </Section>
      <Section n={4} title="Reports, blocking and enforcement">
        <p>Every review, comment, debate, list and profile has a <strong>Report</strong> link. Reports are reviewed by a person, and we aim to act on them within 24 hours.</p>
        <p>You can <strong>block</strong> any user from their profile. You will stop seeing their reviews and comments. They are not told.</p>
        <p>We may remove any content and suspend or close any account that breaks these terms, with or without notice. Serious cases, including threats and anything involving children, may be reported to the authorities.</p>
        <p>If you think we removed something or closed your account by mistake, write to {mail} and a person will look at it again.</p>
      </Section>
      <Section n={5} title="Copyright complaints">
        <p>If you believe something posted on {SITE_NAME} copies your work without permission, write to {mail} with: what the work is, the address of the page where it appears on {SITE_NAME}, your name and contact details, a statement that you believe in good faith the use is not authorized, and a statement that your notice is accurate and that you are the owner or act for the owner. We remove material that infringes, and we close the accounts of people who repeatedly post it.</p>
      </Section>
      <Section n={6} title="Sports data, names and images">
        <p>Scores, schedules, statistics, photos and headlines come from third-party sources and may be late, incomplete or wrong. Do not rely on them for betting or any decision that matters.</p>
        <p>{SITE_NAME} is an independent fan project. It is not affiliated with, endorsed by or sponsored by any league, team, player, fighter, promotion or media company. Team and league names, logos and photos belong to their owners and appear only to identify what is being discussed. If you own something shown here and want it removed, write to {mail}.</p>
      </Section>
      <Section n={7} title="No guarantees">
        <p>{SITE_NAME} is provided as it is, without warranties of any kind. It may change, break or go offline, and content may be lost. To the fullest extent the law allows, {SITE_NAME} and the people who run it are not liable for any indirect or consequential loss arising from your use of it.</p>
        <p>Opinions in reviews, comments and debates belong to the people who wrote them, not to {SITE_NAME}.</p>
        <p>Nothing in these terms takes away rights the law gives you that cannot be signed away.</p>
      </Section>
      <Section n={8} title="Leaving, and changes to these terms">
        <p>You can stop using {SITE_NAME} and delete your account at any time. We can end or limit your access if you break these terms.</p>
        <p>These terms may change as the site grows. If a change is significant we will post a notice on the site before it takes effect. Continuing to use {SITE_NAME} after a change means you accept the new terms.</p>
      </Section>
      <Section n={9} title="Governing law">
        <p>These terms are governed by the laws of the State of New York, United States. Any dispute that cannot be settled by writing to us will be heard in the state or federal courts located in New York.</p>
        <p>If you live outside the United States, you keep any consumer protections that the law where you live says cannot be taken away.</p>
      </Section>
      <Section n={10} title="Contact">
        <p>Questions, complaints or requests: {mail}. See also the <Link href="/privacy">privacy policy</Link>.</p>
      </Section>
    </PolicyPage>
  );
}

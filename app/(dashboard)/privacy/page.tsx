import {
  LegalPage,
  LegalSection,
  ReachUs,
} from "@/components/legal/legal-page";
import { MIN_AGE, OPERATOR } from "@/lib/legal/legal";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Hatag collects, who can see it, and how to delete it.",
};

// Every statement here must match what the app does. Update it in the same
// change that collects, shows, shares or deletes something differently.
export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="This page explains what Hatag collects about you, who can see it, how long we keep it, and what you can ask us to do. We do not sell your data, show ads or track you on other sites."
    >
      <LegalSection title="Who runs Hatag">
        <p>
          Hatag is run by {OPERATOR.name}. They are responsible for your personal
          data, and “we” in this policy means them. For any question or request
          about your data, <ReachUs />.
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <ul>
          <li>
            <strong>Your account:</strong> your first and last name, email
            address and password. The password is stored in a scrambled form that
            we cannot read. We also create a username from your name.
          </li>
          <li>
            <strong>Your profile:</strong> your bio, if you write one.
          </li>
          <li>
            <strong>Items you post:</strong> the title, description, category,
            photos, and the province, city and barangay. We do not ask for your
            street address. Your browser removes the location data saved inside a
            photo before it is uploaded.
          </li>
          <li>
            <strong>What you do in Hatag:</strong> your claims, the notes you
            write on them and what happened to them, who you said salamat to,
            the items you save, your messages and which ones you have read, your
            notifications, the people you block, and the reports you send.
          </li>
          <li>
            <strong>Technical records:</strong> the companies that host Hatag
            record details such as your IP address, your browser and the time of
            a visit or login.
          </li>
        </ul>
        <p>
          Your name, email address and password are needed to create an account.
          Please do not put sensitive details, such as your health, religion or
          ID numbers, in your bio, items, notes or messages.
        </p>
      </LegalSection>

      <LegalSection title="How we use it">
        <ul>
          <li>To log you in and keep your account secure.</li>
          <li>To show your items and handle claims on them.</li>
          <li>To deliver messages and notifications inside Hatag.</li>
          <li>
            To review reports, stop scams and abuse, and take down items that
            break the <Link href="/terms">terms</Link>.
          </li>
          <li>To find and fix problems with the site.</li>
          <li>To do what the law requires.</li>
        </ul>
        <p>
          We use your data because you agree to this when you sign up, because we
          need it to provide Hatag to you, and because we need to keep Hatag
          safe. No computer program makes decisions about you: owners choose who
          gets their items, and a person reviews reports.
        </p>
      </LegalSection>

      <LegalSection title="Who can see it">
        <ul>
          <li>
            <strong>Everyone, even without an account:</strong> your name,
            username, bio, the month you joined, and the items you post, with
            their photos, their province, city and barangay, and whether they
            are still available. They also see how many people said salamat to
            you, but not who. Search engines and other apps may keep copies of
            public pages.
          </li>
          <li>
            <strong>The owner of an item you claim:</strong> your name, your
            claim and your note, and whether you said salamat. Nobody else can see who asked for an item or who got it,
            except we who run Hatag.
          </li>
          <li>
            <strong>The person you chat with:</strong> the messages in that chat.
            They cannot see whether you have read theirs.
          </li>
          <li>
            <strong>Only you, and we who run Hatag:</strong> your email address,
            notifications, saved items and the people you block. We never tell anyone who
            reported them.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="When we read messages">
        <p>
          Messages are private between the two people in a chat, but they are not
          end-to-end encrypted, so we are able to read them. We only do so to
          review a report, to deal with a safety or security problem, or when the
          law requires it. A report about a person gives us a copy of the last 20
          messages in the chat. A report about an item gives us a copy of the
          item.
        </p>
      </LegalSection>

      <LegalSection title="Companies that help us run Hatag">
        <ul>
          <li>
            <strong>Supabase</strong> stores the accounts, the data and the
            photos, on servers in Singapore. Read{" "}
            <a href="https://supabase.com/privacy">its privacy policy</a>.
          </li>
          <li>
            <strong>Vercel</strong> runs the website, and may use servers in
            other countries. Read{" "}
            <a href="https://vercel.com/legal/privacy-notice">
              its privacy policy
            </a>
            .
          </li>
        </ul>
        <p>
          This means your data is stored and handled outside the Philippines. We
          give data to anyone else only when the law requires it, or when it is
          needed to protect someone from harm.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use cookies only to keep you logged in. Your browser also remembers
          whether you chose light or dark mode, and what you typed into an item
          that you did not post yet, without its photos. That text stays on your
          device until you post the item, start over or log out. There are no
          advertising or tracking cookies.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <ul>
          <li>
            <strong>Messages:</strong> 6 months after they were sent.
          </li>
          <li>
            <strong>Notes on claims:</strong> 30 days after the claim ended.
          </li>
          <li>
            <strong>Items you delete:</strong> nobody can open them anymore, and
            we remove their photos right away. The rest, with the claims on
            them, goes 30 days later. Until then, people who claimed the item
            still see its title. A salamat you received for it still counts.
          </li>
          <li>
            <strong>Everything else in your account:</strong> until you delete
            your account.
          </li>
          <li>
            <strong>Reports:</strong> for as long as we need them to keep people
            safe, with the copies inside them, even after an account is deleted.
            We also keep the photos of an item that we took down, as evidence,
            until its owner deletes their account.
          </li>
          <li>
            <strong>Technical records:</strong> our hosting companies keep them
            for their own set periods.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Deleting your account">
        <p>
          You can delete your account at any time in{" "}
          <Link href="/settings">Settings</Link>. It happens right away and
          cannot be undone. It removes your profile, items, photos, claims, notes,
          saved items and notifications, and every salamat you gave or
          received.
        </p>
        <p>
          People you chatted with keep the messages, under the name “Deleted
          user”, until the messages are 6 months old. Reports stay too, as
          explained above. If you cannot log in, <ReachUs />.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          Under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173),
          you have the right to:
        </p>
        <ul>
          <li>know how your data is used</li>
          <li>get a copy of it, in a format you can use elsewhere</li>
          <li>have mistakes corrected</li>
          <li>object to how it is used, or take back your consent</li>
          <li>have it deleted or blocked</li>
          <li>claim compensation if you were harmed by its misuse</li>
          <li>
            complain to the{" "}
            <a href="https://privacy.gov.ph">National Privacy Commission</a>
          </li>
        </ul>
        <p>
          You can change your name and bio yourself in{" "}
          <Link href="/profile/edit">your profile</Link>. For anything else, <ReachUs />. We may ask you to show that the account is yours.
        </p>
      </LegalSection>

      <LegalSection title="How we protect it">
        <p>
          Connections to Hatag are encrypted, and the database checks who may see
          and change each record. No website is perfectly safe. If a data breach
          puts you at risk, we will tell you and the National Privacy Commission
          as the law requires.
        </p>
      </LegalSection>

      <LegalSection title="Age">
        <p>
          Hatag is for people aged {MIN_AGE} and over. If you think a younger
          person has an account, <ReachUs /> and we will delete it.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this policy">
        <p>
          When we change this policy, we update this page and the date at the top.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

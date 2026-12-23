import {
  ContactEmail,
  LegalPage,
  LegalSection,
} from "@/components/legal/legal-page";
import { MIN_AGE, OPERATOR } from "@/lib/legal/legal";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms",
  description: "The rules for giving and receiving items on Hatag.",
};

export default function Terms() {
  return (
    <LegalPage
      title="Terms"
      intro="Hatag helps neighbors give away things they no longer need, for free. These are the rules for using it. By creating an account, you agree to them."
    >
      <LegalSection title="Who runs Hatag">
        <p>
          Hatag is run by {OPERATOR.name}. In these terms, “we” means{" "}
          {OPERATOR.name}. You can reach us at <ContactEmail />.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <ul>
          <li>You must be {MIN_AGE} or older.</li>
          <li>Use your real name, and do not pretend to be someone else.</li>
          <li>
            Keep your password to yourself. Tell us if you think someone else used
            your account.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Everything is free">
        <p>
          Items on Hatag are gifts. Do not sell or trade them here, and do not ask
          for money, a deposit, a fee or a favor in return. If someone asks you to
          pay, do not send anything, and report them.
        </p>
      </LegalSection>

      <LegalSection title="Giving an item">
        <ul>
          <li>Post only things that are yours to give away.</li>
          <li>
            Describe the item honestly, with your own photos, and mention any
            damage or missing parts.
          </li>
          <li>
            You choose who gets it. Do not choose or reject people because of
            things like their religion, sex, disability or where they come from.
          </li>
          <li>
            Mark it as claimed only after you have handed it over. That cannot be
            undone.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Claiming an item">
        <ul>
          <li>
            A claim is not a promise that you will get the item. The owner
            decides, and can cancel a reservation.
          </li>
          <li>
            Withdraw your claim if you no longer want the item or cannot pick it
            up.
          </li>
          <li>Check the item before you take it home.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What you cannot post">
        <ul>
          <li>Food and drinks, including milk formula</li>
          <li>Medicine and vitamins</li>
          <li>Alcohol, cigarettes, vapes and drugs</li>
          <li>Weapons, ammunition, fireworks and explosives</li>
          <li>Live animals</li>
          <li>Stolen or fake goods</li>
          <li>Items that were recalled or are not safe to use</li>
          <li>Sexual content or items</li>
          <li>IDs, documents or accounts with personal information</li>
          <li>Anything else that is illegal to own or give away</li>
        </ul>
      </LegalSection>

      <LegalSection title="How to treat others">
        <ul>
          <li>Do not harass, threaten, insult or deceive anyone.</li>
          <li>Do not send spam or advertise.</li>
          <li>Do not share someone’s personal details without their consent.</li>
          <li>
            Do not try to break into Hatag, overload it or collect its data with
            automated tools.
          </li>
        </ul>
        <p>
          You can block a person in your chat with them, and report a person or an
          item. Please report honestly.
        </p>
      </LegalSection>

      <LegalSection title="Meeting safely">
        <p>
          Hatag only connects people. We do not check who they are, inspect the
          items, or take part in the hand-over. You decide who to meet and what to
          accept, at your own risk.
        </p>
        <ul>
          <li>Meet in a public place during the day, if you can.</li>
          <li>Tell someone where you are going, or bring a companion.</li>
          <li>Do not put your home address in an item’s description.</li>
          <li>In an emergency, call 911.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your photos and text">
        <p>
          What you post stays yours. You allow us to store it, resize it and show
          it in Hatag and in previews of Hatag links, only to run the site. Post
          only photos and text that you have the right to use.
        </p>
      </LegalSection>

      <LegalSection title="When rules are broken">
        <p>
          We may take down an item, or suspend or delete an account, when someone
          breaks these terms or puts others at risk. If you think we made a
          mistake, write to <ContactEmail />.
        </p>
      </LegalSection>

      <LegalSection title="What we are responsible for">
        <p>
          Hatag is a free community service. We provide it as it is, and cannot
          promise that it will always work or be free of mistakes. As far as the
          law allows, we are not responsible for the items people give, what users
          say or do, or loss or harm that comes from a hand-over. Nothing in these
          terms takes away rights that the law gives you.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account">
        <p>
          You can stop using Hatag at any time. The{" "}
          <Link href="/privacy">privacy policy</Link> explains how to delete your
          account and what happens to your data.
        </p>
      </LegalSection>

      <LegalSection title="Changes and the law">
        <p>
          We may change these terms. When we do, we update this page and the date
          at the top. If you keep using Hatag after that, the new terms apply to
          you. The laws of the Philippines apply to these terms.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

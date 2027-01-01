import { Page } from "@/components/Page";
import { site } from "@/data/site";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/privacy/", "Privacy policy", "What this website does and does not know about you.");

export default function Privacy() {
  return (
    <Page>
      <article className="prose">
        <h1>Privacy policy</h1>
        <p className="text-ice/70">Last changed on 1 January 2027.</p>

        <p>
          This website is a few static pages about {site.name}. It has no accounts, forms, ads, analytics or
          cookies, and we do not collect anything about you when you visit.
        </p>

        <h2>What your browser keeps</h2>
        <p>
          The home page saves one note in your browser&rsquo;s session storage, called <code>llc-intro</code>, so the
          opening animation does not replay every time you come back to the page. It says only that you have seen it,
          it never leaves your device, and your browser deletes it when you close the tab.
        </p>

        <h2>What the hosting company sees</h2>
        <p>
          To send you a page, any web server has to receive your IP address, the address of the page and some details
          about your browser. This site is hosted by Vercel, which may keep these in its logs for a time, under{" "}
          <a className="link" href="https://vercel.com/legal/privacy-policy">its own privacy policy</a>. We do not use
          them to find out who you are.
        </p>

        <h2>Links to other sites</h2>
        <p>
          Our results and the team page link to CTFtime, and the write-ups link to their authors&rsquo; pages. Once you follow a link, that site&rsquo;s own privacy policy
          applies. Nothing from other sites loads on our pages before you click.
        </p>

        <h2>If you are named here</h2>
        <p>
          The handles on the team page come from our public CTFtime page, and write-ups carry the name their author uses. If yours is there and you want it changed or
          removed, tell us and we will do it.
        </p>

        <h2>Questions</h2>
        <p>
          {site.email ? (
            <>Write to <a className="link" href={`mailto:${site.email}`}>{site.email}</a>.</>
          ) : (
            <>Reach us through the links at the bottom of this page.</>
          )}{" "}
          If any of this changes, we will update this page and the date at the top.
        </p>
      </article>
    </Page>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Page } from "@/components/Page";
import { writeups } from "@/content/writeups";
import { pageMeta } from "@/lib/meta";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => writeups.map(({ slug }) => ({ slug }));

async function find({ params }: Props) {
  const { slug } = await params;
  return writeups.find((w) => w.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const { slug, title, description } = await find(props);
  return pageMeta(`/writeups/${slug}/`, `${title}, idktheCTF 2026 write-up`, description);
}

export default async function WriteupPage(props: Props) {
  const { title, category, author, original, pdf, body } = await find(props);
  return (
    <Page>
      <article>
        <h1 className="text-4xl leading-tight font-bold wrap-anywhere sm:text-6xl">{title}</h1>
        <p className="mt-4 mb-10 text-lg text-ice/70">
          {category}, idktheCTF 2026. Written by <a href={author.url} className="link">{author.name}</a>
          {original && <>, and also on <a href={original} className="link">{new URL(original).hostname}</a></>}.
          {pdf && <> <a href={pdf} className="link">Read it as a PDF</a></>}
        </p>
        {body}
      </article>
      <p className="mt-16 text-lg"><Link href="/writeups/" className="link">All write-ups</Link></p>
    </Page>
  );
}

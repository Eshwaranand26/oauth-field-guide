import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allGuides, getGuide } from "@/lib/guides";
import { GuideView } from "@/components/GuideView";

export const dynamicParams = true;

export function generateStaticParams() {
  return allGuides().map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const g = getGuide(slug);
  return g ? { title: `${g.name} OAuth app setup`, description: g.summary } : {};
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) notFound();
  return <GuideView guide={g} />;
}

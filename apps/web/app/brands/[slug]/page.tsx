import Link from "next/link";
import { notFound } from "next/navigation";
import { brands, brandPath } from "@/lib/brand-content";
import { BrandFooter } from "@/components/brand-shell";
import { BrandCommerceProvider } from "@/components/brand-commerce";
import { BrandExperience } from "@/components/brand-experience";
import { BrandHeader } from "@/components/brand-header";
import { brandExperiences } from "@/lib/brand-experiences";
import "@/styles/brand-experiences.css";
import "@/styles/brand-interactions.css";
import "@/styles/brand-purchase.css";
import "@/styles/brand-viewport.css";
export function generateStaticParams() {
  return brands
    .filter(
      ({ slug }) => slug !== "dadli" && brandPath(slug) === `/brands/${slug}`,
    )
    .map(({ slug }) => ({ slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const brand = brands.find((b) => b.slug === slug);
  return { title: `${brand?.name || "برندها"} | بهنوش` };
}
export default async function BrandPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const brand = brands.find((b) => b.slug === slug);
  if (!brand) notFound();
  if (brandExperiences[slug]) {
    return (
      <BrandCommerceProvider>
        <BrandExperience key={slug} brand={brandExperiences[slug]} />
      </BrandCommerceProvider>
    );
  }
  return (
    <BrandCommerceProvider>
      <div className="brand-site brand-subpage">
        <BrandHeader slug={slug} />
        <main id="main">
          <section className="brand-pending">
            <img
              src={`/assets/brand/${slug}.png`}
              alt=""
              width="160"
              height="160"
            />
            <h1>{brand.name}</h1>
            <p>داستان تازه‌ی این خانواده به‌زودی اینجا آغاز می‌شود.</p>
            <Link className="brand-pill" href="/products">
              مشاهده محصولات بهنوش ↖
            </Link>
          </section>
        </main>
        <BrandFooter />
      </div>
    </BrandCommerceProvider>
  );
}

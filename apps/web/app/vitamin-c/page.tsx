import { BottleWine, Droplets, Sparkles } from "lucide-react";
import { BrandCommerceProvider } from "@/components/brand-commerce";
import { BrandHeader } from "@/components/brand-header";
import { BrandProductStage } from "@/components/brand-product-stage";
import { BrandPurchase } from "@/components/brand-purchase";
import { brandExperiences } from "@/lib/brand-experiences";
import "@/styles/brand-experiences.css";
import "@/styles/brand-interactions.css";
import "@/styles/brand-purchase.css";
import "@/styles/vitamin-c.css";

const brand = brandExperiences["vitamin-c"];
const [product] = brand.products;
const assetRoot = "/assets/vitamin-c";

export const metadata = {
  title: "ویتامین سی سینرژی | بهنوش",
  description:
    "نوشابه انرژی‌زای گازدار سینرژی با ویتامین سی و ویتامین‌های گروه ب، در بطری شیشه‌ای ۲۴۰ میلی‌لیتری.",
  alternates: { canonical: "/vitamin-c" },
};

export default function VitaminCPage() {
  return (
    <BrandCommerceProvider>
      <div className="vitamin-page">
        <div className="vitamin-frame">
          <BrandHeader slug={brand.slug} />
          <main id="main">
            <section className="vitamin-hero" aria-labelledby="vitamin-title">
              <div className="vitamin-lead">
                <p className="vitamin-kicker">
                  <span aria-hidden="true" /> سینرژی · بهنوش
                </p>
                <h1 id="vitamin-title">
                  ویتامین <span>سی</span>
                </h1>
                <p className="vitamin-intro">
                  نوشابه انرژی‌زای گازدار سینرژی با ویتامین سی و ویتامین‌های
                  گروه ب.
                </p>
              </div>
              <div className="vitamin-art">
                <div className="vitamin-rings" aria-hidden="true" />
                <div className="vitamin-emblem" aria-hidden="true" />
                <div
                  className="vitamin-latin"
                  dir="ltr"
                  lang="en"
                  aria-hidden="true"
                >
                  VITAMIN<span>C</span>
                </div>
                <div className="vitamin-shadow" aria-hidden="true" />
                <BrandProductStage
                  products={brand.products}
                  product={product}
                  brand={brand.slug}
                  poster={`${assetRoot}/bottle-hero-v1.webp`}
                  controls
                />
              </div>
              <div className="vitamin-buy">
                <BrandPurchase sourceId={product.id} />
              </div>
            </section>

            <dl className="vitamin-facts" aria-label="مشخصات محصول">
              <div>
                <dt>
                  <BottleWine aria-hidden="true" /> بطری شیشه‌ای
                </dt>
                <dd>{product.volume} میلی‌لیتر</dd>
              </div>
              <div>
                <dt>
                  <Sparkles aria-hidden="true" /> ویتامین‌ها
                </dt>
                <dd>
                  <bdi dir="ltr">C · B₂ · B₃ · B₆</bdi>
                </dd>
              </div>
              <div>
                <dt>
                  <Droplets aria-hidden="true" /> نوع نوشیدنی
                </dt>
                <dd>انرژی‌زای گازدار</dd>
              </div>
            </dl>
          </main>
        </div>
      </div>
    </BrandCommerceProvider>
  );
}

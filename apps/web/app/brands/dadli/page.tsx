import { BrandCommerceProvider } from "@/components/brand-commerce";
import { DadliShowroom } from "@/components/dadli-showroom";
import "@/styles/brand-experiences.css";
import "@/styles/brand-interactions.css";
import "@/styles/brand-purchase.css";
import "@/styles/brand-viewport.css";
import "@/styles/dadli-page.css";

export const metadata = { title: "دادلی | بهنوش" };

export default function DadliPage() {
  return (
    <BrandCommerceProvider>
      <main id="main" className="brand-site dadli-page">
        <DadliShowroom />
      </main>
    </BrandCommerceProvider>
  );
}

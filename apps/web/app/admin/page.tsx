import "@/styles/admin.css";
import { Dashboard } from "@/components/admin/dashboard";
import { catalogSuggestions } from "@/lib/catalog-suggestions";
export const metadata = {
  title: "مدیریت فروشگاه | بهنوش",
  icons: { icon: "/assets/brand/behnoush-official.png" },
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  return <Dashboard catalogOptions={catalogSuggestions} />;
}

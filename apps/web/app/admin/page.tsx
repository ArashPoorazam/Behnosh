import "@/styles/admin.css";
import { Dashboard } from "@/components/admin/dashboard";
import { catalogSuggestions } from "@/lib/catalog-suggestions";
export const metadata = {
  title: "مدیریت فروشگاه | بهنوش",
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  return <Dashboard catalogOptions={catalogSuggestions} />;
}

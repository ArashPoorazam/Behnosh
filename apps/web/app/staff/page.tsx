import "@/styles/admin.css";
import { Dashboard } from "@/components/admin/dashboard";
import { catalogSuggestions } from "@/lib/catalog-suggestions";

export const metadata = {
  title: "فضای کار کارکنان | بهنوش",
  icons: { icon: "/assets/brand/behnoush-official.png" },
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return <Dashboard staffWorkspace catalogOptions={catalogSuggestions} />;
}

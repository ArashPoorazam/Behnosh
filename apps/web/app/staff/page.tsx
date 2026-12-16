import "@/styles/admin.css";
import { Dashboard } from "@/components/admin/dashboard";

export const metadata = {
  title: "فضای کار کارکنان | بهنوش",
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return <Dashboard staffWorkspace />;
}

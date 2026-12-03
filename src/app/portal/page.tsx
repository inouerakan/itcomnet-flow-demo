import { notFound } from "next/navigation";
import { PortalDashboard } from "@/components/portal/PortalDashboard";
import { isPortalEnabled } from "@/lib/portal/feature";

export const dynamic = "force-dynamic";

export default function PortalPage() {
  if (!isPortalEnabled()) {
    notFound();
  }
  return <PortalDashboard />;
}

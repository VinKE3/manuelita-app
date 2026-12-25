import { redirect } from "next/navigation";
import { AdminsClient } from "@/features/admins/components/admins-client";
import { listAdmins } from "@/features/admins/services/admin.service";
import { getAdminSession } from "@/lib/security/action-guard";

export const dynamic = "force-dynamic";

export default async function AdminsPage() {
  const session = await getAdminSession();
  if (!session || session.role !== "super_admin") {
    redirect("/dashboard/trabajadores");
  }

  const adminsList = await listAdmins();
  return <AdminsClient initialAdmins={adminsList} currentAdminId={session.userId} />;
}

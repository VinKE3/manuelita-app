import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/security/action-guard";

export default async function HomePage() {
  const session = await getAdminSession();
  if (session) {
    redirect("/dashboard/trabajadores");
  }
  redirect("/login");
}

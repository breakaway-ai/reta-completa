import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current";

export default async function AppHome() {
  const user = await requireUser();
  redirect(user.role === "owner" ? "/app/canchas" : "/app/retas");
}

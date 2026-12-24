import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function currentRole() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, admin: false };
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return { supabase, user, admin: data?.role === "admin" };
}

/** Every /admin page, action and route calls this. Non-admins get a 404 (hiding UI is not security). */
export async function requireAdmin() {
  const { supabase, user, admin } = await currentRole();
  if (!user || !admin) notFound();
  return { supabase, userId: user.id };
}

export async function isAdmin(): Promise<boolean> {
  return (await currentRole()).admin;
}

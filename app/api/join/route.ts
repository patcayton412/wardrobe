import { createHash, timingSafeEqual } from "node:crypto";
import { adminClient, fail } from "@/lib/server";

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function POST(request: Request) {
  const admin = adminClient();
  const invite = process.env.INVITE_CODE?.trim() ?? "";
  if (!admin || invite.length < 12) {
    return fail(503, "New accounts are not set up yet. The invite code must be at least 12 characters.");
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";

  if (!timingSafeEqual(digest(code), digest(invite))) {
    await new Promise((r) => setTimeout(r, 1000)); // slows down guessing
    return fail(403, "That invite code is not right. Check it with the person who invited you.");
  }
  if (!email.includes("@")) return fail(400, "Enter your email address.");
  if (password.length < 8) return fail(400, "Choose a password with at least 8 characters.");

  // Supabase's built-in email only reaches the project's own team, so no confirmation is sent.
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { member: true },
  });
  if (error?.code === "email_exists") return fail(409, "There is already an account with this email. Sign in instead.");
  if (error?.code === "weak_password") return fail(400, "That password is too easy to guess. Choose another.");
  if (error) {
    console.error("join", error);
    return fail(400, "The account could not be made. Check the email address and try again.");
  }
  return Response.json({ ok: true });
}

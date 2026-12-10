import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { loginAction } from "@/lib/auth/actions";

export const metadata: Metadata = { title: "Entrar · LisBOT" };

export default function LoginPage() {
  return <AuthForm mode="login" action={loginAction} />;
}

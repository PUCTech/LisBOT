import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { registerAction } from "@/lib/auth/actions";

export const metadata: Metadata = { title: "Criar conta · LisBOT" };

export default function CadastroPage() {
  return <AuthForm mode="cadastro" action={registerAction} />;
}

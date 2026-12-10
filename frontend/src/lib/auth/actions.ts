"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthFailure, loginUser, registerUser } from "@/lib/api/auth";
import { createSession, destroySession } from "./session";
import {
  normalizeLogin,
  validateLogin,
  validatePassword,
} from "./validation";

/** Estado do formulário: mensagem de erro e o login digitado (para não apagar o campo). */
export type AuthFormState = { error: string; login: string } | null;

const text = (data: FormData, key: string) => {
  const v = data.get(key);
  return typeof v === "string" ? v : "";
};

export async function loginAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const login = normalizeLogin(text(formData, "login"));
  const password = text(formData, "password");
  if (!login || !password) {
    return { error: "Informe o login e a senha.", login };
  }

  try {
    const user = await loginUser(login, password);
    await createSession(user);
  } catch (e) {
    const error = e instanceof AuthFailure ? e.message : "Não foi possível entrar. Tente de novo.";
    return { error, login };
  }
  revalidatePath("/", "layout"); // o histórico da barra lateral é por usuário
  redirect("/"); // fora do try: redirect() funciona lançando uma exceção interna
}

export async function registerAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const login = normalizeLogin(text(formData, "login"));
  const password = text(formData, "password");
  const confirm = text(formData, "confirm");

  const invalid = validateLogin(login) ?? validatePassword(password);
  if (invalid) return { error: invalid, login };
  if (password !== confirm) return { error: "As senhas não são iguais.", login };

  try {
    await registerUser(login, password);
    const user = await loginUser(login, password); // já entra depois de cadastrar
    await createSession(user);
  } catch (e) {
    const error = e instanceof AuthFailure ? e.message : "Não foi possível criar a conta. Tente de novo.";
    return { error, login };
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/login");
}

// Regras de login e senha. O login segue o domínio do back-end (UserDomain.py:
// 8 a 20 caracteres entre a-z, 0-9, _ . @). Usado só no servidor (as ações);
// o navegador recebe a mensagem de erro já pronta.

export const LOGIN_PATTERN = /^[a-z0-9_.@]{8,20}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // limite do bcrypt, caso o back use bcrypt

/** O login é sempre minúsculo, então "Maria.Silva" e "maria.silva" são o mesmo. */
export function normalizeLogin(value: string): string {
  return value.trim().toLowerCase();
}

export function validateLogin(login: string): string | null {
  if (!LOGIN_PATTERN.test(login)) {
    return "O login deve ter de 8 a 20 caracteres, só com letras minúsculas, números, _ . ou @.";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `A senha deve ter pelo menos ${PASSWORD_MIN} caracteres.`;
  if (password.length > PASSWORD_MAX) return `A senha deve ter no máximo ${PASSWORD_MAX} caracteres.`;
  return null;
}

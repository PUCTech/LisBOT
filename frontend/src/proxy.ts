import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { verifySessionValue } from "@/lib/auth/token";

// Proteção de rotas (no Next.js 16 o antigo "middleware" se chama "proxy").
// Sem sessão válida, tudo redireciona para /login. É a primeira barreira;
// a camada de dados (lib/api) confere a sessão de novo, porque o proxy sozinho
// não deve ser a única proteção.

const AUTH_PAGES = ["/login", "/cadastro"];
const PUBLIC_PATHS = [...AUTH_PAGES, "/sessao-expirada"];

export function proxy(request: NextRequest) {
  // Server Actions (enviar mensagem, sair) conferem a sessão dentro da própria
  // ação. Redirecionar aqui quebraria a resposta que o navegador espera.
  if (request.headers.has("next-action")) return NextResponse.next();

  const { pathname } = request.nextUrl;
  const session = verifySessionValue(request.cookies.get(SESSION_COOKIE)?.value);

  if (!session && !PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (session && AUTH_PAGES.includes(pathname)) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Tudo, menos arquivos internos do Next.js e arquivos com extensão (ícones, imagens).
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};

import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";

// Destino quando o back-end recusa o token (sessão expirada). Uma página não
// pode apagar cookies enquanto renderiza, então isso é uma rota: limpa o
// cookie e leva ao login. Sem limpar, o proxy mandaria de volta para o app.
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

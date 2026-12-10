import { getSession } from "@/lib/auth/session";
import { getImage } from "@/lib/api/images";

// Serve as imagens das conversas. Existe como rota (e não como link direto
// para o back) para conferir a sessão e anexar o token do usuário.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return new Response(null, { status: 404 });
  if (!(await getSession())) return new Response(null, { status: 401 });

  let image;
  try {
    image = await getImage(id);
  } catch {
    return new Response(null, { status: 502 });
  }
  if (!image) return new Response(null, { status: 404 }); // inexistente ou de outra pessoa

  return new Response(image.bytes as BodyInit, {
    headers: {
      "Content-Type": image.mime,
      // Só o navegador de quem está logado pode guardar a imagem.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}

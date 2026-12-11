import { Header } from "./Header";

/** Moldura de uma tela: cabeçalho + área rolável + (campo de entrada) + aviso. */
export function PageFrame({
  title,
  children,
  composer,
}: {
  title: string;
  children: React.ReactNode;
  /** Campo de entrada, fixo acima do aviso (só nas telas de conversa). */
  composer?: React.ReactNode;
}) {
  return (
    <>
      <Header title={title} />

      {/* Única região com rolagem: as mensagens. É o destino do "Pular para o conteúdo".
          "relative" prende aqui dentro os textos só para leitores de tela
          (sr-only, que usam position: absolute, como "Você:" e "LisBOT:").
          Sem ele, esses textos se posicionavam em relação à página inteira e
          criavam uma segunda barra de rolagem, que crescia a cada mensagem. */}
      <main
        id="conteudo"
        tabIndex={-1}
        className="relative min-h-0 flex-1 overflow-y-auto focus:outline-none"
      >
        {children}
      </main>

      <div className="shrink-0 pt-2">
        {composer}
        <p className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 text-center text-xs text-muted md:px-8">
          O LisBOT responde com base no material da disciplina e pode cometer
          erros. Confira com seu professor.
        </p>
      </div>
    </>
  );
}

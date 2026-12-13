import ReactMarkdown, { type Components } from "react-markdown";
import { PSEUDOCODE_LANGUAGES } from "@/lib/pseudocode";
import { PseudoCodeBlock } from "./PseudoCodeBlock";

// Cada elemento do markdown ganha o estilo do nosso design system.
// O react-markdown NÃO interpreta HTML bruto por padrão, o que é importante
// porque o texto vem de uma IA.
const components: Components = {
  p: ({ children }) => <p className="leading-7">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-6 leading-7">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-6 leading-7">{children}</ol>,
  h1: ({ children }) => <h2 className="text-xl font-semibold">{children}</h2>,
  h2: ({ children }) => <h3 className="text-lg font-semibold">{children}</h3>,
  h3: ({ children }) => <h4 className="font-semibold">{children}</h4>,
  // Citação (enunciado, trecho do material): barra dourada à esquerda.
  blockquote: ({ children }) => (
    <blockquote className="space-y-2 border-l-4 border-accent pl-4 text-muted">{children}</blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-2"
    >
      {children}
    </a>
  ),
  // Código em linha. Dentro de <pre> o fundo é zerado (ver abaixo).
  code: ({ children }) => (
    <code className="rounded-md bg-surface-strong px-1.5 py-0.5 font-mono text-[0.9em]">
      {children}
    </code>
  ),
  // Blocos cercados (```). Se a linguagem for de pseudocódigo, usamos o
  // cartão especial; qualquer outro código cai no bloco simples.
  pre: ({ node, children }) => {
    const code = node?.children[0];
    if (code?.type === "element" && code.tagName === "code") {
      const classes = code.properties?.className;
      const isPseudocode =
        Array.isArray(classes) &&
        PSEUDOCODE_LANGUAGES.some((lang) => classes.includes(`language-${lang}`));

      if (isPseudocode) {
        const source = code.children
          .map((c) => (c.type === "text" ? c.value : ""))
          .join("")
          .replace(/\n$/, "");
        // O texto depois da linguagem (```pseudocodigo pré-teste) vira o rótulo.
        const meta = (code.data as { meta?: string } | undefined)?.meta;
        return <PseudoCodeBlock code={source} label={meta} />;
      }
    }
    return (
      <pre
        tabIndex={0}
        className="overflow-x-auto rounded-xl focus-visible:outline-2 focus-visible:outline-focus border border-border bg-surface p-4 font-mono text-sm leading-6 [&_code]:bg-transparent [&_code]:p-0"
      >
        {children}
      </pre>
    );
  },
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="space-y-4">
      <ReactMarkdown components={components}>{children}</ReactMarkdown>
    </div>
  );
}

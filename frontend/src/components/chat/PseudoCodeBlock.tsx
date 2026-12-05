import { CopyButton } from "@/components/ui/CopyButton";
import {
  parseBlocks,
  tokenize,
  type CodeNode,
  type TokenKind,
} from "@/lib/pseudocode";

const tokenStyles: Record<TokenKind, string> = {
  keyword: "font-medium text-code-keyword",
  placeholder: "text-muted",
  comment: "italic text-muted",
  string: "",
  text: "",
};

function Line({ text }: { text: string }) {
  return (
    <div className="whitespace-pre">
      {tokenize(text).map((t, i) => (
        <span key={i} className={tokenStyles[t.kind]}>
          {t.text}
        </span>
      ))}
    </div>
  );
}

// Cada "block" vira uma caixa; caixas podem conter outras caixas.
function Nodes({ nodes }: { nodes: CodeNode[] }) {
  return (
    <>
      {nodes.map((node, i) => {
        if (node.kind === "block") {
          return (
            <div
              key={i}
              className="my-1.5 rounded-lg border border-accent/50 bg-bg px-3 py-2"
            >
              <Nodes nodes={node.children} />
            </div>
          );
        }
        return node.text === "" ? (
          <div key={i} className="h-3" aria-hidden="true" />
        ) : (
          <Line key={i} text={node.text} />
        );
      })}
    </>
  );
}

export function PseudoCodeBlock({
  code,
  label,
}: {
  code: string;
  label?: string;
}) {
  const title = label?.trim() || "pseudocódigo";

  return (
    <figure
      aria-label={label?.trim() ? `Pseudocódigo: ${title}` : "Pseudocódigo"}
      className="overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <figcaption className="flex items-center justify-between border-b border-border py-1 pl-4 pr-2 text-xs text-muted">
        <span>{title}</span>
        <CopyButton text={code} label="Copiar pseudocódigo" />
      </figcaption>
      <div
        tabIndex={0}
        className="overflow-x-auto p-4 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <Nodes nodes={parseBlocks(code)} />
      </div>
    </figure>
  );
}

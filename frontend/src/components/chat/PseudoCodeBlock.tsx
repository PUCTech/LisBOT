import { Fragment } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  blockStyle,
  parseBlocks,
  tokenize,
  type BlockStyle,
  type CodeLine,
  type TokenKind,
} from "@/lib/pseudocode";

const tokenStyles: Record<TokenKind, string> = {
  keyword: "font-medium text-code-keyword",
  placeholder: "text-muted",
  comment: "italic text-muted",
  string: "",
  text: "",
};

// Como nos slides da disciplina: o corpo do algoritmo numa caixa sólida, o bloco
// de uma repetição ou seleção com mais de um comando numa caixa tracejada, e o
// de um comando só apenas indentado, alinhado com o texto das caixas.
const blockStyles: Record<BlockStyle, string> = {
  body: "my-1 ml-2 w-fit min-w-[60%] border-[1.5px] border-text/70 px-3 py-1.5",
  box: "my-1 ml-6 w-fit border-[1.5px] border-dashed border-code-box px-2.5 py-1",
  indent: "ml-[calc(1.5rem+0.625rem+1.5px)]",
};

function Line({ line }: { line: CodeLine }) {
  return (
    <div
      className="whitespace-pre"
      style={line.align ? { paddingLeft: `${line.align}ch` } : undefined}
    >
      {tokenize(line.text).map((t, i) => (
        <span key={i} className={tokenStyles[t.kind]}>
          {t.text}
        </span>
      ))}
    </div>
  );
}

function Lines({ lines, nested }: { lines: CodeLine[]; nested: boolean }) {
  return lines.map((line, i) => (
    <Fragment key={i}>
      {line.blankBefore && <div className="h-3" aria-hidden="true" />}
      <Line line={line} />
      {line.children.length > 0 && (
        <div className={blockStyles[blockStyle(line, nested)]}>
          <Lines lines={line.children} nested />
        </div>
      )}
    </Fragment>
  ));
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
        <Lines lines={parseBlocks(code)} nested={false} />
      </div>
    </figure>
  );
}

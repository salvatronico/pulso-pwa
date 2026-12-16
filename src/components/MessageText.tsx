"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MessageTextProps {
  text: string;
  showCopy?: boolean;
}

function renderInline(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[12.5px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("|") && trimmed.endsWith("|");
}

function isSeparatorRow(line: string): boolean {
  return /^\|[\s:|-]+\|$/.test(line.trim());
}

export function MessageText({ text, showCopy = false }: MessageTextProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const lines = text.split("\n");
  const blocks: Array<
    | { kind: "table"; headers: string[]; rows: string[][] }
    | { kind: "line"; text: string }
  > = [];

  let i = 0;
  while (i < lines.length) {
    if (
      isTableRow(lines[i]) &&
      i + 1 < lines.length &&
      isSeparatorRow(lines[i + 1])
    ) {
      const headers = lines[i]
        .trim()
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(
          lines[i]
            .trim()
            .slice(1, -1)
            .split("|")
            .map((c) => c.trim())
        );
        i += 1;
      }
      blocks.push({ kind: "table", headers, rows });
    } else {
      blocks.push({ kind: "line", text: lines[i] });
      i += 1;
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <div className="space-y-1.5 text-[15px] font-normal leading-relaxed text-[var(--text-primary)]">
        {blocks.map((block, idx) => {
          if (block.kind === "table") {
            return (
              <div
                key={idx}
                className="my-2 overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {block.headers.map((h, hi) => (
                        <th key={hi} className="px-3 py-2 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, ri) => (
                      <tr
                        key={ri}
                        className="border-b border-[var(--border-subtle)] last:border-b-0"
                      >
                        {row.map((cell, ci) => (
                          <td key={ci} className="px-3 py-2 text-[var(--text-primary)]">
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          if (!block.text.trim()) {
            return <div key={idx} className="h-1.5" />;
          }

          return <p key={idx}>{renderInline(block.text)}</p>;
        })}
      </div>

      {showCopy && text.trim() && (
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--semantic-green)]" />
              <span>Copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copiar</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

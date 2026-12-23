import { useState } from "react";
import { ChevronDownIcon, FileTextIcon } from "./Icons";

function renderInline(text, keyPrefix) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx++}`}>{token.slice(2, -2)}</strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code key={`${keyPrefix}-c-${idx++}`} className="inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx++}`}>{token.slice(1, -1)}</em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export function FormattedContent({ content }) {
  if (!content) return null;

  const blocks = [];
  const segments = String(content).split(/(```[\s\S]*?```)/g);

  segments.forEach((segment, segIdx) => {
    if (!segment) return;

    if (segment.startsWith("```") && segment.endsWith("```")) {
      const inner = segment.slice(3, -3);
      const firstNewline = inner.indexOf("\n");
      const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : "";
      const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;

      blocks.push(
        <div key={`code-${segIdx}`} className="code-block">
          {lang && <div className="code-block-lang">{lang}</div>}
          <pre>
            <code>{code}</code>
          </pre>
        </div>
      );
      return;
    }

    const lines = segment.split(/\r?\n/);
    let listType = null;
    let listItems = [];
    let paraLines = [];

    const flushParagraph = (key) => {
      if (paraLines.length === 0) return;
      blocks.push(
        <p key={key}>
          {paraLines.map((line, i) => (
            <span key={i}>
              {renderInline(line, `${key}-${i}`)}
              {i < paraLines.length - 1 && <br />}
            </span>
          ))}
        </p>
      );
      paraLines = [];
    };

    const flushList = (key) => {
      if (listItems.length === 0) return;
      const Tag = listType === "ol" ? "ol" : "ul";
      blocks.push(
        <Tag key={key}>
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </Tag>
      );
      listItems = [];
      listType = null;
    };

    lines.forEach((rawLine, lineIdx) => {
      const line = rawLine.trim();
      const key = `${segIdx}-${lineIdx}`;

      if (!line) {
        flushParagraph(`p-${key}`);
        flushList(`l-${key}`);
        return;
      }

      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        flushParagraph(`p-${key}`);
        flushList(`l-${key}`);
        const level = headingMatch[1].length;
        const text = headingMatch[2];
        const Tag = level === 1 ? "h3" : level === 2 ? "h4" : "h5";
        blocks.push(
          <Tag key={`h-${key}`} className="md-heading">
            {renderInline(text, `h-${key}`)}
          </Tag>
        );
        return;
      }

      const ulMatch = line.match(/^[-*•]\s+(.+)$/);
      if (ulMatch) {
        flushParagraph(`p-${key}`);
        if (listType && listType !== "ul") flushList(`l-${key}`);
        listType = "ul";
        listItems.push(ulMatch[1]);
        return;
      }

      const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
      if (olMatch) {
        flushParagraph(`p-${key}`);
        if (listType && listType !== "ol") flushList(`l-${key}`);
        listType = "ol";
        listItems.push(olMatch[1]);
        return;
      }

      flushList(`l-${key}`);
      paraLines.push(rawLine);
    });

    flushParagraph(`p-end-${segIdx}`);
    flushList(`l-end-${segIdx}`);
  });

  return <div className="formatted-content">{blocks}</div>;
}

export function SourcesSection({ sources }) {
  const [open, setOpen] = useState(false);

  if (!Array.isArray(sources) || sources.length === 0) {
    return null;
  }

  return (
    <div className="sources">
      <button
        type="button"
        className="sources-toggle"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <FileTextIcon size={14} />
        <span>
          {sources.length} {sources.length === 1 ? "source" : "sources"} referenced
        </span>
        <ChevronDownIcon
          size={14}
          className={`sources-chevron ${open ? "open" : ""}`}
        />
      </button>

      {open && (
        <div className="sources-list">
          {sources.map((src, index) => {
            const pct =
              typeof src.score === "number"
                ? Math.round(Math.max(0, Math.min(1, src.score)) * 100)
                : null;
            return (
              <div key={index} className="source-card">
                <div className="source-card-header">
                  <span className="source-doc-name">
                    <span className="source-index">{index + 1}</span>
                    {src.documentName || "Document"}
                  </span>
                  {pct !== null && (
                    <span className="source-score">{pct}% match</span>
                  )}
                </div>
                {src.text && <p className="source-excerpt">{src.text}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { Fragment } from "react";
import { safeNoteLink } from "@/lib/note-content";

function inline(text: string) {
  const tokens = /(\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\+\+([^+\n]+)\+\+|`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\n]+)\))/g;
  const pieces = [];
  let end = 0;
  for (const match of text.matchAll(tokens)) {
    const [value, , bold, italic, underline, code, label, url] = match;
    const index = match.index;
    pieces.push(text.slice(end, index));
    const href = url && safeNoteLink(url);
    pieces.push(
      <Fragment key={index}>
        {bold ? <strong>{bold}</strong>
          : italic ? <em>{italic}</em>
          : underline ? <u>{underline}</u>
          : code ? <code>{code}</code>
          : href ? <a href={href} target="_blank" rel="noreferrer">{label}</a>
          : value}
      </Fragment>,
    );
    end = index + value.length;
  }
  pieces.push(text.slice(end));
  return pieces;
}

export function NotePreview({ body, onToggle }: { body: string; onToggle?: (line: number) => void }) {
  if (!body.trim()) return <p className="muted">No content yet</p>;
  const lines = body.split(/\r?\n/);
  const blocks = [];
  const bullet = /^- (?:\[([ xX])\]\s)?(.*)$/;
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    const key = i++;
    if (bullet.test(line)) {
      const items = [line];
      while (i < lines.length && bullet.test(lines[i])) items.push(lines[i++]);
      blocks.push(<ul key={key}>{items.map((item, index) => {
        const [, checked, text] = bullet.exec(item)!;
        return checked === undefined
          ? <li key={index}>{inline(text)}</li>
          : <li key={index} className="note-check-item">
              <input type="checkbox" checked={checked !== " "} disabled={!onToggle}
                aria-label={text || "Checklist item"} onChange={() => onToggle?.(key + index)} />
              {inline(text)}
            </li>;
      })}</ul>);
    } else if (/^#{1,3} /.test(line)) {
      blocks.push(<h2 key={key}>{inline(line.replace(/^#{1,3} /, ""))}</h2>);
    } else {
      blocks.push(<p key={key}>{line ? inline(line) : <br />}</p>);
    }
  }
  return <div className="note-rendered">{blocks}</div>;
}

"use client";

import { useState } from "react";

export interface ToolExample {
  id: string;
  name: string;
  summary: string;
  kinds: string;
  /** What the example was written as, such as "Job advert". */
  kindName: string;
  brief: string;
  output: string;
}

/** A line that is a section title: short, on its own line, above other lines. */
function isTitle(line: string, linesInBlock: number): boolean {
  return linesInBlock > 1 && line.length <= 28 && !/[.:,?!]$/.test(line) && !/^\d/.test(line);
}

function Written({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).map((block) => {
        const lines = block.split("\n");
        const title = isTitle(lines[0], lines.length) ? lines[0] : null;
        return (
          <div key={block} className="written-block">
            {title && <p className="written-title">{title}</p>}
            <p className="written-lines">{(title ? lines.slice(1) : lines).join("\n")}</p>
          </div>
        );
      })}
    </>
  );
}

/** The four tools on the home page. Choosing one shows a piece it wrote for the demo business. */
export default function Examples({ company, tools }: { company: string; tools: ToolExample[] }) {
  const [chosenId, setChosenId] = useState(tools[0]?.id);
  const chosen = tools.find((tool) => tool.id === chosenId) ?? tools[0];
  if (!chosen) return null;
  return (
    <>
      <div className="tool-picker" role="group" aria-label="Tools">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            className={tool.id === chosen.id ? "tool-card is-chosen" : "tool-card"}
            aria-pressed={tool.id === chosen.id}
            onClick={() => setChosenId(tool.id)}
          >
            <span className="tool-name">{tool.name}</span>
            <span className="tool-summary">{tool.summary}</span>
            <span className="kind-list">{tool.kinds}</span>
          </button>
        ))}
      </div>

      <div className="example" aria-live="polite">
        <p className="example-summary">{chosen.summary}</p>
        <div className="specimen-brief">
          <p className="specimen-label">What went in</p>
          <p>{chosen.brief}</p>
        </div>
        <div className="example-copy">
          <p className="specimen-label">{chosen.kindName}, written for {company}</p>
          <Written text={chosen.output} />
        </div>
      </div>
    </>
  );
}

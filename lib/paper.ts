import { score } from "./decision.ts";
import type { Meeting } from "./meet.ts";

export const experimentReport =
  "For experiment reports, default to a research paper in the code repository under paper/ with LaTeX source, references, sanitized data and a reviewed PDF. Use standard LaTeX sections and reproducible vector plots for comparisons. Include an abstract, hypothesis, controls, methods, results with denominators, limitations, reproducibility and sources. Preserve negative, stopped and unmeasured outcomes. Keep drafts private until publication approval.";

const escapes: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "^": "\\textasciicircum{}",
  "~": "\\textasciitilde{}",
};
function literal(value: string) {
  return value
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/[\\{}%$#&_~^]/g, (c) => escapes[c] ?? `\\${c}`);
}

// Restrict the export to structured observations. Free-form minutes and proof can contain private material.
export function paper(m: Meeting) {
  const s = score(m),
    q = m.quality;
  if (!s || !q || m.status !== "complete") throw Error("A completed tracked decision is required");
  const rows = q.spec.choices
    .map((c) => `${literal(c)} & ${s.initial[c]} & ${s.exchange[c]} & ${s.final[c]} \\\\`)
    .join("\n");
  const observation = s.measurement
    ? `The director confirmed a value of ${s.measurement.value} on ${s.measurement.at.slice(0, 10)} UTC. The result ${s.status} the registered target.`
    : `The observation is ${s.status}. No measurement is available.`;
  const sources = m.sources
    ?.map((repo, i) => `Source ${i + 1}, revision \\texttt{${literal(repo.commit.slice(0, 12))}}.`)
    .join(" ");
  return String.raw`\documentclass[11pt,letterpaper]{article}
\usepackage[margin=1in]{geometry}
\usepackage[T1]{fontenc}
\usepackage{lmodern,booktabs}
\title{A Plenum decision study of \emph{${literal(s.selected)}}}
\author{Internal research draft}
\date{${new Date(m.started).toISOString().slice(0, 10)} UTC}
\begin{document}
\maketitle
\begin{abstract}
A panel of ${m.seats.length} evaluated ${q.spec.choices.length} alternatives.
The chair selected \emph{${literal(s.selected)}}. ${observation}
\end{abstract}
\noindent\textbf{Index Terms}\quad Evidence sharing, decision quality, multi-agent deliberation.
\section{Introduction and hypothesis}
The registered metric (${literal(s.metric)}) will reach ${s.direction === "at-least" ? "at least" : "at most"} ${s.target} within ${q.spec.days} days of closure. The deadline is ${s.due.slice(0, 16).replace("T", " ")} UTC.
\section{Methods}
The unit of analysis is one decision. Each seat submitted a position before reviewing the same initial reports and voting again.
${q.reasons.length ? "The escalation rule triggered peer objections and revisions." : "The exchange ballots served as the final ballots."}
The chair could choose any registered alternative.
\section{Results}
\begin{table}[!htbp]
\centering
\begin{tabular}{p{.42\linewidth}rrr}
\toprule
Option & Initial & Exchange & Final\\
\midrule
${rows}
\bottomrule
\end{tabular}
\caption{Votes per alternative across three stages of one decision.}
\end{table}
${observation} ${s.director.length ? "The record carries director review flags." : ""}
\section{Limitations}
Repeated votes are dependent. The counts describe deliberation and cannot establish a causal effect on the outcome. A recommendation grants no execution authority.
\section{Conclusion}
${s.measurement ? "Assess the measurement against the original comparison and any adverse outcomes before expanding." : "The outcome remains unknown until a verified measurement is recorded."}
\section{Sources and reproducibility}
Counts come from the sealed decision record. ${sources || "No repository revisions were registered."}
Review the underlying protocol, exclusions, comparison group and evidence before sharing. Private minutes and measurement evidence are omitted.
\end{document}
`;
}

# /// script
# requires-python = ">=3.11"
# dependencies = ["matplotlib==3.10.8"]
# ///
"""Run uv run paper/figures/plots.py from the repository root."""
import json
from pathlib import Path

import matplotlib as mpl

mpl.use("Agg")
import matplotlib.pyplot as plt

OUT = Path(__file__).resolve().parent
CASES = json.loads((OUT.parent / "decisions.json").read_text(encoding="utf8"))
AUDIT = json.loads((OUT.parent / "audit.json").read_text(encoding="utf8"))
INK, BLUE, GOLD, GREEN = "#213547", "#2166ac", "#bd5100", "#007663"
STYLE = {"private": (INK, "Private"), "peer": (BLUE, "Peer review"),
         "shared": (GREEN, "Shared evidence"), "debate": (BLUE, "Debate")}
mpl.rcParams.update({"font.size": 10, "text.color": INK, "axes.spines.top": False,
                     "axes.spines.right": False, "axes.spines.left": False,
                     "axes.edgecolor": "#afbeca", "xtick.color": INK,
                     "ytick.color": INK, "pdf.fonttype": 42})


def save(fig, name):
    fig.savefig(OUT / (name + ".pdf"), bbox_inches="tight", pad_inches=.05,
                metadata={"CreationDate": None})
    plt.close(fig)


def group(study, method):
    rows = sorted((r for r in CASES if r["study"] == study and r["method"] == method),
                  key=lambda r: r["case"])
    assert [r["case"] for r in rows] == list(range(1, study * 4 + 1))
    assert all(len(r["revised"]) == len(r["initial"]) == 3 for r in rows)
    return rows


def majority(row, stage):
    return row[stage].count(row["key"]) >= 2


def stages(study, methods):
    fig, ax = plt.subplots(figsize=(7.2, 2.06))
    width = .72 / len(methods)
    for i, method in enumerate(methods):
        rows = group(study, method)
        counts = [sum(majority(r, stage) for r in rows) for stage in ("initial", "revised")]
        counts += [sum(r["chair"] == r["key"] for r in rows), sum(r["passes"] for r in rows)]
        color, label = STYLE[method]
        bars = ax.bar([j + (i-(len(methods)-1)/2)*width for j in range(4)], counts,
                      width*.91, color=color, label=label)
        ax.bar_label(bars, padding=2, fontsize=9)
    ax.set_xticks(range(4), ["First majority", "Revised majority", "Chair verdict", "All checks"])
    ax.set_yticks(range(0, len(rows)+1, study*2))
    ax.set_ylim(0, len(rows)*1.24)
    ax.set_ylabel("Correct cases")
    ax.set_axisbelow(True)
    ax.grid(axis="y", color="#dfe6ea")
    ax.legend(loc="lower center", bbox_to_anchor=(.5,.96), ncol=len(methods), frameon=False)
    save(fig, f"study-{study}")


def cases():
    fig, ax = plt.subplots(figsize=(7, 2))
    for i, (method, stage) in enumerate([("private", "initial"), ("private", "revised"),
                                         ("shared", "revised"), ("debate", "revised")]):
        for row in group(2, method):
            passed = majority(row, stage)
            ax.scatter(row["case"], i, marker="o" if passed else "x",
                       color=GREEN if passed else GOLD, s=65)
    ax.set_xticks(range(1, 9), [f"Q{j}" for j in range(1, 9)])
    ax.set_yticks(range(4), ["Initial", "Private", "Shared", "Debate"])
    ax.set(xlim=(.5, 8.5), ylim=(3.5, -.5))
    for left, right in [(.5, 3.5), (6.5, 8.5)]:
        ax.axvspan(left, right, color="#eef3f6", zorder=0)
    ax.tick_params(length=0, pad=7)
    save(fig, "cases")


def dots(labels, counts, total, name, colors):
    fig, ax = plt.subplots(figsize=(6.4, 1.35))
    for i, (count, color) in enumerate(zip(counts, colors)):
        ax.scatter(range(total), [i]*total, s=55, color="#dfe6ea")
        ax.scatter(range(count), [i]*count, s=55, color=color)
        ax.text(total+.3, i, f"{count}/{total}", va="center")
    ax.set_yticks(range(len(labels)), labels)
    ax.set(xticks=[], xlim=(-.6, total*1.2), ylim=(len(labels)-.5, -.5))
    ax.spines["bottom"].set_visible(False)
    ax.tick_params(length=0)
    save(fig, name)


stages(1, ["private", "peer"])
stages(2, ["private", "shared", "debate"])
cases()
dots(["Test edited", "Decision edited", "Tasks retained"],
     [sum(row[key] for row in AUDIT) for key in ("testEdited", "decisionEdited", "after")],
     sum(row["before"] for row in AUDIT), "audit", [INK, INK, GOLD])
arms = ["private", "shared", "debate"]
dots([STYLE[m][1] for m in arms],
     [sum(r["revised"].count(r["key"]) for r in group(2, m)) for m in arms],
     24, "votes", [STYLE[m][0] for m in arms])

import {
  paper,
  citedBy,
  byIds,
  byline,
  cite,
  typeName,
  type Paper,
} from "./openalex";
import { fullText, type Article } from "./jats";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...children);
  return e;
}
function out(href: string, label: string, cls = "") {
  const a = el("a", cls, label);
  a.href = href;
  a.rel = "noopener";
  return a;
}

/** Marks the section being read, and opens a citation's reference in place. */
export function follow() {
  const links = new Map(
    [...document.querySelectorAll<HTMLAnchorElement>(".toc a")].map((a) => [
      decodeURIComponent(a.hash.slice(1)),
      a,
    ])
  );
  const heads = [...links.keys()]
    .map((id) => document.getElementById(id))
    .filter((x): x is HTMLElement => !!x);
  let queued = false;
  const mark = () => {
    queued = false;
    let now = heads[0];
    for (const h of heads)
      if (h.getBoundingClientRect().top < innerHeight * 0.3) now = h;
    for (const [id, a] of links)
      id === now?.id
        ? a.setAttribute("aria-current", "true")
        : a.removeAttribute("aria-current");
  };
  addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(mark);
      }
    },
    { passive: true }
  );
  mark();

  const card = el("div", "ref-card");
  card.popover = "auto";
  document.body.append(card);
  document.querySelector(".sheet")!.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href^='#']");
    const ref =
      a && document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!a || !ref || !ref.closest(".references, .notes")) return;
    e.preventDefault();
    const jump = el(
      "a",
      "jump",
      ref.closest(".notes") ? "Show in notes" : "Show in references"
    );
    jump.href = a.hash;
    jump.addEventListener("click", () => card.hidePopover());
    const copy = el("div", "");
    copy.append(...[...ref.childNodes].map((n) => n.cloneNode(true)));
    card.replaceChildren(copy, jump);
    card.showPopover();
    const r = a.getBoundingClientRect(),
      c = card.getBoundingClientRect();
    card.style.left =
      Math.max(12, Math.min(innerWidth - c.width - 12, r.left - 20)) + "px";
    card.style.top =
      (r.bottom + c.height + 12 > innerHeight
        ? Math.max(12, r.top - c.height - 8)
        : r.bottom + 8) + "px";
  });
}

function front(p: Paper): HTMLElement {
  const head = el("header", "front");
  if (p.retracted)
    head.append(
      el(
        "p",
        "retracted",
        "This paper was retracted. Its findings should not be relied on."
      )
    );
  const h1 = el("h1", "", p.title);
  h1.dir = "auto";
  head.append(h1);
  const places = [...new Set(p.authors.flatMap((a) => a.places))];
  if (p.authors.length) {
    head.append(el("p", "authors", byline(p, 12)));
    if (places.length)
      head.append(
        el(
          "p",
          "places",
          places.slice(0, 4).join("; ") +
            (places.length > 4
              ? ` and ${places.length - 4} more institutions`
              : "")
        )
      );
  }
  const where = [
    p.venue,
    p.volume && `volume ${p.volume}`,
    p.year,
    typeName(p.type).toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ");
  head.append(
    el(
      "p",
      "source",
      where +
        (p.cited
          ? `. Cited ${p.cited.toLocaleString("en")} ${p.cited === 1 ? "time" : "times"}.`
          : "")
    )
  );
  return head;
}

function actions(p: Paper, readable: boolean): HTMLElement {
  const row = el("div", "actions");
  const page = p.doi ? "https://doi.org/" + p.doi : "";
  if (!readable && p.openUrl)
    row.append(out(p.openUrl, "Read it free at the source", "primary"));
  if (page && (readable || page !== p.openUrl))
    row.append(
      out(page, "Publisher's page", readable || p.openUrl ? "" : "primary")
    );
  const copy = el("button", "", "Copy citation");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(cite(p));
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Couldn't copy";
    }
    setTimeout(() => {
      copy.textContent = "Copy citation";
    }, 1800);
  });
  row.append(copy);
  return row;
}

function shelf(title: string, papers: Paper[]): HTMLElement | null {
  if (!papers.length) return null;
  const list = el("ul", "shelf");
  for (const p of papers) {
    const a = el("a", "", p.title);
    a.href = "/papers/read/?id=" + p.id;
    list.append(
      el(
        "li",
        "",
        a,
        el("span", "", [byline(p, 2), p.year].filter(Boolean).join(", "))
      )
    );
  }
  return el("section", "more", el("h2", "", title), list);
}

export async function open() {
  const sheet = document.querySelector<HTMLElement>(".sheet")!;
  const toc = document.querySelector<HTMLElement>(".toc")!;
  const id = new URLSearchParams(location.search).get("id") ?? "";
  const fail = (title: string, body: string, link?: HTMLElement) => {
    sheet.replaceChildren(
      el("header", "front", el("h1", "", title)),
      el("div", "text", el("p", "", body), ...(link ? [el("p", "", link)] : []))
    );
    sheet.setAttribute("aria-busy", "false");
  };
  const doi = id.match(/^doi:(10\.\d{4,}\/.+)$/i)?.[1];
  if (!/^W\d+$/i.test(id) && !doi)
    return fail(
      "No paper here",
      "This link doesn't name a paper.",
      out("/papers/", "Search for one")
    );

  let p: Paper;
  try {
    p = await paper(id);
  } catch {
    return fail(
      "This paper didn't open",
      "It may not be in the index, or the service may be busy.",
      doi
        ? out("https://doi.org/" + doi, "Try the publisher's page")
        : out("/papers/", "Search for another")
    );
  }
  document.title = `${p.title} · Papers`;

  let full: Article | null = null;
  if (p.pmcid) {
    const early = el("div", "text");
    if (p.abstract)
      early.append(el("div", "abstract", el("p", "", p.abstract)));
    sheet.replaceChildren(
      front(p),
      actions(p, true),
      early,
      el("p", "loading", "Typesetting the full text…")
    );
    full = await fullText(p.pmcid);
  }

  const text = el("div", "text");
  if (full?.abstract || p.abstract)
    text.append(
      el("div", "abstract", full?.abstract ?? el("p", "", p.abstract))
    );
  if (full) {
    text.append(full.body);
    if (full.references) {
      const h = el("h2", "", "References");
      h.id = "references";
      text.append(h, full.references);
      full.toc.push({ id: h.id, text: "References" });
    }
    if (full.license) text.append(el("p", "license", full.license));
  } else {
    text.append(
      el(
        "p",
        "only",
        p.openUrl
          ? "The full text of this paper can't be shown here, but it is free at the source above."
          : p.abstract
            ? "Only the abstract is open. The full paper is on the publisher's page."
            : "No abstract or open copy is listed for this paper. The publisher's page may have more."
      )
    );
  }
  sheet.replaceChildren(front(p), actions(p, !!full), text);
  sheet.setAttribute("aria-busy", "false");

  if (full && full.toc.length > 1) {
    toc.querySelector("ol")!.replaceChildren(
      ...full.toc.map((t) => {
        const a = el("a", "", t.text);
        a.href = "#" + t.id;
        return el("li", "", a);
      })
    );
    toc.hidden = false;
  }
  follow();
  if (location.hash)
    document
      .getElementById(decodeURIComponent(location.hash.slice(1)))
      ?.scrollIntoView();

  const [refs, later] = await Promise.allSettled([
    byIds(p.references),
    p.cited ? citedBy(p.id) : Promise.resolve([]),
  ]);
  for (const s of [
    shelf("It builds on", refs.status === "fulfilled" ? refs.value : []),
    shelf("It led to", later.status === "fulfilled" ? later.value : []),
  ])
    if (s) sheet.append(s);
}

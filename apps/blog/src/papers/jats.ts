/**
 * Turns a journal article's JATS XML (from PubMed Central) into clean HTML nodes.
 * Every element is created here from a fixed list, so nothing in the source can inject markup or script.
 */
import { safeUrl } from "./openalex";

const XLINK = "http://www.w3.org/1999/xlink";
const MATHML = "http://www.w3.org/1998/Math/MathML";

export interface Article {
  abstract: DocumentFragment | null;
  body: DocumentFragment;
  references: HTMLOListElement | null;
  toc: { id: string; text: string }[];
  license: string;
}

const INLINE: Record<string, string> = {
  italic: "em",
  bold: "strong",
  sup: "sup",
  sub: "sub",
  monospace: "code",
  underline: "u",
  strike: "s",
  sc: "span",
};
const TABLE = new Set([
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "colgroup",
  "col",
]);
const SKIP = new Set([
  "object-id",
  "permissions",
  "alt-text",
  "long-desc",
  "tex-math",
  "processing-meta",
  "comment",
  "xref-group",
  "sec-meta",
  "index-term",
]);

const kids = (el: Element, name: string) =>
  [...el.children].filter((c) => c.localName === name);
const text = (el: Element | null | undefined) =>
  (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const anchor = (id: string) => "p-" + id;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...children);
  return el;
}

/** Europe PMC's copy names each image's address in a processing instruction. PMC's own copy gives only the
 *  file name, which lives beside the article in the PMC open dataset. */
function imageUrl(graphic: Element): string {
  for (const n of graphic.childNodes) {
    if (
      n.nodeType === Node.PROCESSING_INSTRUCTION_NODE &&
      n.nodeName === "cloudpmc-path"
    ) {
      return (
        "https://cdn.ncbi.nlm.nih.gov/pmc/" +
        (n as ProcessingInstruction).data.trim()
      );
    }
  }
  const version = text(
    graphic.ownerDocument.querySelector(
      'front article-id[pub-id-type="pmcid-ver"]'
    )
  );
  const file = graphic.getAttributeNS(XLINK, "href") ?? "";
  if (!/^PMC\d+\.\d+$/.test(version) || !/^[\w.()+ -]+$/.test(file)) return "";
  return `https://pmc-oa-opendata.s3.amazonaws.com/${version}/${encodeURIComponent(/\.(jpe?g|png|gif|webp)$/i.test(file) ? file : file + ".jpg")}`;
}

function math(el: Element): Element {
  const out = document.createElementNS(MATHML, el.localName);
  for (const a of el.attributes)
    if (
      /^(display|mathvariant|stretchy|fence|separator|columnalign|rowspacing|columnspacing|accent|accentunder|width|height|depth|linethickness|open|close|separators|lspace|rspace|minsize|maxsize|movablelimits|scriptlevel|displaystyle)$/.test(
        a.localName
      )
    )
      out.setAttribute(a.localName, a.value);
  for (const c of el.childNodes) {
    if (c.nodeType === Node.TEXT_NODE) out.append(c.textContent ?? "");
    else if (
      c.nodeType === Node.ELEMENT_NODE &&
      !/^(annotation|annotation-xml)$/.test((c as Element).localName)
    )
      out.append(math(c as Element));
  }
  return out;
}

class Converter {
  toc: Article["toc"] = [];
  constructor(private pmcid: string) {}

  children(el: Element, depth: number): DocumentFragment {
    const f = document.createDocumentFragment();
    for (const c of el.childNodes) {
      if (
        c.nodeType === Node.TEXT_NODE ||
        c.nodeType === Node.CDATA_SECTION_NODE
      )
        f.append(c.textContent ?? "");
      else if (c.nodeType === Node.ELEMENT_NODE)
        f.append(this.node(c as Element, depth));
    }
    return f;
  }

  node(el: Element, depth: number): Node {
    const out = this.make(el, depth);
    if (el.id && out instanceof HTMLElement && !out.id) out.id = anchor(el.id);
    return out;
  }

  private make(el: Element, depth: number): Node {
    const n = el.localName;
    const none = document.createDocumentFragment();
    if (SKIP.has(n)) return none;
    if (n in INLINE)
      return h(
        INLINE[n] as "em",
        n === "sc" ? "smallcaps" : "",
        this.children(el, depth)
      );
    if (TABLE.has(n)) return this.table(el, depth);
    switch (n) {
      case "p":
        return this.paragraph(el, depth);
      case "sec":
        return this.section(el, depth);
      case "title":
        return h("p", "minor-title", this.children(el, depth));
      case "break":
        return h("br");
      case "math":
        return math(el);
      case "xref":
        return this.xref(el, depth);
      case "ext-link":
      case "uri":
      case "self-uri":
        return this.link(
          el.getAttributeNS(XLINK, "href") ?? text(el),
          this.children(el, depth)
        );
      case "email":
        return document.createTextNode(text(el));
      case "list":
        return this.list(el, depth);
      case "def-list":
        return this.definitions(el, depth);
      case "disp-quote":
      case "verse-group":
        return h("blockquote", "", this.children(el, depth));
      case "preformat":
      case "code":
        return h("pre", "", el.textContent ?? "");
      case "boxed-text":
        return h("aside", "box", this.children(el, depth + 1));
      case "fig":
      case "table-wrap":
        return this.figure(el, depth);
      case "alternatives":
        return this.alternative(el, depth);
      case "graphic":
      case "inline-graphic":
        return this.image(el, n === "inline-graphic");
      case "disp-formula": {
        const label = kids(el, "label")[0];
        const body = document.createDocumentFragment();
        for (const c of el.children)
          if (c !== label) body.append(this.node(c, depth));
        if (
          !body.childNodes.length ||
          (!body.textContent && !body.querySelector("img,math"))
        )
          body.append(text(el));
        const out = h("div", "equation", h("div", "equation-body", body));
        if (label) out.append(h("span", "equation-label", text(label)));
        if (el.id) out.id = anchor(el.id);
        return out;
      }
      case "fn":
        return h("span", "note", this.children(el, depth));
      case "supplementary-material":
      case "media": {
        const label =
          [text(kids(el, "label")[0]), text(kids(el, "caption")[0])]
            .filter(Boolean)
            .join(". ") || "Supplementary file";
        return h(
          "p",
          "supplement",
          this.link(
            `https://pmc.ncbi.nlm.nih.gov/articles/${this.pmcid}/`,
            document.createTextNode(label)
          )
        );
      }
      case "label":
        return h("span", "label", this.children(el, depth), " ");
      default:
        return this.children(el, depth);
    }
  }

  /** JATS allows figures, lists and formulas inside <p>; HTML does not, so a paragraph is split around them. */
  paragraph(el: Element, depth: number): Node {
    const BLOCK =
      /^(list|def-list|disp-quote|disp-formula|fig|fig-group|table-wrap|boxed-text|preformat|supplementary-material)$/;
    const out = document.createDocumentFragment();
    let p = h("p");
    const flush = () => {
      if (p.textContent?.trim() || p.querySelector("img,math")) out.append(p);
      p = h("p", "continued");
    };
    for (const c of el.childNodes) {
      if (
        c.nodeType === Node.ELEMENT_NODE &&
        BLOCK.test((c as Element).localName)
      ) {
        flush();
        out.append(this.node(c as Element, depth));
      } else if (c.nodeType === Node.ELEMENT_NODE)
        p.append(this.node(c as Element, depth));
      else if (
        c.nodeType === Node.TEXT_NODE ||
        c.nodeType === Node.CDATA_SECTION_NODE
      )
        p.append(c.textContent ?? "");
    }
    flush();
    return out;
  }

  section(el: Element, depth: number): Node {
    const out = h("section");
    const title = kids(el, "title")[0],
      label = kids(el, "label")[0];
    if (title && text(title)) {
      const head = document.createElement(`h${Math.min(depth, 5)}`);
      if (label) head.append(h("span", "number", text(label)), " ");
      head.append(this.children(title, depth));
      head.id = anchor(el.id || `sec-${this.toc.length}-${depth}`);
      if (depth === 2) this.toc.push({ id: head.id, text: text(title) });
      out.append(head);
    }
    for (const c of el.children)
      if (c !== title && c !== label) out.append(this.node(c, depth + 1));
    return out;
  }

  xref(el: Element, depth: number): Node {
    const rid = (el.getAttribute("rid") ?? "").split(/\s+/)[0];
    if (!rid) return this.children(el, depth);
    const a = h(
      "a",
      el.getAttribute("ref-type") === "bibr" ? "cite" : "cross",
      this.children(el, depth)
    );
    a.href = "#" + anchor(rid);
    return a;
  }

  link(href: string, body: Node): Node {
    const url = safeUrl(href.trim().replace(/^(?=www\.)/, "https://"));
    if (!url) return body;
    const a = h("a", "", body);
    a.href = url;
    a.rel = "noopener";
    return a;
  }

  list(el: Element, depth: number): Node {
    const ordered = /order|alpha|roman/.test(
      el.getAttribute("list-type") ?? ""
    );
    const out = h(ordered ? "ol" : "ul");
    const type = {
      "alpha-lower": "a",
      "alpha-upper": "A",
      "roman-lower": "i",
      "roman-upper": "I",
    }[el.getAttribute("list-type") ?? ""];
    if (type) out.setAttribute("type", type);
    for (const item of kids(el, "list-item")) {
      const li = h("li");
      for (const c of item.children)
        if (c.localName !== "label") li.append(this.node(c, depth));
      out.append(li);
    }
    return out;
  }

  definitions(el: Element, depth: number): Node {
    const out = h("dl");
    for (const item of kids(el, "def-item"))
      for (const c of item.children)
        out.append(
          h(c.localName === "term" ? "dt" : "dd", "", this.children(c, depth))
        );
    return out;
  }

  alternative(el: Element, depth: number): Node {
    const all = [...el.children];
    const pick =
      all.find((c) => c.localName === "math") ??
      all.find((c) => c.localName === "table") ??
      all.find(
        (c) =>
          /graphic/.test(c.localName) &&
          c.getAttribute("content-type") !== "thumb"
      ) ??
      all[0];
    return pick ? this.node(pick, depth) : document.createDocumentFragment();
  }

  image(el: Element, inline: boolean): Node {
    const src = imageUrl(el);
    if (!src)
      return inline
        ? document.createTextNode("")
        : h(
            "p",
            "supplement",
            this.link(
              `https://pmc.ncbi.nlm.nih.gov/articles/${this.pmcid}/`,
              document.createTextNode("See this image on PubMed Central")
            )
          );
    const img = h("img", inline ? "inline" : "");
    img.src = src;
    img.alt =
      text(el.querySelector("alt-text")) ||
      (inline ? "" : text(el.closest("fig")?.querySelector("caption > title")));
    if (!inline)
      img.addEventListener("error", () =>
        img.replaceWith(
          h(
            "p",
            "supplement",
            this.link(
              `https://pmc.ncbi.nlm.nih.gov/articles/${this.pmcid}/`,
              document.createTextNode("See this figure on PubMed Central")
            )
          )
        )
      );
    img.loading = "lazy";
    img.decoding = "async";
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.PROCESSING_INSTRUCTION_NODE) continue;
      const v = parseInt((n as ProcessingInstruction).data, 10);
      if (n.nodeName === "original-width") img.width = v;
      if (n.nodeName === "original-height") img.height = v;
    }
    return img;
  }

  figure(el: Element, depth: number): Node {
    const isTable = el.localName === "table-wrap";
    const out = h("figure", isTable ? "table" : "");
    if (el.id) out.id = anchor(el.id);
    const cap = h("figcaption");
    const label = kids(el, "label")[0],
      caption = kids(el, "caption")[0];
    if (label)
      cap.append(h("span", "label", text(label).replace(/[.:]$/, "")), " ");
    if (caption)
      for (const c of caption.children)
        cap.append(
          c.localName === "title"
            ? h("strong", "", this.children(c, depth), " ")
            : h("span", "", this.children(c, depth), " ")
        );
    const body = h("div", "figure-body");
    const foot = h("div", "figure-foot");
    for (const c of el.children) {
      if (c === label || c === caption) continue;
      (c.localName === "table-wrap-foot" ? foot : body).append(
        this.node(c, depth)
      );
    }
    if (isTable) {
      body.tabIndex = 0;
      body.setAttribute("role", "region");
      body.setAttribute("aria-label", text(label) || "Table");
    }
    if (isTable) out.append(cap, body);
    else out.append(body, cap);
    if (foot.textContent?.trim()) out.append(foot);
    return out;
  }

  table(el: Element, depth: number): Node {
    const out = document.createElement(el.localName);
    for (const a of ["colspan", "rowspan", "span"]) {
      const v = el.getAttribute(a);
      if (v && /^\d+$/.test(v)) out.setAttribute(a, v);
    }
    const align = el.getAttribute("align");
    if (align && /^(left|right|center)$/.test(align))
      out.style.textAlign = align;
    for (const c of el.childNodes) {
      if (c.nodeType === Node.ELEMENT_NODE)
        out.append(this.node(c as Element, depth));
      else if (/^(td|th)$/.test(el.localName) && c.nodeType === Node.TEXT_NODE)
        out.append(c.textContent ?? "");
    }
    return out;
  }

  reference(ref: Element): HTMLLIElement {
    const li = h("li");
    li.id = anchor(ref.id);
    const c = ref.querySelector(
      "mixed-citation, element-citation, nlm-citation, citation"
    );
    if (!c) {
      li.append(text(ref));
      return li;
    }
    const get = (n: string) => text(c.querySelector(n));
    const names = [...c.querySelectorAll("name")].map((x) =>
      [text(x.querySelector("surname")), text(x.querySelector("given-names"))]
        .filter(Boolean)
        .join(" ")
    );
    const collab = get("collab");
    const title =
      get("article-title") || get("chapter-title") || get("data-title");
    const doi = [...c.querySelectorAll("pub-id, ext-link")]
      .map(text)
      .find((t) => /^(https?:\/\/(dx\.)?doi\.org\/)?10\.\d{4,}\//.test(t))
      ?.replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
    const source = get("source");
    if (title || source) {
      const who =
        names.length > 6
          ? names.slice(0, 6).join(", ") + ", et al."
          : names.join(", ");
      const year = get("year");
      if (who || collab) li.append((who || collab).replace(/\.?$/, ". "));
      if (year) li.append(`${year}. `);
      if (title) li.append(title.replace(/([^.?!])$/, "$1."), " ");
      if (source) li.append(h("em", "", source));
      const vol = get("volume"),
        from = get("fpage"),
        to = get("lpage");
      if (vol) li.append(` ${vol}`);
      if (from)
        li.append(
          `${vol ? ":" : " "}${from}${to && to !== from ? "–" + to : ""}`
        );
      li.append(".");
    } else li.append(text(c));
    if (doi) {
      const a = h("a", "ref-open", "Open");
      a.href = `/papers/read/?id=doi:${encodeURIComponent(doi)}`;
      a.setAttribute("aria-label", `Open “${title || source || doi}” here`);
      li.append(" ", a);
    }
    return li;
  }
}

export function convert(xml: string, pmcid: string): Article | null {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const article = doc.querySelector("article");
  const body = article && kids(article, "body")[0];
  if (!article || !body || doc.querySelector("parsererror")) return null;
  // Old scans carry only raw text recognised from page images, errors included. The PDF is the better read.
  if (body.querySelector('[preformat-type="pmc-pdf-text"]')) return null;

  const c = new Converter(pmcid);
  const out = document.createDocumentFragment();
  for (const el of body.children) out.append(c.node(el, 2));
  // Some journals store every figure at the end. Each goes after the paragraph that first mentions it.
  for (const el of kids(article, "floats-group").flatMap((g) => [
    ...g.children,
  ])) {
    const made = c.node(el, 3);
    const mention = el.id
      ? [...out.querySelectorAll("a.cross")].find(
          (a) => a.getAttribute("href") === "#" + anchor(el.id)
        )
      : null;
    let spot = mention?.closest("p");
    while (spot?.nextElementSibling?.matches("figure[data-float]"))
      spot = spot.nextElementSibling as HTMLParagraphElement;
    if (made instanceof HTMLElement) made.dataset.float = "";
    if (spot) spot.after(made);
    else out.append(made);
  }
  // Contents stop at the argument itself: funding, ethics and file lists stay readable but unlisted.
  const toc = c.toc.filter((t) => !/^supplementa/i.test(t.text));
  const back = kids(article, "back")[0];
  if (back) {
    for (const el of back.children) {
      if (el.localName === "ack")
        out.append(c.section(withTitle(el, "Acknowledgements"), 2));
      else if (el.localName === "app-group")
        for (const app of kids(el, "app")) out.append(c.section(app, 2));
      else if (el.localName === "sec") out.append(c.section(el, 2));
      else if (el.localName === "fn-group") {
        const notes = kids(el, "fn").filter((f) => text(f));
        if (!notes.length) continue;
        const list = h("div", "notes");
        for (const f of notes) {
          const n = h("div", "endnote", c.children(f, 4));
          if (f.id) n.id = anchor(f.id);
          list.append(n);
        }
        out.append(h("h2", "", text(kids(el, "title")[0]) || "Notes"), list);
      }
    }
  }

  // A link to something the source left out would go nowhere, so it becomes plain text.
  const known = new Set([...out.querySelectorAll("[id]")].map((x) => x.id));
  for (const r of article.querySelectorAll("ref-list ref"))
    known.add(anchor(r.id));
  for (const a of out.querySelectorAll<HTMLAnchorElement>("a.cite, a.cross"))
    if (!known.has(a.getAttribute("href")!.slice(1)))
      a.replaceWith(...a.childNodes);

  let references: HTMLOListElement | null = null;
  const refs = [...article.querySelectorAll("ref-list ref")];
  if (refs.length)
    references = h("ol", "references", ...refs.map((r) => c.reference(r)));

  const abs = [...article.querySelectorAll("front abstract")].find(
    (a) => !a.getAttribute("abstract-type")
  );
  let abstract: DocumentFragment | null = null;
  if (abs) {
    abstract = document.createDocumentFragment();
    const inner = new Converter(pmcid);
    for (const el of abs.children)
      if (!(el.localName === "title" && /^(abstract|summary)$/i.test(text(el))))
        abstract.append(inner.node(el, 4));
  }
  return {
    abstract,
    body: out,
    references,
    toc,
    license: [
      ...article.querySelectorAll("front permissions license license-p"),
    ]
      .map(text)
      .join(" "),
  };
}

function withTitle(el: Element, fallback: string): Element {
  if (kids(el, "title")[0]) return el;
  const t = el.ownerDocument.createElementNS(null, "title");
  t.textContent = fallback;
  el.prepend(t);
  return el;
}

/** The US National Library of Medicine first, since it is faster; Europe PMC when it has no copy or is down. */
export async function fullText(pmcid: string): Promise<Article | null> {
  const sources = [
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=${pmcid.slice(3)}&rettype=xml`,
    `https://www.ebi.ac.uk/europepmc/webservices/rest/${pmcid}/fullTextXML`,
  ];
  for (const url of sources) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      const article = res.ok ? convert(await res.text(), pmcid) : null;
      if (article) return article;
    } catch {
      /* try the next source */
    }
  }
  return null;
}

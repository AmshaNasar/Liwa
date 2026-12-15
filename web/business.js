"use strict";

const B = "/api/v1/business";
const ask = (msg, def) => { const v = prompt(msg, def || ""); if (v === null) throw new Error("Cancelled"); return v; };
let ME = null;

const SECTIONS = [
  ["home", "Home"], ["profile", "Profile"], ["shop", "Inventory"], ["gigs", "Gigs"],
  ["people", "Collaborations"], ["internships", "Internships"], ["events", "Events"], ["money", "Overview"],
  ["notifications", "Notifications"],
];
// Menu items that hold two pages, shown as tabs at the top of the page.
const GROUPS = {
  shop: [["products", "Products"], ["orders", "Orders"]],
  people: [["students", "Students"], ["collabs", "Collaborations"]],
  money: [["results", "Results"], ["earnings", "Payments"]],
};
const PARENT = Object.fromEntries(Object.entries(GROUPS).flatMap(([p, subs]) => subs.map(([k]) => [k, p])));
// Open a page from inside another one, keeping the menu in step.
function openPage(key) {
  const p = PARENT[key] || key;
  for (const b of document.querySelectorAll(".dock [data-key]")) {
    const on = b.dataset.key === p; b.classList.toggle("active", on);
    if (on) { document.getElementById("section-title").textContent = b.dataset.label; document.body.dataset.section = p; }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
  go(key);
}

// ---- visuals for the minimalist business theme (front end only) ----
const PICS = ["/img/ch-farms.jpg", "/img/ch-crafts.jpg", "/img/ch-festival.jpg", "/img/ch-stories.jpg",
              "/img/ch-desert.jpg", "/img/ch-creators.jpg", "/img/hero-lanterns.jpg"];
const pic = (i) => PICS[((i % PICS.length) + PICS.length) % PICS.length];
const EVENT_PIC = { tour: "/img/ch-desert.jpg", heritage_site: "/img/ch-stories.jpg", farm_visit: "/img/ch-farms.jpg", harvest: "/img/ch-farms.jpg",
                    workshop: "/img/ch-crafts.jpg", seasonal_event: "/img/ch-festival.jpg", other: "/img/hero-lanterns.jpg" };
const pad = (n) => String(n).padStart(2, "0");
const words = (v) => (v || "").toString().replace(/_/g, " ");

// A horizontal, snapping carousel with arrows and a live counter.
function carousel(items, label) {
  const track = el("div", { class: "car-track" }, items);
  const count = el("span", { class: "car-count" }, `01 / ${pad(items.length)}`);
  const step = (dir) => () => track.scrollBy({ left: dir * (track.clientWidth * 0.8), behavior: "smooth" });
  track.addEventListener("scroll", () => {
    const w = items[0] ? items[0].getBoundingClientRect().width : 1;
    count.textContent = `${pad(Math.min(items.length, Math.round(track.scrollLeft / (w + 16)) + 1))} / ${pad(items.length)}`;
  }, { passive: true });
  return el("div", { class: "car" },
    el("div", { class: "car-bar" }, el("span", { class: "tag" }, label), el("span", { class: "car-nav" },
      count, el("button", { type: "button", class: "ghost round", onclick: step(-1), "aria-label": "Previous" }, "←"),
      el("button", { type: "button", class: "ghost round", onclick: step(1), "aria-label": "Next" }, "→"))),
    track);
}

// A row of cards pinned in place while the page scrolls past it: scrolling down moves the cards sideways, from the
// first to the last, then the page carries on. Cards grow towards the middle and lean away at the edges.
function scrollCarousel(cards, label) {
  const track = el("div", { class: "sc-track", "aria-label": "Products" }, cards);
  const count = el("span", { class: "car-count" }, `01 / ${pad(cards.length)}`);
  const bar = el("i", {});
  const sticky = el("div", { class: "sc-sticky" });
  const pin = el("div", { class: "sc-pin" }, sticky);
  const dist = () => Math.max(0, track.scrollWidth - track.clientWidth);
  // the arrows move the page, which moves the row (one card per press)
  const step = (dir) => () => window.scrollBy({ top: dir * ((cards[0]?.getBoundingClientRect().width || 300) + 22), behavior: "smooth" });
  const paint = () => {
    const box = track.getBoundingClientRect(), mid = box.left + box.width / 2;
    let nearest = 0, best = Infinity;
    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect(), off = (r.left + r.width / 2 - mid) / (box.width / 2); // -1 … 1 across the row
      const d = Math.min(1.4, Math.abs(off));
      c.style.setProperty("--sc-scale", (1 - d * 0.1).toFixed(3));
      c.style.setProperty("--sc-tilt", `${(-off * 9).toFixed(2)}deg`);
      c.style.setProperty("--sc-fade", (1 - Math.max(0, d - 0.55) * 0.6).toFixed(3));
      if (Math.abs(off) < best) { best = Math.abs(off); nearest = i; }
    });
    count.textContent = `${pad(nearest + 1)} / ${pad(cards.length)}`;
    bar.style.width = `${dist() > 0 ? Math.max(8, (track.scrollLeft / dist()) * 100) : 100}%`;
  };
  const sync = () => {
    if (!pin.isConnected) { removeEventListener("scroll", queue); removeEventListener("resize", layout); return; }
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const range = pin.offsetHeight - sticky.offsetHeight;
    const progress = range > 0 ? Math.min(1, Math.max(0, (top - pin.getBoundingClientRect().top) / range)) : 0;
    track.scrollLeft = progress * dist();
    paint();
  };
  let raf = 0;
  const queue = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); };
  // the pinned stretch is as long as the row is wide, so one pixel down moves the cards one pixel across
  const layout = () => { pin.style.height = `${sticky.offsetHeight + dist()}px`; queue(); };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", layout);
  requestAnimationFrame(() => requestAnimationFrame(layout));
  for (const img of track.querySelectorAll("img")) img.addEventListener("load", layout, { once: true });
  sticky.append(
    el("div", { class: "car-bar" }, el("span", { class: "tag" }, label, el("small", { class: "sc-hint" }, "  scroll down to move through them")),
      el("span", { class: "car-nav" }, count,
        el("button", { type: "button", class: "ghost round", onclick: step(-1), "aria-label": "Previous product" }, "←"),
        el("button", { type: "button", class: "ghost round", onclick: step(1), "aria-label": "Next product" }, "→"))),
    track, el("div", { class: "sc-progress", "aria-hidden": "true" }, bar));
  return el("div", { class: "sc" }, pin);
}

// The new-product form: grouped steps with guidance, a photo upload, unit suggestions and a live preview card.
function productForm(existing) {
  const f = el("form", { class: "np", novalidate: true });
  const field = (name, label, attrs = {}, hint) => {
    const input = el(attrs.tag || "input", { name, ...attrs, tag: undefined });
    return el("label", { class: "np-field" }, el("span", { class: "np-label" }, label), input, hint ? el("small", { class: "hint" }, hint) : null);
  };
  const UNITS = ["kg", "500 g", "box", "jar", "bottle", "piece", "bunch", "pack", "litre", "per person"];
  const unitChips = el("div", { class: "np-chips" }, UNITS.map((u) => el("button", { type: "button", class: "ghost np-chip", onclick: () => {
    f.elements.unit.value = u; paint(); } }, u)));
  const drop = el("div", { class: "np-drop empty", role: "button", tabindex: "0", "aria-label": "Upload a photo" },
    el("span", {}, el("b", {}, "Add a photo"), el("small", {}, "JPG, PNG or WebP. A clear, bright picture of the product on its own sells best.")));
  const file = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", class: "hidden" });
  const image = el("input", { type: "hidden", name: "image_url" });
  const pickPhoto = () => file.click();
  drop.addEventListener("click", pickPhoto);
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickPhoto(); } });
  file.addEventListener("change", safe(async () => {
    if (!file.files[0]) return;
    drop.classList.add("busy");
    try { const up = await Liwa.upload("image", file.files[0]); image.value = up.url; flash("Photo uploaded"); }
    finally { drop.classList.remove("busy"); }
    paint();
  }));
  const counter = el("small", { class: "np-count" }, "0 / 2000");
  const stock = el("input", { type: "checkbox", name: "is_available", checked: true });

  // live preview
  const pvImg = el("img", { src: pic(existing), alt: "" });
  const pvName = el("h3", {}), pvDesc = el("p", { class: "pcard-desc" }), pvPrice = el("p", { class: "price" });
  const pvState = el("span", { class: "pcard-state" });
  const preview = el("article", { class: "pcard np-card" },
    el("div", { class: "pcard-img" }, pvImg, el("span", { class: "pcard-no" }, pad(existing + 1)), pvState),
    el("div", { class: "pcard-body" }, pvName, pvDesc, pvPrice));
  const paint = () => {
    const v = (k) => (f.elements[k].value || "").trim();
    pvName.textContent = v("name_en") || v("name_ar") || "Your product's name";
    pvDesc.textContent = v("description_en") || "A line or two about it appears here.";
    const price = Number(v("price_aed"));
    pvPrice.replaceChildren(price ? fmt(price.toFixed(2)) : "0.00", el("small", {}, " AED" + (v("unit") ? " / " + v("unit") : "")));
    pvImg.src = image.value || pic(existing);
    drop.classList.toggle("empty", !image.value);
    drop.style.backgroundImage = image.value ? `url("${image.value}")` : "";
    pvState.textContent = stock.checked ? "in stock" : "paused";
    preview.classList.toggle("off", !stock.checked);
    counter.textContent = `${v("description_en").length} / 2000`;
    for (const c of unitChips.children) c.classList.toggle("on", c.textContent === v("unit"));
  };

  f.append(
    el("div", { class: "np-steps" },
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "01"), "What is it?"),
        el("p", { class: "np-lede" }, "Give it the name visitors would ask for. Add the Arabic name too if you have one: visitors can read either."),
        el("div", { class: "np-row" },
          field("name_en", "Name in English", { maxlength: "200", placeholder: "e.g. Khalas dates, premium" }),
          field("name_ar", "Name in Arabic", { maxlength: "200", dir: "rtl", placeholder: "مثال: تمر خلاص" })),
        el("label", { class: "np-field" }, el("span", { class: "np-label" }, "Description", counter),
          el("textarea", { name: "description_en", rows: "4", maxlength: "2000",
            placeholder: "What it is, how and where it's made or grown, what it tastes like, and why it's special to Liwa." }),
          el("small", { class: "hint" }, "Two or three sentences. Mention the season, the farm or the family recipe if there is one.")),
        field("description_ar", "Description in Arabic (optional)", { tag: "textarea", rows: "3", maxlength: "2000", dir: "rtl" })),
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "02"), "Price and unit"),
        el("p", { class: "np-lede" }, "The price is for one unit, exactly as visitors will pay it."),
        el("div", { class: "np-row" },
          el("label", { class: "np-field np-price" }, el("span", { class: "np-label" }, "Price"),
            el("span", { class: "np-money" }, el("input", { name: "price_aed", type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "0.00", required: true }), el("i", {}, "AED"))),
          field("unit", "Sold by", { maxlength: "50", placeholder: "kg, box, jar…" }, "Pick one below or type your own.")),
        unitChips),
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "03"), "Photo"),
        el("p", { class: "np-lede" }, "A photo helps visitors recognise it at your stall and order it again later. Without one, a picture of the region is shown."),
        drop, file, image),
      el("fieldset", { class: "np-step" }, el("legend", {}, el("b", {}, "04"), "Availability"),
        el("label", { class: "np-switch" }, stock, el("span", { class: "np-knob", "aria-hidden": "true" }),
          el("span", {}, el("b", {}, "In stock now"), el("small", {}, "Visitors can order it straight away. Untick to add it paused and restock it later."))),
        el("div", { class: "np-submit" },
          el("button", { type: "submit" }, "Add product"),
          el("small", { class: "muted" }, "You can change the price, pause it or reorder it at any time.")))),
    el("aside", { class: "np-preview" }, el("p", { class: "tag" }, "(how visitors will see it)"), preview,
      el("ul", { class: "np-tips" },
        el("li", {}, "Short names read best on phones."),
        el("li", {}, "Say what's in a box or jar (weight or count)."),
        el("li", {}, "Seasonal? Say when it's available in the description."))));

  f.addEventListener("input", paint);
  f.addEventListener("change", paint);
  f.addEventListener("submit", safe(async (e) => {
    e.preventDefault();
    const v = (k) => (f.elements[k].value || "").trim() || null;
    if (!v("name_en") && !v("name_ar")) { flash("Give the product a name (English or Arabic).", true); f.elements.name_en.focus(); return; }
    if (v("price_aed") === null || Number(v("price_aed")) < 0) { flash("Add a price in AED.", true); f.elements.price_aed.focus(); return; }
    await Liwa.post(`${B}/products`, { name_en: v("name_en"), name_ar: v("name_ar"), description_en: v("description_en"),
      description_ar: v("description_ar"), price_aed: v("price_aed"), unit: v("unit"), image_url: v("image_url"), is_available: stock.checked });
    flash("Product added"); go("products");
  }));
  paint();
  return f;
}

// The home banner: one wavy panorama of six pictures, each a numbered stop that opens that part of the portal.
function heroOf(p, counts = {}) {
  const STOPS = [
    ["profile", "Your story", "Profile and page", p.cover_url || "/img/ch-farms.jpg"],
    ["products", "Inventory", counts.stock !== undefined ? `${counts.stock} in stock` : "Products", "/img/liwa-dates.jpg"],
    ["orders", "Orders", counts.orders !== undefined ? `${counts.orders} waiting` : "From visitors", "/img/ch-crafts.jpg"],
    ["gigs", "Gigs", counts.gigs !== undefined ? `${counts.gigs} open now` : "For young creators", "/img/ch-creators.jpg"],
    ["events", "Events", counts.events !== undefined ? `${counts.events} coming up` : "Tours and workshops", "/img/ch-festival.jpg"],
    ["internships", "Internships", "Train young people", "/img/ch-stories.jpg"],
  ];
  const band = el("div", { class: "wv-band" }, STOPS.map(([, , , src]) => el("div", { class: "wv-panel" }, el("img", { src, alt: "" }))));
  const stops = STOPS.map(([key, title, sub], i) => {
    const b = el("button", { type: "button", class: "ghost wv-stop " + (i % 2 ? "low" : "high") + " c" + i, onclick: () => (key === "profile" && document.querySelector(".who-chip") ? document.querySelector(".who-chip").click() : openPage(key)) },
      el("span", {}, title, el("small", {}, sub)));
    b.style.left = `${((i + 0.5) / STOPS.length) * 100}%`;
    return b;
  });
  return el("section", { class: "wv-hero" },
    el("div", { class: "wv-intro" },
      el("div", {}, el("p", { class: "tag" }, `(${words(p.category) || "business"} · ${words(p.area) || "al dhafra"})`),
        el("h2", { class: "display" }, p.name_en || "Your business")),
      el("div", { class: "wv-intro-r" },
        el("p", { class: "hero-line" }, (p.story_en || "Rooted in Liwa. Told by young creators.").slice(0, 160)),
        el("a", { class: "pill-link", href: `/b/${p.id}` }, "View public page", el("span", {}, "→")))),
    el("div", { class: "wv-scroll" }, el("div", { class: "wv" }, band, stops)));
}

// ---- orders chart: one series (orders per day), bars with a hover tooltip and a table view ----
const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function ordersChart(opts = {}) {
  let days = opts.days || 30;
  const wrap = el("section", { class: "chart" + (opts.compact ? " compact" : "") });
  const head = el("div", { class: "chart-head" });
  const tiles = el("div", { class: "chart-tiles" });
  const plot = el("div", { class: "chart-plot" });
  const tip = el("div", { class: "chart-tip hidden" });
  const tableBox = el("div", { class: "chart-table hidden" });
  let showTable = false;
  const ranges = el("div", { class: "seg" }, [14, 30, 90].map((n) =>
    el("button", { type: "button", class: "ghost" + (n === days ? " on" : ""), onclick: (e) => {
      days = n; ranges.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === e.currentTarget)); load(); } }, `${n} days`)));
  const tableBtn = el("button", { type: "button", class: "ghost", onclick: () => {
    showTable = !showTable; tableBox.classList.toggle("hidden", !showTable); plot.classList.toggle("hidden", showTable);
    tableBtn.textContent = showTable ? "Chart" : "Table"; } }, "Table");
  head.append(el("div", {}, el("p", { class: "tag" }, "(orders coming in)"), el("h3", { class: "chart-title" }, "Orders per day")),
              el("div", { class: "chart-ctl" }, ranges, tableBtn));
  wrap.append(head, ...(opts.compact || opts.split ? [] : [tiles]), plot, tableBox);
  wrap.tiles = tiles;                      // split layout: the caller places the summary tiles elsewhere

  const load = safe(async () => {
    const to = new Date(), from = new Date(); from.setDate(to.getDate() - (days - 1));
    const st = await Liwa.get(`${B}/stats?from=${isoDay(from)}&to=${isoDay(to)}`);
    const byDay = Object.fromEntries((st.orders_per_day || []).map((r) => [r.day, r]));
    const data = [];
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      const r = byDay[isoDay(d)] || {};
      data.push({ date: new Date(d), orders: Number(r.orders || 0), confirmed: Number(r.confirmed || 0), revenue: Number(r.revenue_aed || 0) });
    }
    const total = data.reduce((t, x) => t + x.orders, 0), conf = data.reduce((t, x) => t + x.confirmed, 0);
    const rev = data.reduce((t, x) => t + x.revenue, 0), best = data.reduce((m, x) => (x.orders > m.orders ? x : m), data[0]);
    const fmtD = (d) => d.toLocaleDateString([], { day: "2-digit", month: "short" });
    tiles.replaceChildren(
      el("span", {}, el("b", { class: "red" }, String(total)), `orders · last ${days} days`),
      el("span", {}, el("b", {}, String(conf)), "confirmed or fulfilled"),
      el("span", {}, el("b", {}, rev.toLocaleString([], { maximumFractionDigits: 0 })), "AED confirmed revenue"),
      el("span", {}, el("b", {}, best && best.orders ? fmtD(best.date) : "—"), "busiest day"));

    // geometry
    const W = opts.split ? 620 : 1000, H = opts.compact ? 170 : opts.split ? 440 : 240, L = 34, R = 8, T = 14, Bm = 26;
    const max = Math.max(1, ...data.map((x) => x.orders));
    const step = Math.max(1, Math.ceil(max / 4)), top = step * Math.ceil(max / step);
    const y = (v) => T + (H - T - Bm) * (1 - v / top);
    const slot = (W - L - R) / data.length, bw = Math.max(2, slot - 2);   // 2px surface gap between bars
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img",
                               "aria-label": `Orders per day, last ${days} days: ${total} orders in total` });
    for (let v = 0; v <= top; v += step) {
      svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v ? "grid" : "base" }));
      const t = svgEl("text", { x: L - 8, y: y(v) + 4, class: "axis", "text-anchor": "end" }); t.textContent = v; svg.append(t);
    }
    const every = data.length > 45 ? 14 : data.length > 20 ? 7 : 2;
    data.forEach((x, i) => {
      const x0 = L + i * slot + 1, h = y(0) - y(x.orders);
      if (x.orders > 0) {
        const r = Math.min(4, bw / 2, h);                                   // 4px rounded data end, square at the baseline
        svg.append(svgEl("path", { class: "cbar" + (x === best ? " best" : ""),
          d: `M${x0} ${y(0)} V${y(x.orders) + r} Q${x0} ${y(x.orders)} ${x0 + r} ${y(x.orders)} H${x0 + bw - r} Q${x0 + bw} ${y(x.orders)} ${x0 + bw} ${y(x.orders) + r} V${y(0)} Z` }));
      }
      if ((i % every === 0 && data.length - 1 - i >= every / 2) || i === data.length - 1) {
        const t = svgEl("text", { x: x0 + bw / 2, y: H - 8, class: "axis", "text-anchor": "middle" }); t.textContent = fmtD(x.date); svg.append(t);
      }
      const hit = svgEl("rect", { x: L + i * slot, y: T, width: slot, height: H - T - Bm, class: "hit" });  // hit target bigger than the bar
      hit.addEventListener("mouseenter", () => {
                tip.replaceChildren(el("b", {}, x.date.toLocaleDateString([], { weekday: "short", day: "2-digit", month: "short" })),
          el("span", {}, `${x.orders} order${x.orders === 1 ? "" : "s"}`), el("span", {}, `${x.confirmed} confirmed · ${x.revenue.toLocaleString()} AED`));
        tip.classList.remove("hidden");
        const pr = plot.getBoundingClientRect(), hr = hit.getBoundingClientRect();
        tip.style.left = `${Math.min(hr.left - pr.left + hr.width / 2, pr.width - 90)}px`;
        tip.style.top = `${Math.max(0, (y(x.orders) / H) * pr.height - 70)}px`;
      });
      hit.addEventListener("mouseleave", () => tip.classList.add("hidden"));
      svg.append(hit);
    });
    plot.replaceChildren(svg, tip);
    tableBox.replaceChildren(table(data.filter((x) => x.orders).map((x) => ({ day: fmtD(x.date), orders: x.orders, confirmed: x.confirmed, revenue_aed: x.revenue.toFixed(2) }))));
    if (!total) plot.append(el("p", { class: "chart-empty" }, `No orders in the last ${days} days yet.`));
  });
  load();
  return wrap;
}

// ---- student profile drawer (opens from the side) ----
async function openStudent(id) {
  const s = await Liwa.get(`${B}/students/${id}`);
  document.querySelector(".drawer")?.remove();
  const close = () => { d.classList.remove("in"); setTimeout(() => d.remove(), 400); removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  addEventListener("keydown", esc);
  const chips = (list) => el("div", { class: "chips" }, (list || []).map((x) => el("span", {}, words(x))));
  const stars = Number(s.rating_avg || 0);
  const avatar = el("div", { class: "dr-avatar" }, s.avatar_url ? null : (s.full_name || "?").charAt(0));
  if (s.avatar_url) avatar.style.backgroundImage = `url("${s.avatar_url}")`;
  const gigs = (await Liwa.get(`${B}/gigs`)).filter((g) => g.status === "open");
  const pickGig = el("select", {}, gigs.map((g) => el("option", { value: g.id }, g.title_en || g.title_ar)));
  const d = el("div", { class: "drawer" },
    el("div", { class: "drawer-scrim", onclick: close }),
    el("aside", { class: "drawer-panel", role: "dialog", "aria-label": `Profile of ${s.full_name}` },
      el("button", { type: "button", class: "ghost round drawer-x", onclick: close, "aria-label": "Close" }, "×"),
      el("div", { class: "dr-head" }, avatar,
        el("div", {}, el("p", { class: "tag" }, `(${words(s.education_level)}${s.home_area ? " · " + words(s.home_area) : ""})`),
          el("h3", {}, s.full_name),
          el("p", { class: "dr-sub" }, [s.institution_name, s.grade_or_year].filter(Boolean).join(" · ") || "—"))),
      s.is_minor ? el("p", { class: "dr-minor" }, "Under 18: story sessions must be in a public place with a supervising adult.") : null,
      el("div", { class: "dr-rating" }, el("b", {}, stars.toFixed(1)),
        el("span", { class: "stars" }, "★★★★★".slice(0, Math.round(stars)), el("i", {}, "★★★★★".slice(Math.round(stars)))),
        el("small", {}, `${s.rating_count} rating${s.rating_count === 1 ? "" : "s"}`)),
      (s.endorsements || []).map((e) => el("blockquote", { class: "dr-endorse" }, `“${e.note}”`,
        el("small", {}, `${e.ambassador_first_name}, Youth Ambassador for ${words(e.area)}`))),
      s.bio_en ? el("p", { class: "dr-bio" }, s.bio_en) : null,
      el("p", { class: "dr-label" }, "Skills"), chips(s.skills),
      el("p", { class: "dr-label" }, "Platforms"), chips(s.platforms),
      s.languages && s.languages.length ? [el("p", { class: "dr-label" }, "Languages"), chips(s.languages)] : null,
      el("p", { class: "dr-label" }, "Portfolio"),
      s.portfolio.length ? el("div", { class: "dr-port" }, s.portfolio.map((p2, i) => {
        const a = el("a", { href: p2.url, target: "_blank", rel: "noopener noreferrer", class: "dr-work" },
          el("span", { class: "dr-thumb" }), el("span", {}, p2.title || p2.url, el("small", {}, words(p2.platform) || "link")));
        a.firstChild.style.backgroundImage = `url("${p2.thumbnail_url || pic(i + 1)}")`;
        return a;
      })) : el("p", { class: "muted" }, "No portfolio items yet."),
      el("div", { class: "dr-invite" },
        el("p", { class: "dr-label" }, "Invite to a gig"),
        gigs.length ? el("div", { class: "row-actions" }, pickGig, button("Send invite", async () => {
          await Liwa.post(`${B}/gigs/${pickGig.value}/invite`, { student_id: s.id }); flash(`Invited ${s.full_name}`); }))
          : el("p", { class: "muted" }, "Open a gig first to invite students."))));
  // Open inside the page area only: below the top bar and menu, within the content column.
  const fit = () => {
    const top = document.querySelector(".chrome")?.getBoundingClientRect().bottom || 0;
    const m = document.getElementById("main")?.getBoundingClientRect();
    d.style.top = `${Math.max(0, top)}px`;
    if (m) { d.style.left = `${Math.max(0, m.left)}px`; d.style.right = `${Math.max(0, document.documentElement.clientWidth - m.right)}px`; }
  };
  fit(); addEventListener("resize", fit);
  const done = d.remove.bind(d);
  d.remove = () => { removeEventListener("resize", fit); done(); };
  document.body.append(d);
  requestAnimationFrame(() => d.classList.add("in"));
}
const studentLink = (id, name) => id ? el("button", { type: "button", class: "name-link", onclick: safe(() => openStudent(id)) }, name, el("span", {}, "→")) : name;

const views = {
  async home() {
    const [p, products, orders, events, gigs] = await Promise.all([
      Liwa.get(`${B}/profile`), Liwa.get(`${B}/products`), Liwa.get(`${B}/orders?page_size=100`), Liwa.get(`${B}/events`), Liwa.get(`${B}/gigs`)]);
    const now = new Date();
    const upcoming = events.filter((e) => e.starts_at && new Date(e.starts_at) >= now).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const pending = orders.items.filter((o) => o.status === "pending").length;
    const tile = (n, label, key, accent) => el("button", { type: "button", class: "stat-tile" + (accent ? " accent" : ""),
      onclick: () => openPage(key) }, el("b", {}, pad(n)), el("span", {}, label), el("i", {}, "→"));
    const stall = await views.stall().catch(() => null);
    const counts = { stock: products.filter((r) => r.is_available).length, orders: pending, events: upcoming.length,
                     gigs: gigs.filter((g) => g.status === "open").length };
    return el("div", { class: "home" }, heroOf(p, counts),
      stall ? el("div", { class: "home-stall" }, stall) : null,
      el("div", { class: "stat-row" },
        tile(pending, "orders waiting", "orders", pending > 0),
        tile(products.filter((r) => r.is_available).length, "products in stock", "products"),
        tile(upcoming.length, "upcoming events", "events"),
        tile(gigs.filter((g) => g.status === "open").length, "open gigs", "gigs")),
      ordersChart({ compact: true, days: 30 }),
      el("h2", {}, "Coming up"),
      upcoming.length ? el("div", { class: "next-list" }, upcoming.slice(0, 4).map((e) => {
        const d = new Date(e.starts_at);
        return el("button", { type: "button", class: "ag-item", onclick: () => openPage("events") },
          el("span", { class: "ag-d" }, el("b", {}, pad(d.getDate())), d.toLocaleDateString([], { month: "short" })),
          el("span", { class: "ag-t" }, e.title_en || e.title_ar, el("small", {}, `${words(e.type)} · ${words(e.status)}`)), el("i", { class: "dot s-" + e.status }));
      })) : el("p", { class: "muted" }, "Nothing scheduled yet."));
  },

  async profile() {
    const p = await Liwa.get(`${B}/profile`);
    const fields = [
      ["name_en", "Business name"],
      ["category", "Category", "select", ["farm", "date_grower", "food", "crafts", "family_business", "tour_guide", "experience", "other"]],
      ["area", "Area", "select", ["", "liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"]],
      ["story_en", "Your story", "textarea"], ["address_text", "Street address"],
      ["lat", "Latitude", "number"], ["lng", "Longitude", "number"],
      ["opening_hours", "Opening hours", "textarea"], ["welcomes_visitors", "Visitors can drop in", "checkbox"],
      ["whatsapp_number", "WhatsApp number"], ["instagram_url", "Instagram"], ["tiktok_url", "TikTok"], ["snapchat_url", "Snapchat"],
      ["logo_url", "Logo"], ["cover_url", "Cover image"],
    ];
    const f = form(fields, "Save changes", async (d) => {
      if (d.opening_hours) d.opening_hours = d.opening_hours.trim() === "by_appointment" ? "by_appointment" : JSON.parse(d.opening_hours);
      await Liwa.put(`${B}/profile`, d); flash("Saved"); go("profile");
    });
    for (const [name, , type] of fields) {
      const v = p[name];
      if (type === "checkbox") f.elements[name].checked = !!v;
      else if (v !== null && v !== undefined) f.elements[name].value = typeof v === "object" ? JSON.stringify(v) : v;
    }
    const lab = (name) => f.elements[name].closest("label, .label-like");
    { const l = f.elements.opening_hours.closest("label"), d = el("div", { class: "label-like" }); d.append(...l.childNodes); l.replaceWith(d); }
    const hint = (name, text) => lab(name).append(el("small", { class: "hint" }, text));
    f.elements.whatsapp_number.placeholder = "+9715…"; f.elements.instagram_url.placeholder = "https://instagram.com/…";
    f.elements.tiktok_url.placeholder = "https://tiktok.com/@…"; f.elements.snapchat_url.placeholder = "https://snapchat.com/add/…";
    f.elements.story_en.rows = 5;
    hint("story_en", "Two or three sentences. This is the first thing visitors read.");
    hint("lat", "Tip: in Google Maps, right-click your gate and copy the numbers.");

    // image fields: preview + one-click upload that fills the field
    for (const name of ["logo_url", "cover_url"]) {
      const input = f.elements[name], l = lab(name);
      const preview = el("div", { class: "img-drop" + (name === "logo_url" ? " logo" : "") });
      const paint = () => { preview.style.backgroundImage = input.value ? `url("${input.value}")` : ""; preview.classList.toggle("empty", !input.value); };
      const file = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", class: "hidden" });
      file.addEventListener("change", safe(async () => {
        if (!file.files[0]) return;
        const up = await Liwa.upload("image", file.files[0]); input.value = up.url; paint(); flash("Uploaded. Press Save changes to keep it.");
      }));
      preview.append(el("span", {}, "Click to upload"));
      preview.addEventListener("click", () => file.click());
      input.addEventListener("input", paint); input.placeholder = "Click the box to upload an image";
      l.prepend(preview); l.append(file); l.classList.add("img-field"); paint();
    }

    // opening hours: a weekly picker that writes the JSON the server expects into the (hidden) field
    const hoursBox = f.elements.opening_hours; hoursBox.classList.add("hidden");
    const DAYS = [["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"]];
    const cur = p.opening_hours && typeof p.opening_hours === "object" ? p.opening_hours : {};
    const appt = el("input", { type: "checkbox" }); appt.checked = p.opening_hours === "by_appointment";
    const rows = DAYS.map(([k, label]) => {
      const slots = cur[k] || [];
      const on = el("input", { type: "checkbox" }); on.checked = slots.length > 0;
      const t = (v) => el("input", { type: "time", value: v || "" });
      const o1 = t(slots[0] && slots[0].open || "09:00"), c1 = t(slots[0] && slots[0].close || "17:00");
      const o2 = t(slots[1] && slots[1].open), c2 = t(slots[1] && slots[1].close);
      const row = el("div", { class: "day" + (on.checked ? "" : " closed") }, el("label", { class: "day-name" }, on, label),
        el("span", { class: "slot" }, o1, "–", c1), el("span", { class: "slot two" }, o2, "–", c2), el("span", { class: "closed-word" }, "closed"));
      return { k, on, row, ranges: [[o1, c1], [o2, c2]] };
    });
    const sync = () => {
      for (const r of rows) r.row.classList.toggle("closed", !r.on.checked);
      week.classList.toggle("appt", appt.checked);
      if (appt.checked) { hoursBox.value = "by_appointment"; return; }
      const out = {};
      for (const r of rows) if (r.on.checked) out[r.k] = r.ranges.filter(([o, c]) => o.value && c.value).map(([o, c]) => ({ open: o.value, close: c.value }));
      hoursBox.value = Object.keys(out).length ? JSON.stringify(out) : "";
    };
    const week = el("div", { class: "week" }, rows.map((r) => r.row));
    week.addEventListener("input", sync); appt.addEventListener("change", sync);
    lab("opening_hours").append(el("label", { class: "appt-toggle" }, appt, "By appointment only"), week,
      el("small", { class: "hint" }, "Tick the days you open. Add a second time range for a lunch break."));
    sync();

    // arrange the fields into titled groups
    const group = (no, title, sub, names, cls) => el("fieldset", { class: "fgroup " + (cls || "") },
      el("div", { class: "fgroup-head" }, el("span", { class: "fno" }, no), el("h3", {}, title), el("p", {}, sub)),
      el("div", { class: "fgroup-body" }, names.map(lab)));
    const submit = f.querySelector("button[type=submit]");
    f.classList.add("profile-form");
    f.replaceChildren(
      group("01", "Identity", "How your business appears everywhere.", ["name_en", "category", "area"]),
      group("02", "Story", "Tell visitors who you are.", ["story_en"], "wide"),
      group("03", "Images", "Your logo and a wide cover photo.", ["logo_url", "cover_url"], "imgs"),
      group("04", "Visiting", "When people can come by.", ["opening_hours", "welcomes_visitors"], "wide"),
      group("05", "Find us", "Where you are on the map.", ["address_text", "lat", "lng"]),
      group("06", "Socials", "Where people can follow and message you.", ["whatsapp_number", "instagram_url", "tiktok_url", "snapchat_url"]),
      el("div", { class: "save-bar" }, el("span", {}, el("i", {}), `Status: ${p.status}`), submit));

    return el("div", {}, el("h2", {}, "Edit your profile"), f);
  },

  async products() {
    const rows = await Liwa.get(`${B}/products`);
    const move = (i, dir) => async () => {
      const ids = rows.map((r) => r.id); const j = i + dir; if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]]; await Liwa.post(`${B}/products/reorder`, { ids }); go("products");
    };
    const card = (r, i) => el("article", { class: "pcard" + (r.is_available ? "" : " off") },
      el("div", { class: "pcard-img" }, el("img", { src: r.image_url || pic(i), alt: "", loading: "lazy", draggable: "false" }),
        el("span", { class: "pcard-no" }, pad(i + 1)), el("span", { class: "pcard-state" }, r.is_available ? "in stock" : "paused")),
      el("div", { class: "pcard-body" },
        el("h3", {}, r.name_en || r.name_ar),
        r.description_en ? el("p", { class: "pcard-desc" }, r.description_en) : null,
        el("p", { class: "price" }, fmt(r.price_aed), el("small", {}, " AED" + (r.unit ? " / " + r.unit : ""))),
        el("div", { class: "pcard-actions" },
          button("←", move(i, -1), "ghost round"), button("→", move(i, 1), "ghost round"),
          button(r.is_available ? "Pause" : "Restock", async () => {
            await Liwa.patch(`${B}/products/${r.id}`, { is_available: !r.is_available }); go("products"); }, "ghost"),
          button("Price", async () => { await Liwa.patch(`${B}/products/${r.id}`, { price_aed: Number(ask("New price", r.price_aed)) }); go("products"); }, "ghost"),
          button("Delete", async () => { await Liwa.del(`${B}/products/${r.id}`); go("products"); }, "ghost danger"))));
    const inStock = rows.filter((r) => r.is_available).length;
    return el("div", {}, el("h2", {}, "Products"),
      rows.length ? statRow([{ value: pad(rows.length), label: "Products", accent: true }, { value: pad(inStock), label: "In stock" },
        { value: pad(rows.length - inStock), label: "Paused" }]) : null,
      rows.length ? scrollCarousel(rows.map(card), "(your products)") : el("p", { class: "muted" }, "No products yet. Add your first one below."),
      el("h2", {}, "New product"),
      productForm(rows.length));
  },

  async orders() {
    const page = await Liwa.get(`${B}/orders?page_size=100`);
    const act = (r, status) => button(status, async () => { await Liwa.patch(`${B}/orders/${r.id}`, { status }); go("orders"); });
    // Split page: the numbers and the order list on the left, just the graph on the right.
    const chart = ordersChart({ days: 30, split: true });
    chart.tiles.classList.add("split");
    const left = el("div", { class: "orders-info" }, chart.tiles, el("h2", {}, "Orders"),
      table(page.items, ["reference", "created_at", "customer_name", "customer_phone", "total_aed", "channel", "status", "creator_code_id"], (r) =>
        r.status === "pending" ? [act(r, "confirmed"), act(r, "cancelled")]
          : r.status === "confirmed" ? [act(r, "fulfilled"), act(r, "cancelled")] : []));
    polish(left);
    return el("div", { class: "orders-split" }, left, el("div", { class: "orders-graph" }, chart));
  },

  async stall() {
    const stalls = await Liwa.get(`${B}/stalls`);
    const active = stalls.find((x) => x.is_active);
    let garden = null;
    if (active) {
      const box = el("div", { class: "garden" }), timer = el("p", { class: "tag" });
      const scan = el("a", { class: "scan-link", href: "#", target: "_blank", rel: "noopener" }, "Open the scan link", el("span", {}, "↗"));
      garden = el("section", { class: "garden-wrap" },
        el("div", { class: "garden-side" }, el("p", { class: "tag" }, "(your stall code, grown in Liwa)"),
          el("h3", { class: "display" }, `Stall ${active.stall_label}`),
          el("p", {}, "Visitors scan this at your stall to collect a stamp. The code changes every few seconds, so a photo of it can't be reused."),
          el("p", {}, "Visitors scan it with their phone camera to collect a stamp and save your page."),
          timer, button("Show full screen", () => showQr(active)), scan, el("small", { class: "muted" }, "(for demos)")),
        box);
      mountGarden(box, active, timer, scan);
    }
    // With an active stall the page is just the garden QR: no stall table, no extra boxes.
    if (garden) return garden;
    return el("div", {}, el("h2", {}, "Register for the current festival"),
      form([["stall_label", "Stall label (e.g. A-12)"]], "Register stall", async (d) => {
        await Liwa.post(`${B}/stalls`, d); go("home"); }));
  },

  async gigs() {
    const gigs = await Liwa.get(`${B}/gigs`);
    const out = el("div", {}, el("h2", {}, "Gigs"));
    const panel = el("div");
    const actions = (g) => [
      g.status === "draft" ? button("Open", async () => { await Liwa.post(`${B}/gigs/${g.id}/open`); go("gigs"); }) : null,
      ["draft", "open", "filled"].includes(g.status) ? button("Cancel", async () => { await Liwa.post(`${B}/gigs/${g.id}/cancel`); go("gigs"); }, "ghost danger") : null,
      g.status === "open" ? button("Invite student", async () => {
        await Liwa.post(`${B}/gigs/${g.id}/invite`, { student_id: ask("Student id (see Students tab)") }); flash("Invited"); }, "ghost") : null,
      button("Applicants", async () => {
        const apps = await Liwa.get(`${B}/gigs/${g.id}/applications`);
        const rows = apps.map((a) => ({ ...a, student_name: a.student.full_name, is_minor: a.student.is_minor, skills: a.student.skills }));
        show(panel, el("h3", {}, `Applicants: ${g.title_en || g.title_ar}`),
          el("div", { class: "row-actions" }, apps.map((a) => studentLink(a.student.id || a.student_id, a.student.full_name))),
          table(rows, ["student_name", "is_minor", "skills", "initiated_by", "message", "status"], (a) =>
            a.status === "pending" && a.initiated_by === "student" ? [
              button("Accept", async () => { await Liwa.patch(`${B}/applications/${a.id}`, { status: "accepted" }); flash("Accepted: collaboration started"); go("gigs"); }),
              button("Reject", async () => { await Liwa.patch(`${B}/applications/${a.id}`, { status: "rejected" }); go("gigs"); }, "danger")] : []));
      }, "ghost"),
    ];
    if (!gigs.length) out.append(el("p", { class: "muted" }, "No gigs yet. Create a draft below."));
    else {
      const float = el("img", { class: "echo-pic", alt: "", src: pic(0) });
      const detail = el("div", { class: "echo-detail" });
      const lines = gigs.map((g, i) => {
        const line = el("button", { type: "button", class: "echo-line" }, g.title_en || g.title_ar, el("small", {}, `(${words(g.status)})`));
        const pick = () => {
          lines.forEach((l) => l.classList.toggle("on", l === line));
          float.src = pic(i + 2);
          detail.replaceChildren(
            el("div", { class: "facts" },
              el("span", {}, el("i", {}, "fee"), `${fmt(g.fee_aed)} AED`), el("span", {}, el("i", {}, "commission"), `${fmt(g.commission_percent)}%`),
              el("span", {}, el("i", {}, "deadline"), fmt(g.deadline) || "—"), el("span", {}, el("i", {}, "skills"), fmt(g.skills_needed) || "—"),
              el("span", {}, el("i", {}, "story session"), g.requires_story_session ? "Yes" : "No")),
            el("div", { class: "row-actions" }, actions(g)));
        };
        line.addEventListener("mouseenter", () => { float.src = pic(i + 2); });
        line.addEventListener("click", pick);
        line._pick = pick;
        return line;
      });
      out.append(el("div", { class: "echo" }, el("p", { class: "tag" }, "(rebels at work)"), el("div", { class: "echo-lines" }, lines), float), detail);
      lines[0]._pick();
    }
    out.append(panel, el("h2", {}, "New gig"),
      form([["title_en", "Title"], ["brief_en", "Brief", "textarea"],
            ["deliverables", 'Deliverables JSON e.g. [{"type":"reel","count":2,"platform":"instagram"}]', "json"],
            ["skills_needed", "Skills (comma separated)", "list"], ["fee_aed", "Fee AED", "number"],
            ["commission_percent", "Commission %", "number"], ["deadline", "Deadline", "datetime-local"],
            ["requires_story_session", "Requires story session", "checkbox"]],
        "Create draft", async (d) => { await Liwa.post(`${B}/gigs`, d); go("gigs"); }));
    return out;
  },

  async students(query = "") {
    const page = await Liwa.get(`${B}/students?page_size=100${query}`);
    const grid = page.items.length ? el("div", { class: "stu-grid" }, page.items.map((st, i) => {
      const av = el("span", { class: "stu-av" }, st.avatar_url ? "" : (st.full_name || "?").charAt(0));
      if (st.avatar_url) av.style.backgroundImage = `url("${st.avatar_url}")`;
      return el("button", { type: "button", class: "stu-card", onclick: safe(() => openStudent(st.id)) },
        av, el("span", { class: "stu-main" }, el("b", {}, st.full_name),
          el("small", {}, [words(st.education_level), words(st.home_area)].filter(Boolean).join(" · ")),
          el("span", { class: "chips" }, (st.skills || []).slice(0, 3).map((x) => el("span", {}, words(x))))),
        el("span", { class: "stu-side" }, el("b", {}, Number(st.rating_avg || 0).toFixed(1)), el("small", {}, "★"),
          st.is_minor ? el("i", { class: "minor" }, "under 18") : null),
        (st.endorsements || []).length ? el("span", { class: "stu-endorse" }, "★ Endorsed by ", st.endorsements.map((e) => e.ambassador_first_name).join(", ")) : null,
        el("span", { class: "stu-go" }, "View profile →"));
    })) : el("p", { class: "muted" }, "No students match.");
    return el("div", {}, el("h2", {}, "Find young creators"),
      form([["skills", "Skills (comma)"], ["platforms", "Platforms (comma)"],
            ["area", "Area", "select", ["", "liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"]],
            ["education_level", "Level", "select", ["", "school", "university"]], ["min_rating", "Min rating", "number"]],
        "Search", async (d) => render(await views.students("&" + new URLSearchParams(d).toString()))),
      el("p", { class: "tag" }, `(${page.total} creators · click one to open their profile)`), grid);
  },

  async collabs() {
    const list = await Liwa.get(`${B}/collaborations`);
    const out = el("div", {}, el("h2", {}, "Collaborations"));
    for (const c of list) {
      const card = el("div", { class: "card" }, el("h3", {}, `${c.gig.title_en || c.gig.title_ar} · `, studentLink(c.student.id || c.student_id, c.student.full_name), ` · ${c.status}`),
        el("p", { class: "muted" }, `Creator code: ${c.creator_code || "-"}${c.student.is_minor ? " · student is under 18" : ""}`));
      const publicLabel = (s) => s.status !== "completed" ? "" : !s.shared_publicly ? "Not shared by student"
        : s.hidden_by_business_at ? "Hidden" : "On your page";
      card.append(el("strong", {}, "Story sessions"), table(c.story_sessions.map((s) => ({ ...s, public_story: publicLabel(s) })),
        ["scheduled_at", "location_text", "is_public_location", "supervisor_name", "status", "notes_en", "heritage_topics", "public_story"], (s) =>
          s.status === "scheduled" ? [
            button("Confirm it happened", async () => { await Liwa.patch(`${B}/story-sessions/${s.id}`, { action: "confirm" }); go("collabs"); }),
            button("Cancel", async () => { await Liwa.patch(`${B}/story-sessions/${s.id}`, { action: "cancel" }); go("collabs"); }, "danger")]
          : s.status === "completed" && s.shared_publicly ? [
            s.hidden_by_business_at
              ? button("Show on my page", async () => { await Liwa.patch(`${B}/story-sessions/${s.id}`, { action: "show_story" }); go("collabs"); })
              : button("Hide from public", async () => { await Liwa.patch(`${B}/story-sessions/${s.id}`, { action: "hide_story" }); go("collabs"); }, "secondary")]
          : []));
      card.append(el("strong", {}, "Deliverables"), table(c.deliverables, ["platform", "post_url", "caption", "status", "feedback"], (d) =>
        d.status === "submitted" ? [
          button("Approve", async () => { await Liwa.patch(`${B}/deliverables/${d.id}`, { status: "approved" }); go("collabs"); }),
          button("Request changes", async () => { await Liwa.patch(`${B}/deliverables/${d.id}`, { status: "changes_requested", feedback: ask("Feedback") }); go("collabs"); })] : []));
      if (c.status === "approved" && !c.my_rating) {
        card.append(button("Rate student", async () => {
          await Liwa.post(`${B}/collaborations/${c.id}/ratings`, { stars: Number(ask("Stars 1-5", "5")), comment: ask("Comment") }); go("collabs"); }));
      }
      out.append(card);
    }
    if (!list.length) out.append(el("p", { class: "muted" }, "No collaborations yet."));
    return out;
  },

  async events() {
    const list = await Liwa.get(`${B}/events`);
    const panel = el("div");
    const actions = (e) => [
        e.status === "draft" ? button("Submit for approval", async () => { await Liwa.post(`${B}/events/${e.id}/submit`); go("events"); }) : null,
        ["draft", "pending", "published"].includes(e.status) ? button("Capacity", async () => {
          await Liwa.patch(`${B}/events/${e.id}`, { capacity: Number(ask("Capacity", e.capacity)) }); go("events"); }, "ghost") : null,
        e.status === "published" ? button("Completed", async () => { await Liwa.patch(`${B}/events/${e.id}`, { status: "completed" }); go("events"); }, "ghost") : null,
        ["draft", "pending", "published"].includes(e.status) ? button("Cancel", async () => { await Liwa.patch(`${B}/events/${e.id}`, { status: "cancelled" }); go("events"); }, "ghost danger") : null,
        button("Attendees", async () => {
          const att = await Liwa.get(`${B}/events/${e.id}/attendees`);
          show(panel, el("h3", {}, `Attendees: ${e.title_en}`),
            form([["ticket_code", "Ticket code"]], "Check in", async (d) => {
              const r = await Liwa.post(`${B}/events/${e.id}/checkin`, d);
              flash(r.already_checked_in ? "Already checked in" : `Checked in (party of ${r.party_size})`); }),
            table(att, ["ticket_code", "holder_display_name", "party_size", "status", "checked_in_at"]));
          panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }, "ghost"),
        button("Volunteers", async () => {
          const vols = await Liwa.get(`${B}/events/${e.id}/volunteers`);
          const rows = vols.map((v) => ({ ...v, student_name: v.student.full_name, is_minor: v.student.is_minor }));
          show(panel, el("h3", {}, `Volunteers: ${e.title_en}`), table(rows, ["student_name", "is_minor", "role_text", "status", "hours"], (v) =>
            v.status === "applied" ? [
              button("Approve", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "approved" }); flash("Approved"); }),
              button("Reject", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "rejected" }); flash("Rejected"); }, "danger")]
            : v.status === "approved" ? [
              button("Attended", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "attended", hours: Number(ask("Hours", "3")) }); flash("Hours verified"); }),
              button("No-show", async () => { await Liwa.patch(`${B}/volunteer-signups/${v.id}`, { status: "no_show" }); flash("Marked no-show"); }, "secondary")] : []));
          panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }, "ghost"),
    ];
    // ---- calendar: a month grid with the events laid on their days, an agenda beside it, details below ----
    const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const dated = list.filter((e) => e.starts_at).map((e) => ({ e, d: new Date(e.starts_at) })).sort((x, y) => x.d - y.d);
    const byDay = {};
    for (const x of dated) (byDay[key(x.d)] = byDay[key(x.d)] || []).push(x);
    const today = day0(new Date());
    const next = dated.find((x) => x.d >= today) || dated[dated.length - 1];
    let month = next ? new Date(next.d.getFullYear(), next.d.getMonth(), 1) : new Date(today.getFullYear(), today.getMonth(), 1);
    let chosen = next ? next.e : null;

    const detail = el("div", { class: "ev-detail" });
    const grid = el("div", { class: "cal-grid" });
    const title = el("div", { class: "cal-title" });
    const agenda = el("div", { class: "agenda" });

    const showDetail = (e) => {
      chosen = e;
      if (!e) { detail.replaceChildren(el("div", { class: "ev-empty" }, el("p", { class: "tag" }, "(event details)"),
        el("h3", {}, "Pick an event"), el("p", { class: "muted" }, "Click a day on the calendar or an event in the list to see everything about it here."))); paint(); return; }
      panel.replaceChildren();
      const d = e.starts_at ? new Date(e.starts_at) : null, end = e.ends_at ? new Date(e.ends_at) : null;
      detail.replaceChildren(el("article", { class: "ev-card" },
        (() => { const im = el("div", { class: "ev-img" }, el("span", { class: "ev-status s-" + e.status }, words(e.status)));
          im.style.backgroundImage = `url("${EVENT_PIC[e.type] || pic(0)}")`; return im; })(),
        el("div", { class: "ev-body" },
          el("div", { class: "ev-date" }, el("b", {}, d ? pad(d.getDate()) : "--"),
            el("span", {}, d ? d.toLocaleDateString([], { month: "long" }) : "date to be set", el("small", {}, d ? d.toLocaleDateString([], { weekday: "long" }) : ""))),
          el("p", { class: "tag" }, `(${words(e.type)}${e.area ? " · " + words(e.area) : ""})`),
          el("h3", {}, e.title_en || e.title_ar),
          el("div", { class: "facts" },
            el("span", {}, el("i", {}, "time"), d ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + (end ? " – " + end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "") : "—"),
            el("span", {}, el("i", {}, "places"), fmt(e.capacity) || "—"),
            el("span", {}, el("i", {}, "price"), `${fmt(e.base_price_aed) || "0"} AED`),
            el("span", {}, el("i", {}, "volunteers"), fmt(e.volunteer_slots) || "0")),
          e.description_en ? el("p", { class: "ev-desc" }, e.description_en) : null,
          el("dl", { class: "ev-more" }, [
            ["Where", [e.location_text, words(e.area)].filter(Boolean).join(" · ")],
            ["Interests", (e.interests || []).map(words).join(", ")],
            ["Ages", e.min_age ? `${e.min_age} and over` : "All ages"],
            ["Family friendly", e.family_friendly ? "Yes" : "No"],
            ["Passport stamp", e.gives_stamp ? "Yes, visitors get a stamp" : "No"],
            ["Accessibility", e.accessibility_notes_en],
          ].filter(([, v]) => v).map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
          e.rejection_note ? el("p", { class: "ev-note" }, "Organiser note: " + e.rejection_note) : null,
          el("div", { class: "row-actions" }, actions(e)))));
      paint();
    };

    function paint() {
      title.replaceChildren(
        el("button", { type: "button", class: "ghost round", "aria-label": "Previous month", onclick: () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); paint(); } }, "←"),
        el("h3", {}, el("b", {}, month.toLocaleDateString([], { month: "long" })), " ", month.getFullYear()),
        el("button", { type: "button", class: "ghost round", "aria-label": "Next month", onclick: () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); paint(); } }, "→"));
      const first = (month.getDay() + 6) % 7, days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
      const cells = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => el("span", { class: "cal-wd" }, w));
      for (let i = 0; i < first; i++) cells.push(el("span", { class: "cal-cell pad" }));
      for (let n = 1; n <= days; n++) {
        const d = new Date(month.getFullYear(), month.getMonth(), n), evs = byDay[key(d)] || [];
        const c = el("button", { type: "button", class: "cal-cell" + (evs.length ? " has" : "") + (+d === +today ? " today" : "")
                                                  + (evs.some((x) => x.e === chosen) ? " sel" : "") }, el("span", { class: "n" }, n));
        if (evs.length) {
          c.style.setProperty("--pic", `url("${EVENT_PIC[evs[0].e.type] || pic(n)}")`);
          c.append(el("span", { class: "cal-ev" }, evs[0].e.title_en || evs[0].e.title_ar), evs.length > 1 ? el("span", { class: "more" }, `+${evs.length - 1}`) : null);
          c.addEventListener("click", () => showDetail(evs[0].e));
        } else c.disabled = true;
        cells.push(c);
      }
      grid.replaceChildren(...cells);
      agenda.replaceChildren(el("p", { class: "tag" }, "(all events)"), ...(dated.length ? dated.map(({ e, d }) =>
        el("button", { type: "button", class: "ag-item" + (e === chosen ? " sel" : "") + (d < today ? " past" : ""),
                       onclick: () => { month = new Date(d.getFullYear(), d.getMonth(), 1); showDetail(e); } },
          el("span", { class: "ag-d" }, el("b", {}, pad(d.getDate())), d.toLocaleDateString([], { month: "short" })),
          el("span", { class: "ag-t" }, e.title_en || e.title_ar, el("small", {}, `${words(e.type)} · ${words(e.status)}`)),
          el("i", { class: "dot s-" + e.status }))) : [el("p", { class: "muted" }, "No events yet.")]),
        ...list.filter((e) => !e.starts_at).map((e) => el("button", { type: "button", class: "ag-item", onclick: () => showDetail(e) },
          el("span", { class: "ag-d" }, el("b", {}, "--"), "tbc"), el("span", { class: "ag-t" }, e.title_en || e.title_ar, el("small", {}, words(e.status))))));
    }

    const out = el("div", {}, el("h2", {}, "Year-round events"),
      el("div", { class: "ev2" },
        el("div", { class: "ev2-left" }, el("div", { class: "cal-main cal-sm" }, title, grid), agenda),
        el("div", { class: "ev2-right" }, detail, panel)),
      el("h2", {}, "New event (draft)"),
      form([["title_en", "Title"], ["description_en", "Description", "textarea"],
            ["type", "Type", "select", ["tour", "heritage_site", "farm_visit", "harvest", "workshop", "seasonal_event", "other"]],
            ["interests", "Interests (comma)", "list"],
            ["area", "Area", "select", ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"]],
            ["location_text", "Location"], ["lat", "Latitude", "number"], ["lng", "Longitude", "number"],
            ["starts_at", "Starts", "datetime-local"], ["ends_at", "Ends", "datetime-local"], ["duration_minutes", "Duration (min)", "number"],
            ["capacity", "Capacity", "number"], ["base_price_aed", "Price AED", "number"], ["family_friendly", "Family friendly", "checkbox"],
            ["min_age", "Min age", "number"], ["accessibility_notes_en", "Accessibility"], ["volunteer_slots", "Volunteer slots", "number"],
            ["gives_stamp", "Gives a stamp", "checkbox"]],
        "Create draft", async (d) => { await Liwa.post(`${B}/events`, d); go("events"); }));
    showDetail(chosen);
    return out;
  },

  async internships() {
    const list = await Liwa.get(`${B}/internships`);
    const TRACK_PIC = { documenting: "/img/ch-stories.jpg", marketing: "/img/ch-crafts.jpg", guiding: "/img/ch-desert.jpg",
                        hosting: "/img/ch-festival.jpg", operations: "/img/ch-farms.jpg" };
    const panel = el("div", { class: "intern-detail" });
    const endorsementText = (es) => es.map((e) => `${e.ambassador_first_name} (${words(e.area)}): "${e.note}"`).join(" · ");
    const fmtDay = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString([], { day: "2-digit", month: "short" }) : "—";
    const showPlacements = async (i) => {
      const rows = await Liwa.get(`${B}/internships/${i.id}/placements`);
      const view = rows.map((p) => ({ ...p, student_name: p.student.full_name, under_18: p.student.is_minor,
        school: p.student.institution_name, endorsed_by_ambassador: endorsementText(p.endorsements) }));
      show(panel, el("section", { class: "panel" },
        el("div", { class: "panel-head" }, el("h2", {}, `Applicants and interns: ${i.title_en || i.title_ar}`)),
        el("p", { class: "muted" }, `Supervisor: ${i.supervisor_name}. Under-18 interns' guardians are told when they're accepted and when they finish.`),
        table(view, ["student_name", "under_18", "school", "status", "message", "endorsed_by_ambassador", "hours_verified", "hours_submitted", "verification_code"], (p) =>
          p.status === "applied" ? [
            button("Accept", async () => { await Liwa.patch(`${B}/internship-placements/${p.id}`, { decision: "accept" }); flash("Accepted"); showPlacements(i); }),
            button("Reject", async () => { await Liwa.patch(`${B}/internship-placements/${p.id}`, { decision: "reject" }); flash("Rejected"); showPlacements(i); }, "danger")]
          : p.status === "active" ? [
            button("Hours", () => show(panel, el("section", { class: "panel" },
              el("div", { class: "panel-head" }, el("h2", {}, `${p.student.full_name}: hours`)),
              table(p.logs, ["work_date", "hours", "summary", "status"], (lg) => lg.status === "submitted" ? [
                button("Verify", async () => { await Liwa.patch(`${B}/internship-logs/${lg.id}`, { decision: "verify" }); flash("Verified"); showPlacements(i); }),
                button("Reject", async () => { await Liwa.patch(`${B}/internship-logs/${lg.id}`, { decision: "reject" }); flash("Rejected"); showPlacements(i); }, "danger")] : []),
              button("Back", () => showPlacements(i), "secondary")))),
            button("Complete", async () => {
              const r = await Liwa.post(`${B}/internship-placements/${p.id}/complete`, { note: ask("A short note about their work (optional)") || null });
              flash(`Completed: ${r.verified_hours} hours. Verification code ${r.verification_code}`); showPlacements(i);
            }, "secondary")]
          : [])));
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const open = list.filter((i) => i.status === "open");
    const cards = list.map((i) => el("article", { class: "intern-card" },
      el("div", { class: "ic-pic" }, el("img", { src: TRACK_PIC[i.track] || pic(0), alt: "", loading: "lazy" }),
        el("span", { class: "ic-status s-" + i.status }, words(i.status))),
      el("div", { class: "ic-body" },
        el("p", { class: "tag" }, `(${words(i.track)} · ${words(i.area)})`),
        el("h3", {}, i.title_en || i.title_ar),
        el("p", { class: "ic-dates" }, `${fmtDay(i.starts_on)} – ${fmtDay(i.ends_on)} · ${i.hours_per_week} h a week`),
        el("div", { class: "ic-facts" },
          el("span", {}, el("b", {}, String(Number(i.stipend_aed || 0).toFixed(0))), "AED stipend"),
          el("span", {}, el("b", {}, `${i.seats_left}/${i.seats}`), "places left"),
          el("span", {}, el("b", {}, String(i.applicants || 0)), "applicants")),
        el("p", { class: "muted" }, `Funding: ${words(i.funding_source || i.funding_requested)}${i.funding_source ? "" : " (requested)"} · Supervisor: ${i.supervisor_name}`),
        i.review_note ? el("p", { class: "ic-note" }, `Organiser's note: ${i.review_note}`) : null,
        el("div", { class: "ic-actions" },
          ["draft", "rejected"].includes(i.status) ? button("Submit for approval", async () => { await Liwa.post(`${B}/internships/${i.id}/submit`); flash("Sent to the organisers"); go("internships"); }) : null,
          ["open", "closed"].includes(i.status) ? button("Applicants & interns", () => showPlacements(i)) : null,
          i.status === "open" ? button("Close", async () => { await Liwa.post(`${B}/internships/${i.id}/close`); go("internships"); }, "secondary") : null))));
    const tile = (n, label, accent) => el("div", { class: "stat-tile" + (accent ? " accent" : "") }, el("b", {}, pad(n)), el("span", {}, label));
    return el("div", {},
      el("p", { class: "intern-lede" }, "Offer young people from Al Dhafra a placement: documenting, marketing, guiding, hosting or running things. "
        + "The organisers approve each internship and decide who funds the stipend (often the festival committee)."),
      el("div", { class: "stat-row" },
        tile(open.length, "open internships", true),
        tile(list.reduce((t, i) => t + (i.applicants || 0), 0), "applicants"),
        tile(open.reduce((t, i) => t + (i.seats_left || 0), 0), "places left"),
        tile(list.filter((i) => i.status === "pending" || i.status === "draft").length, "waiting to go live")),
      list.length ? el("div", { class: "intern-grid" }, cards) : el("p", { class: "muted" }, "No internships yet. Create your first one below."),
      panel,
      el("h2", {}, "New internship (draft)"),
      form([["title_en", "Title"], ["description_en", "What the intern will do", "textarea"],
            ["track", "Track", "select", ["documenting", "marketing", "guiding", "hosting", "operations"]],
            ["area", "Area", "select", ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma", "other"]],
            ["starts_on", "Starts", "date"], ["ends_on", "Ends", "date"], ["hours_per_week", "Hours per week", "number"],
            ["seats", "Places", "number"], ["stipend_aed", "Stipend per intern (AED)", "number"], ["min_age", "Minimum age (optional)", "number"],
            ["supervisor_name", "Supervisor's name"], ["funding_requested", "Who should fund the stipend?", "select", ["committee", "business", "other"]]],
        "Create draft", async (d) => { await Liwa.post(`${B}/internships`, d); flash("Draft created. Submit it for approval."); go("internships"); }));
  },

  async results(query = "") {
    const [stats, codes] = await Promise.all([Liwa.get(`${B}/stats${query}`), Liwa.get(`${B}/codes`)]);
    return el("div", {}, el("h2", {}, "Results"),
      form([["from", "From", "date"], ["to", "To", "date"]], "Apply", async (d) => render(await views.results("?" + new URLSearchParams(d).toString()))),
      statRow([{ value: stats.followers_total, label: "Followers", accent: true }, { value: stats.followers_gained, label: "Gained in these dates" },
               { value: (stats.by_creator_code || []).length, label: "Creator codes selling" }, { value: (stats.events || []).length, label: "Events" }]),
      el("h3", {}, "Stamps per day"), table(stats.stamps_per_day), el("h3", {}, "Orders per day"), table(stats.orders_per_day),
      el("h3", {}, "By creator code"), table(stats.by_creator_code), el("h3", {}, "Events"), table(stats.events),
      el("h3", {}, "Creator codes"), table(codes, ["code", "student_name", "commission_percent", "visits", "confirmed_orders", "revenue_aed", "commission_aed"]));
  },

  async earnings() {
    const page = await Liwa.get(`${B}/earnings?page_size=100`);
    const selected = new Set();
    return el("div", {}, el("h2", {}, "Payments to creators (record only)"),
      statRow([{ value: fmt(page.totals_aed.owed), label: "Still owed (AED)", accent: true }, { value: fmt(page.totals_aed.paid), label: "Paid (AED)" },
               { value: page.items.length, label: "Payments listed" }]),
      table(page.items, ["student_name", "type", "amount_aed", "status", "funding_source", "paid_at"], (r) =>
        r.status === "owed" ? [el("input", { type: "checkbox", onchange: (e) => e.target.checked ? selected.add(r.id) : selected.delete(r.id) })] : []),
      form([["note", "Note"]], "Mark selected as paid by us", async (d) => {
        await Liwa.post(`${B}/earnings/mark-paid`, { ids: [...selected], funding_source: "business", ...d }); go("earnings"); }));
  },

  messages: () => threadsView(),
  notifications: () => notificationsView(),
};

// ---- the palm-garden QR (qrtree.js): a live stall QR you tap to flip between garden and scannable code ----
function mountGarden(box, stall, timerEl, linkEl) {
  const canvas = el("canvas", { class: "garden-canvas", "aria-label": "Stall QR code drawn as a palm garden. Tap to show the scannable code." });
  const hint = el("button", { type: "button", class: "garden-hint" }, "Tap the palm to see the QR code");
  const src = new Image();
  const tree = QrTree.create(canvas);
  const flip = () => { const flat = tree.toggle(); hint.textContent = flat ? "Tap the code to grow the palm back" : "Tap the palm to see the QR code"; box.classList.toggle("flat", flat); };
  canvas.addEventListener("click", flip); hint.addEventListener("click", flip);
  src.onload = () => { const m = QrTree.readMatrix(src); if (m) tree.setMatrix(m); };
  box.replaceChildren(canvas, hint);
  let shown = false;                       // stop polling once the garden has been on screen and then left it
  const tick = safe(async () => {
    if (canvas.isConnected) shown = true;
    else if (shown) { clearInterval(timer); return; }
    const q = await Liwa.get(`${B}/stalls/${stall.id}/qr/current`);
    src.src = q.png_data_url;
    if (linkEl && q.scan_url) linkEl.href = q.scan_url;
    if (timerEl) timerEl.textContent = `Code refreshes in ${q.expires_in}s`;
  });
  const timer = setInterval(tick, 4000);
  tick();
  addEventListener("resize", tree.redraw);
  return { stop: () => clearInterval(timer), flip };
}

let qrGarden = null;
function showQr(stall) {
  const screen = document.getElementById("qr-screen");
  document.getElementById("qr-label").textContent = `Stall ${stall.stall_label}`;
  screen.classList.remove("hidden");
  if (qrGarden) qrGarden.stop();
  qrGarden = mountGarden(document.getElementById("qr-garden"), stall, document.getElementById("qr-timer"));
  if (screen.requestFullscreen) screen.requestFullscreen().catch(() => {});
}
document.getElementById("qr-close").addEventListener("click", () => {
  if (qrGarden) { qrGarden.stop(); qrGarden = null; }
  document.getElementById("qr-garden").replaceChildren();
  document.getElementById("qr-screen").classList.add("hidden");
  if (document.fullscreenElement) document.exitFullscreen();
});

// ---- chat window: a floating button bottom right opens your conversations (same as the student portal) ----
const Chat = {
  threads: [], timer: null, btn: null, box: null, count: null,
  seenKey: () => "liwa_seen_" + ME.id,
  seen() { try { return JSON.parse(localStorage.getItem(this.seenKey())) || {}; } catch { return {}; } },
  markSeen(th) { localStorage.setItem(this.seenKey(), JSON.stringify({ ...this.seen(), [th.id]: th.last_message_at })); },
  isNew(th) { return !!th.last_message_at && this.seen()[th.id] !== th.last_message_at; },
  when: (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : ""),
  setup() {
    this.count = el("b", { class: "bc-count" });
    this.btn = el("button", { type: "button", class: "bc-btn", "aria-label": "Messages", "aria-expanded": "false", onclick: () => (this.box.hidden ? this.open() : this.close()) },
      navIcon("messages"), this.count);
    this.box = el("section", { class: "bc-box", role: "dialog", "aria-label": "Messages" }); this.box.hidden = true;
    this.box.addEventListener("keydown", (e) => { if (e.key === "Escape") this.close(); });
    document.body.append(this.box, this.btn);
    this.refresh().catch(() => {});
    setInterval(() => { if (!document.hidden && this.box.hidden) this.refresh().catch(() => {}); }, 30000);
  },
  async refresh() {
    this.threads = await Liwa.get("/api/v1/threads");
    this.count.textContent = this.threads.filter((th) => this.isNew(th)).length || "";
  },
  close() { clearInterval(this.timer); this.box.hidden = true; this.btn.setAttribute("aria-expanded", "false"); this.btn.focus(); },
  async open() { this.box.hidden = false; this.btn.setAttribute("aria-expanded", "true"); await this.contacts(); },
  head(title, sub, back) {
    return el("div", { class: "bc-head" },
      back ? el("button", { type: "button", class: "bc-round", "aria-label": "All conversations", onclick: () => this.contacts() }, "‹") : null,
      el("div", { class: "bc-grow" }, el("h2", {}, title), sub ? el("small", {}, sub) : null),
      el("button", { type: "button", class: "bc-round", "aria-label": "Close", onclick: () => this.close() }, "×"));
  },
  async contacts() {
    clearInterval(this.timer);
    const body = el("div", { class: "bc-contacts" }, el("p", { class: "muted" }, "Loading…"));
    this.box.replaceChildren(this.head("Messages"), body);
    try { await this.refresh(); } catch (e) { body.replaceChildren(el("p", { class: "muted" }, e.message)); return; }
    body.replaceChildren(...(this.threads.length ? this.threads.map((th) => el("button", { type: "button", class: "bc-contact", onclick: safe(() => this.talk(th)) },
      el("span", { class: "bc-ini" }, (th.student_name || "?").split(" ").map((w) => w[0]).slice(0, 2).join("")),
      el("span", { class: "bc-grow" }, el("strong", {}, th.student_name || "Student"), el("small", {}, th.gig_title_en || "")),
      el("span", { class: "bc-when" }, th.last_message_at ? fmtShort(th.last_message_at) : "", this.isNew(th) ? el("i", { class: "bc-dot", "aria-label": "New" }) : null)))
      : [el("p", { class: "bc-empty" }, "When you choose a student for a gig, your chat with them opens here.")]));
  },
  async talk(th) {
    clearInterval(this.timer);
    const log = el("div", { class: "bc-log" });
    let newest = "";
    const load = async () => {
      const r = await Liwa.get(`/api/v1/threads/${th.id}/messages?page_size=100`);
      const top = r.items[0]?.id || "none";
      if (top === newest || !log.isConnected) return;
      newest = top;
      if (r.items[0]) { th.last_message_at = r.items[0].created_at; this.markSeen(th); }
      this.count.textContent = this.threads.filter((x) => this.isNew(x)).length || "";
      log.replaceChildren(...(r.items.length ? r.items.slice().reverse().map((m) => {
        const mine = m.sender_user_id === ME.id;
        const report = mine ? null : el("button", { type: "button", class: "bc-report", onclick: safe(async () => {
          const reason = prompt("Why are you reporting this message?"); if (!reason) return;
          await Liwa.post("/api/v1/reports", { target_type: "message", target_id: m.id, reason }); flash("Reported. An organiser will review it.");
        }) }, "Report");
        return el("div", { class: "bc-msg" + (mine ? " me" : "") }, m.body,
          el("small", {}, this.when(m.created_at), m.was_redacted ? " · contact details hidden" : "", report ? " · " : "", report));
      }) : [el("p", { class: "bc-empty" }, "Say hello and agree a time for the story session.")]));
      log.scrollTop = log.scrollHeight;
    };
    const input = el("textarea", { rows: 1, maxlength: 2000, required: true, "aria-label": "Message", placeholder: "Write a message" });
    const send = el("form", { class: "bc-send" }, input, el("button", { type: "submit" }, "Send"));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send.requestSubmit(); } });
    send.addEventListener("submit", safe(async (ev) => {
      ev.preventDefault();
      const text = input.value.trim(); if (!text) return;
      await Liwa.post(`/api/v1/threads/${th.id}/messages`, { body: text });
      input.value = ""; await load();
    }));
    this.box.replaceChildren(this.head(th.student_name || "Student", th.gig_title_en, true), log,
      el("p", { class: "bc-note" }, "Keep chats on Liwa. With under-18s, phone numbers, emails and handles are hidden."), send);
    await load(); input.focus();
    this.timer = setInterval(() => { if (!log.isConnected) clearInterval(this.timer); else if (!document.hidden) load().catch(() => {}); }, 8000);
  },
};
const fmtShort = (d) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });

let SUB = null; // [menu item, page] while a grouped page is open
function render(node) {
  if (SUB) {
    const [parent, cur] = SUB;
    polish(node);
    const tabs = el("nav", { class: "sub-tabs", "aria-label": "In this section" }, GROUPS[parent].map(([k, label]) =>
      el("button", { type: "button", class: k === cur ? "on" : "", "aria-current": k === cur ? "page" : undefined, onclick: () => go(k) }, label)));
    node = el("div", { class: "sub-page" }, tabs, node);
  }
  show("main", node);
}
// Until an organiser approves the account, only these pages work (the others need an active account).
const PENDING_PAGES = new Set(["profile", "notifications"]);
const go = safe(async (key) => {
  if (ME && ME.status !== "active" && !PENDING_PAGES.has(key)) key = "profile";
  if (GROUPS[key]) key = GROUPS[key][0][0];
  const page = await views[key]();
  SUB = PARENT[key] ? [PARENT[key], key] : null;
  render(page);
});

(async () => {
  ME = await Liwa.boot("business");
  if (!ME) return;
  const banner = statusBanner(ME);
  if (banner) show("banner", banner);
  const bar = nav(ME.status === "active" ? SECTIONS : [["profile", "Profile"], ["notifications", "Notifications"]], go);
  show("nav", bar);
  if (ME.status === "active") Chat.setup();
  go(bar.dataset.start);
})();

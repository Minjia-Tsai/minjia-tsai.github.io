const $ = (s) => document.querySelector(s),
  icons = siteIcons(),
  I = (k) => icons[k] || "",
  E = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    ),
  ok = (x) => /^(https?:\/\/|mailto:)/i.test(x || "") || validPath(x),
  img = (x) => /^data:image\/(png|jpeg|webp|gif);base64,/.test(x || ""),
  M = $("#modal"),
  L = $("#light"),
  main = $("main"),
  labels = ["about", "blog", "projects", "cv", "3D printing", "drawings"],
  paths = ["", "blog", "projects", "cv", "3d-printing", "drawings"],
  keys = ["profile", "blog", "projects", "jobs", "printing", "drawings"];
let studio = location.protocol === "file:" && !document.body.dataset.route;
let db = window.MINJIA_CONTENT,
  page = 0,
  id = "",
  tag = "",
  num = 0,
  idx = 0,
  timer;
// 用共用 app.js 的位置判斷站點根目錄，適用 github.io/ 與 github.io/repo/。
const siteRoot = new URL("./", document.currentScript.src);
const template = studio ? document.documentElement.cloneNode(true) : null;
const validPath = (value) =>
  /^#?\/(?:(?:blog|projects|cv|3d-printing|drawings)(?:\/[a-z0-9-]+)?\/?)?$/.test(value || "");
const defaultSlugs = { "blog/ai": "ai-revolution", "projects/learning": "msa" };
function publicSlug(section, entry) {
  return entry.slug || defaultSlugs[section + "/" + entry.id] || entry.id;
}
function lookup(i, k) {
  return k && db[keys[i]]?.find((x) => x.id === k || publicSlug(paths[i], x) === k);
}
function link(i, k = "") {
  const x = lookup(i, k);
  const route = (i ? paths[i] + "/" : "") + (k ? (x ? publicSlug(paths[i], x) : k) + "/" : "");
  return studio ? "#/" + route : new URL(route, siteRoot).href;
}
function destination(value) {
  if (!validPath(value)) return value;
  const [section, k] = value.replace(/^#?\//, "").split("/");
  return link(Math.max(0, paths.indexOf(section)), k);
}
// 已分享的舊版網址會指向實際目錄，避免切換頁面時多留一筆瀏覽紀錄。
function legacyRoute() {
  if (!studio && location.hash.startsWith("#/") && validPath(location.hash)) {
    location.replace(destination(location.hash));
    return true;
  }
  return false;
}
const siteName = () => db.profile[0].name.trim().split(/\s+/)[0],
  nameHTML = () => {
    let a = siteName();
    return (
      "<b>" +
      E(a) +
      "</b>" +
      '<span class="seal" aria-hidden="true">' +
      E(Array.from((db.profile[0].cn || a).trim())[0]) +
      "</span>"
    );
  },
  btn = (icon, label, act, cls = "") =>
    `<button type="button" class="${cls}" aria-label="${label}" title="${label}" onclick="${act}">${I(icon) || label}</button>`;
// 主題名稱與瀏覽器偏好。實際色碼見 style.css。
const rootEl = document.documentElement;
const looks = { base: "經典", dango: "丸子", pop: "普普", ink: "水墨" };
let choice = "";
const prefKey = "minjia-look-" + siteRoot.pathname;
if (!studio)
  try {
    choice = localStorage.getItem(prefKey);
  } catch {}
function styleList() {
  const k = rootEl.dataset.skin;
  return `<div class="choose"><button type="button" class="trigger" title="切換風格" aria-label="選擇風格，目前為${looks[k]}" aria-haspopup="menu" aria-controls="style-menu" aria-expanded="false" onclick="toggleStyles()" onkeydown="styleKeys(event)">${looks[k]}</button><div class="choices" id="style-menu" hidden role="menu" aria-label="風格" onkeydown="styleKeys(event)">${Object.entries(
    looks,
  )
    .map(
      ([key, name]) =>
        `<button type="button" role="menuitemradio" aria-checked="${key === k}" tabindex="-1" data-style="${key}" onclick="pickLook(this.dataset.style)">${name}</button>`,
    )
    .join("")}</div></div>`;
}
function closeStyles(focus = false) {
  let m = $("#style-menu");
  if (!m || m.hidden) return;
  m.hidden = true;
  $(".trigger").setAttribute("aria-expanded", "false");
  if (focus) $(".trigger").focus({ preventScroll: true });
}
function toggleStyles(edge) {
  let m = $("#style-menu");
  if (!m.hidden) return closeStyles(true);
  $("nav").classList.remove("open");
  m.hidden = false;
  $(".trigger").setAttribute("aria-expanded", "true");
  if (edge) m.children[edge === 1 ? 0 : m.children.length - 1].focus();
}
function styleKeys(e) {
  const m = $("#style-menu"),
    b = [...m.children],
    i = b.indexOf(e.target);
  if (e.key === "Escape") {
    e.preventDefault();
    closeStyles(true);
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  const down = e.key === "ArrowDown" || e.key === "Home";
  if (m.hidden) return toggleStyles(down ? 1 : -1);
  b[
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? b.length - 1
        : i < 0
          ? down
            ? 0
            : b.length - 1
          : (i + (down ? 1 : -1) + b.length) % b.length
  ].focus();
}
async function pickLook(k) {
  closeStyles(true);
  if (k !== rootEl.dataset.skin) await switchLook(k);
  $(".trigger")?.focus({ preventScroll: true });
}
for (let ev of ["pointerdown", "focusin"])
  document.addEventListener(ev, (e) => {
    if (!e.target.closest(".choose")) closeStyles();
  });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeStyles(true);
});
async function switchLook(k) {
  if (!Object.hasOwn(looks, k)) return;
  if (studio) {
    await saveLook(k);
  } else {
    choice = k;
    try {
      localStorage.setItem(prefKey, k);
    } catch {}
    render();
  }
}
function paintPage(profile) {
  rootEl.dataset.skin = Object.hasOwn(looks, choice)
    ? choice
    : Object.hasOwn(looks, profile.styleKey)
      ? profile.styleKey
      : profile.styleKey === "business"
        ? "base"
        : "ink";
}
function mode(toggle = false) {
  let b = matchMedia("(prefers-color-scheme:dark)").matches;
  try {
    b = JSON.parse(localStorage.getItem("mt-theme")) ?? b;
    if (toggle) localStorage.setItem("mt-theme", JSON.stringify(!b));
  } catch {}
  document.documentElement.classList.toggle("dark", toggle ? !b : b);
  if (toggle) {
    navbar();
    paintPage(db.profile[0]);
  }
}
mode();

// 共用導覽列
function navbar() {
  $("#nav").innerHTML =
    `<a class="brand" href="${E(link(0))}" aria-label="首頁">${page ? nameHTML() : ""}</a><nav>${labels.map((l, i) => `<a href="${link(i)}" onclick="$('nav').classList.remove('open')" ${i === page ? 'class="active" aria-current="page"' : ""}>${l}</a>`).join("")}</nav>` +
    btn("search", "搜尋 Ctrl K", "findAll()") +
    btn(
      document.documentElement.classList.contains("dark") ? "sun" : "moon",
      "切換深淺色",
      "mode(true)",
    ) +
    styleList() +
    (studio ? btn("settings", "管理內容", "manage()") : "") +
    btn("menu", "導覽選單", "$('nav').classList.toggle('open')").replace("<button", '<button id="menu"');
}

// 水墨與地形插畫。已上傳相片時會優先顯示相片。
function landscape(k, h) {
  const uid = "ink" + k.replace(/[^a-zA-Z0-9]/g, "");
  let seed = Array.from(k).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 9),
    r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  let defs = "",
    marks = "",
    tall = h > 300;
  const mountain = (j, base, peak, x0, width, alpha, woods) => {
    let ys = [],
      phase = 10 * r(),
      noise = 0;
    for (let x = -20; x < 383; x++) {
      let v = (x - x0) / width;
      noise = noise * 0.88 + (r() - 0.5) * 4.8;
      let m =
        Math.exp(-v * v * 0.88) *
        (0.82 +
          0.1 * Math.cos(v * 6 + phase) +
          0.065 * Math.cos(v * 15 + phase) +
          0.04 * Math.sin(x * 0.36));
      ys.push([x, Math.round(base - peak * m + noise + Math.sin(x / 23 + phase) * 4)]);
    }
    let g = uid + j,
      pts = ys.map((e) => e.join(",")).join(" ");
    defs +=
      '<linearGradient id="' +
      g +
      '" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--ink)" stop-opacity="' +
      alpha +
      '"/><stop offset=".68" stop-color="var(--ink)" stop-opacity="' +
      alpha * 0.45 +
      '"/><stop offset="1" stop-color="var(--paper)" stop-opacity="0"/></linearGradient>';
    marks +=
      '<polygon points="' +
      pts +
      " 382," +
      (base + 26) +
      " -20," +
      (base + 26) +
      '" fill="url(#' +
      g +
      ')"/>';
    for (let n = 0; n < 105; n++) {
      let [x, y] = ys[Math.floor(r() * ys.length)],
        l = base - y;
      if (l < 14) continue;
      let a = 1 + r() * 7;
      marks +=
        '<polyline points="' +
        x +
        "," +
        y +
        " " +
        (x - a) +
        "," +
        (y + l * 0.24) +
        " " +
        (x - 3 * a) +
        "," +
        (y + l * (0.28 + r() * 0.42)) +
        '" fill="none" stroke="var(--ink)" stroke-width="' +
        (r() * 3 + 0.15) +
        '" opacity="' +
        alpha * r() * 0.21 +
        '"/>';
      if (woods && n % 2 === 0) {
        let ht = 3 + r() ** 3 * 24;
        marks +=
          '<g fill="var(--ink)" opacity="' +
          alpha * 0.85 +
          '" transform="translate(' +
          x +
          " " +
          (y + 1) +
          ") scale(" +
          ht / 16 +
          ')"><polygon points="0,-17 3,-8 1,-9 4,-4 2,-5 5,0 -4,0 -2,-5 -4,-4 -1,-10 -3,-8"/></g>';
      }
    }
  };
  let flip = r() > 0.5;
  if (k === "learning") {
    mountain(0, h * 0.44, h * 0.4, 60, 152, 0.21, false);
    mountain(1, h * 0.64, h * 0.64, 240, 62, 0.4, false);
    mountain(2, h * 0.67, h * 0.35, 354, 115, 0.73, true);
    mountain(3, h * 0.88, h * 0.39, 0, 90, 0.57, true);
    mountain(4, h * 1.03, h * 0.37, 300, 130, 0.93, true);
  } else if (k === "quality") {
    mountain(0, h * 0.49, h * 0.33, 174, 114, 0.2, false);
    mountain(1, h * 0.55, h * 0.44, 15, 160, 0.45, false);
    mountain(2, h * 0.65, h * 0.28, 287, 138, 0.27, false);
    mountain(3, h * 0.87, h * 0.3, 350, 110, 0.59, true);
    mountain(4, h * 1.09, h * 0.82, 8, 81, 0.95, true);
  } else {
    mountain(0, h * 0.47, h * 0.35, 155, 128, 0.17, false);
    mountain(1, h * 0.53, h * 0.48, 295, 94, 0.29, false);
    mountain(2, h * 0.6, h * 0.43, 25, 110, 0.45, false);
    mountain(3, h * 0.72, h * 0.38, 342, 125, 0.58, true);
    mountain(4, h * 0.82, h * 0.37, 10, 85, 0.83, true);
    mountain(5, h * 0.98, h * 0.35, 368, 88, 0.92, true);
    mountain(6, h * 1.04, h * 0.24, 5, 121, 0.98, true);
  }
  let ripples = "";
  for (let i = 0; i < 86; i++) {
    let x = 65 + r() * 230,
      y = h * (0.71 + 0.29 * r());
    ripples +=
      '<line x1="' +
      x +
      '" x2="' +
      (x + r() * 46) +
      '" y1="' +
      y +
      '" y2="' +
      y +
      '" stroke="var(--ink)" opacity="' +
      (0.04 + r() * 0.17) +
      '" stroke-width=".6"/>';
  }
  return `<g class="wash"><defs>${defs}<filter id="${uid}wash" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".15 .085" numOctaves="4" seed="11" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="11" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".45"/></filter></defs><g transform="${flip ? "translate(360 0) scale(-1 1)" : ""}"><ellipse cx="${k === "learning" ? 100 : k === "quality" ? 272 : 172}" cy="${h * 0.235}" rx="23" ry="23" fill="var(--sun)"/><g filter="url(#${uid}wash)">${marks}</g>${ripples}<g opacity="${k === "learning" || k === "esop" ? 0 : 1}" transform="translate(175 ${h * 0.815})" fill="var(--ink)"><polygon points="-16,-3 -8,-1 9,-1 17,-4 11,1 -10,1"/><polygon points="3,-1 4,-10 7,-10 8,-1"/><ellipse cx="5.5" cy="-12" rx="1.7" ry="2"/><line x1="1" y1="-12" x2="13" y2="5" stroke="var(--ink)" stroke-width="1"/></g></g></g>`;
}
function illustration(k) {
  let portrait = k === "profile",
    h = portrait ? 480 : 240,
    lines = "",
    colors = {
      learning: ["#f7e7f5", "#ac129e"],
      esop: ["#e1f1f4", "#126679"],
      quality: ["#ffefdc", "#b5562f"],
      profile: ["#f6ecea", "#722460"],
    },
    [bg, fg] = colors[k] || ["#ede6f4", "#6f478b"];
  for (let i = 0; i < 51; i++) {
    let p = "";
    for (let x = -2; x < 367; x += 3) {
      let y = portrait
        ? 242 +
          i * 5 +
          36 * Math.sin(x / 65 + i / 12) +
          12 * Math.cos(x / 23 - i / 13) +
          5 * Math.sin(x / 11 + i / 9) -
          65 * Math.exp(-((x - 252) ** 2) / 4200)
        : 150 +
          i * 1.7 -
          (k === "esop"
            ? 75 * Math.sin(x / 80 + i / 20)
            : k === "quality"
              ? 50 * Math.cos(x / 26 + i / 22) * Math.sin(x / 90)
              : 125 * Math.exp(-((x - 120 - i * 2.3) ** 2) / 2800));
      p += (x === -2 ? "M" : "L") + x + " " + y.toFixed(1);
    }
    lines += '<path d="' + p + ' V520H-2Z" fill="' + bg + '" stroke="' + fg + '" stroke-width="1.15"/>';
  }
  return `<svg role="img" data-wash="${E(k)}" aria-label="山水插畫" viewBox="0 0 360 ${h}" preserveAspectRatio="xMidYMid slice"><g class="ridge"><rect width="360" height="${h}" fill="${bg}"/><circle cx="235" cy="${portrait ? 140 : 74}" r="${portrait ? 61 : 30}" fill="${portrait ? "#cf3095" : fg}" opacity=".85"/>${lines}</g>${rootEl.dataset.skin === "ink" ? landscape(k, h) : ""}</svg>`;
}
const image = (x, c = "") =>
  img(x.image)
    ? `<img class="${c}" src="${x.image}" alt="${E(x.alt || x.title || x.name)}" loading="lazy">`
    : illustration(x.id === "me" ? "profile" : x.id);

// 各分頁內容
function about(p) {
  return `<h1>${nameHTML()}</h1><p class="intro">${E(p.cn)}　${E(p.role)}</p><figure class="photo">${image(p)}<figcaption>${E(p.place)}<br>${E(p.email)}</figcaption></figure><div class="bio">${body(p.bio)}</div><div class="news"><h2>news</h2>${db.news.map((x) => `<p><b>${E(x.date)}</b><span>${ok(x.url) ? '<a href="' + E(destination(x.url)) + '">' + E(x.title) + "</a>" : E(x.title)}</span></p>`).join("")}</div><div class="social">${[
    ["github", "GitHub", p.github],
    ["mail", "Email", p.email ? "mailto:" + p.email : ""],
    ["linkedin", "LinkedIn", p.linkedin],
    ["book-open", "Blog", link(1)],
    ["file-down", "CV", link(3)],
  ]
    .map(([i, l, u]) =>
      ok(u) || u === link(1) || u === link(3)
        ? `<a href="${E(destination(u))}" aria-label="${l}" title="${l}">${I(i)}</a>`
        : "",
    )
    .join("")}<small>projects · field notes · curriculum vitae</small></div>`;
}
function body(t = "") {
  return t
    .split(/\n+/)
    .filter(Boolean)
    .map((x) =>
      x.startsWith("## ")
        ? "<h2>" + E(x.slice(3)) + "</h2>"
        : x.startsWith("> ")
          ? "<blockquote>" + E(x.slice(2)) + "</blockquote>"
          : "<p>" + E(x) + "</p>",
    )
    .join("");
}
const badges = (x) =>
    [x.material, x.layer, x.time]
      .filter(Boolean)
      .map((v) => '<span class="badge">' + E(v) + "</span>")
      .join(" "),
  empty = (msg) =>
    '<div class="empty">' +
    msg +
    (studio ? "<p></p>" + btn("", "新增作品", "openEditor(keys[page])", "outline") : "") +
    "</div>";
function cards(a) {
  return (
    [...new Set(a.map((x) => x.category || "selected works"))]
      .map(
        (g) =>
          `<h2 class="group">${E(g)}</h2><div class="grid">${a
            .filter((x) => (x.category || "selected works") === g)
            .map(
              (x) =>
                `<a class="tile ${page === 4 ? "square" : ""}" href="${link(page, x.id)}">${image(x)}<div class="pad"><h2>${E(x.title)}</h2><p>${E(x.summary)}</p>${badges(x)}</div></a>`,
            )
            .join("")}</div>`,
      )
      .join("") || empty("尚未刊登作品")
  );
}
const specs = { machine: "機台", material: "材料", layer: "層高", fill: "填充率", time: "耗時" },
  pair = (a, b) => (b ? '<div class="pair"><b>' + E(a) + "</b><span>" + E(b) + "</span></div>" : "");
function detail(x) {
  return `<article class="detail ${page === 1 ? "story" : ""}"><a href="${link(page)}">← ${labels[page]}</a><h1>${E(x.title)}</h1><p class="meta">${E(x.date || x.tech || x.category)}　${E(x.tags)}</p>${img(x.image) ? image(x, "cover") : ""}<div class="gallery">${(
    x.photos || []
  )
    .filter(img)
    .map(
      (p, i) =>
        '<a href="' +
        p +
        '" target="_blank"><img src="' +
        p +
        '" alt="' +
        E(x.title) +
        " " +
        (i + 1) +
        '"></a>',
    )
    .join("")}</div>${
    page === 4
      ? Object.entries(specs)
          .map(([k, l]) => pair(l, x[k]))
          .join("")
      : ""
  }${page === 1 ? "" : "<p>" + E(x.summary) + "</p>"}${x.metric ? "<blockquote>" + E(x.metric) + "</blockquote>" : ""}${body(x.body)}${ok(x.url) ? '<a class="outline" href="' + E(destination(x.url)) + '">' + (page === 4 ? "下載模型 ↗" : x.url.replace(/^#/, "").startsWith("/blog/") ? "閱讀完整文章 →" : "開啟連結 ↗") + "</a>" : ""}</article>`;
}
function blog(p) {
  const tags = (x) =>
      (x.tags || "")
        .split(/[,，、]/)
        .map((t) => t.trim())
        .filter(Boolean),
    ts = [...new Set(db.blog.flatMap(tags))],
    a = db.blog.filter((x) => !tag || tags(x).includes(tag)),
    features = a.filter((x) => x.featured);
  num = Math.min(num, Math.max(0, Math.ceil(a.length / 5) - 1));
  return `<div class="blog"><h1>${E(p.blog)}</h1><h2>${E(p.subtitle)}</h2></div><div class="tags">${["", ...ts].map((t, i) => `<button class="${tag === t ? "active" : ""}" data-tag="${E(t)}" onclick="tag=this.dataset.tag;num=0;render()">${i ? "# " + E(t) : "全部"}</button>`).join("")}</div>
 ${features.length && !num ? '<div class="features grid">' + features.map((x) => `<a class="tile pad" href="${link(1, x.id)}"><small>featured</small><h2>${E(x.title)}</h2><p>${E(x.summary)}</p><small>${E(x.date)}</small></a>`).join("") + "</div>" : ""}
 ${
   a
     .slice(num * 5, num * 5 + 5)
     .map(
       (x) =>
         `<a class="post" href="${link(1, x.id)}">${img(x.image) ? image(x) : ""}<h3>${E(x.title)}</h3><p>${E(x.summary)}</p><small>${Math.max(1, Math.ceil((x.body || "").length / 400))} 分鐘閱讀 · ${E(x.date)} · ${E(x.tags)}</small></a>`,
     )
     .join("") || empty("尚未刊登文章")
 }<div class="pages">${a.length > 5 ? Array.from({ length: Math.ceil(a.length / 5) }, (_, i) => btn("", i + 1, "num=" + i + ";render();scrollTo(0,0)", i === num ? "active" : "")).join("") : ""}</div>`;
}
function cv(p) {
  let sections = {
    基本資料:
      pair("姓名", [p.cn, p.name].filter(Boolean).join(" · ")) +
      pair("地點", p.place) +
      pair("Email", p.email) +
      pair("電話", p.phone) +
      pair("LinkedIn", p.linkedin) +
      E(p.summary),
  };
  for (const [k, t] of [
    ["jobs", "工作經歷"],
    ["edu", "教育背景"],
    ["projects", "代表專案"],
    ["skills", "核心技能"],
  ])
    if (db[k].length)
      sections[t] = db[k]
        .map((x) =>
          k === "skills"
            ? pair(x.title, x.body)
            : `<div class="pair"><div>${x.date ? '<span class="badge">' + E(x.date) + "</span>" : ""}<div style="font-size:11.2px">${E(x.place || x.tech)}</div></div><div><b style="font-size:16px">${k === "projects" ? '<a href="' + link(2, x.id) + '">' + E(x.title) + "</a>" : E(x.title)}</b><div style="font-size:15.2px">${E(x.org)}</div>${
                k === "projects"
                  ? E(x.summary) + " " + E(x.metric)
                  : "<ul>" +
                    (x.body || "")
                      .split("\n")
                      .filter(Boolean)
                      .map((t) => "<li>" + E(t) + "</li>")
                      .join("") +
                    "</ul>"
              }</div></div>`,
        )
        .join("");
  return (
    '<div class="cv"><div class="toc">' +
    Object.keys(sections)
      .map((t, i) => btn("", t, "$('#sec" + i + "').scrollIntoView()"))
      .join("") +
    '</div><div><div class="flex space"><h1>cv</h1>' +
    btn("file-down", "列印或另存 PDF", "print()", "pdf") +
    "</div>" +
    Object.entries(sections)
      .map(
        ([t, c], i) => '<section id="sec' + i + '" class="tile"><h2>' + t + "</h2>" + c + "</section>",
      )
      .join("") +
    "</div></div>"
  );
}
function light(i) {
  if (!db.drawings.length) return;
  idx = (i + db.drawings.length) % db.drawings.length;
  let x = db.drawings[idx];
  L.innerHTML =
    "<div>" +
    btn("x", "關閉", "L.close()") +
    "</div>" +
    image(x) +
    "<div>" +
    btn("chevron-left", "上一張", "light(idx-1)") +
    E(x.title) +
    " · " +
    E(x.date) +
    btn("chevron-right", "下一張", "light(idx+1)") +
    "</div>" +
    E(x.body);
  if (!L.open) L.showModal();
  if (!studio) {
    history.replaceState(null, "", link(5, x.id));
    id = x.id;
    document.body.dataset.route = paths[5] + "/" + publicSlug(paths[5], x) + "/";
  }
}

// 公開版讀取每個目錄的頁面路徑，本機編輯器則用雜湊切換。
function render() {
  paintPage(db.profile[0]);
  const route = studio ? location.hash.slice(2) : document.body.dataset.route || "";
  let [slug, item] = route.split("/");
  page = Math.max(0, paths.indexOf(slug));
  id = item || "";
  const p = db.profile[0],
    a = db[keys[page]],
    x = lookup(page, id);
  if (!studio && id && !x) {
    location.replace(link(page));
    return;
  }
  navbar();
  document.title = siteName() + " · " + (x?.title || labels[page]);
  $("footer").innerHTML =
    "© " + new Date().getFullYear() + " " + E(p.name) + " <span> · " + E(p.place) + "</span>";
  main.innerHTML =
    page === 0
      ? about(p)
      : page === 3
        ? cv(p)
        : x && page !== 5
          ? detail(x)
          : page === 1
            ? blog(p)
            : "<h1>" +
              labels[page] +
              '</h1><p class="muted">' +
              {
                2: "品質管理、流程自動化與 AI 協作開發。",
                4: "列印作品、材料選擇與成形參數。",
                5: "素描、線稿與手繪作品。",
              }[page] +
              "</p>" +
              (page === 5
                ? '<div class="wall">' +
                  a
                    .map(
                      (x, i) =>
                        `<a class="art" href="${link(5, x.id)}" onclick="event.preventDefault();light(${i})">${image(x)}<span>${E(x.title)}　${E(x.date)}</span></a>`,
                    )
                    .join("") +
                  "</div>" +
                  (a.length ? "" : empty("尚未刊登畫作"))
                : cards(a));
  if (page === 5 && x) light(a.indexOf(x));
  progress();
}
function progress() {
  $("#line").style.width =
    Math.min(100, (100 * scrollY) / Math.max(1, document.documentElement.scrollHeight - innerHeight)) +
    "%";
  $("#top").hidden = scrollY < 240;
  let n = 0,
    ss = [...document.querySelectorAll(".cv section")];
  ss.forEach((v, i) => {
    if (
      v.getBoundingClientRect().top <= 100 ||
      innerHeight + scrollY >= document.documentElement.scrollHeight - 2
    )
      n = i;
  });
  document.querySelectorAll(".toc button").forEach((v, i) => v.classList.toggle("active", i === n));
}
function popup(title, html) {
  M.innerHTML =
    '<div class="head flex space"><b>' +
    E(title) +
    "</b>" +
    btn("x", "關閉", "M.close()") +
    "</div>" +
    html;
  if (!M.open) M.showModal();
  M.scrollTop = 0;
}

// 站內搜尋
function findAll() {
  popup(
    "搜尋網站",
    '<div class="box"><input id="query" type="search" placeholder="搜尋文章、作品、經歷…" oninput="results()"><div id="results"></div></div>',
  );
  results();
  $("#query").focus();
}
function results() {
  let q = $("#query").value.toLowerCase(),
    out = [];
  for (const [k, i] of Object.entries({
    profile: 0,
    blog: 1,
    projects: 2,
    printing: 4,
    drawings: 5,
    jobs: 3,
    edu: 3,
    skills: 3,
    news: 0,
  }))
    for (const x of db[k])
      if (
        Object.entries(x)
          .filter(([n]) => !["image", "photos"].includes(n))
          .map((e) => e[1])
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
        out.push(
          '<a class="post" onclick="M.close()" href="' +
            link(i, [0, 3].includes(i) ? "" : x.id) +
            '">' +
            E(x.title || x.name) +
            " <small>" +
            labels[i] +
            "</small></a>",
        );
  $("#results").innerHTML = out.join("") || "找不到相關內容";
}
function toast(t) {
  clearTimeout(timer);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 3600);
}
window.addEventListener("hashchange", () => {
  if (legacyRoute()) return;
  M.close();
  L.close();
  tag = "";
  num = 0;
  scrollTo(0, 0);
  render();
});
window.addEventListener("scroll", progress);
document.addEventListener("keydown", (e) => {
  if (L.open) {
    if (e.key === "ArrowLeft") light(idx - 1);
    if (e.key === "ArrowRight") light(idx + 1);
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (!M.open) findAll();
  }
});

L.addEventListener("close", () => {
  if (page !== 5) return;
  if (!studio) {
    history.replaceState(null, "", link(5));
    document.body.dataset.route = paths[5] + "/";
    id = "";
  } else if (location.hash.startsWith("#/drawings/")) history.replaceState(null, "", link(5));
});
// 公開站不載入編輯器。直接開啟本機檔案時，等編輯器準備好再顯示。
if (studio) {
  const editor = document.createElement("script");
  editor.src = "./editor.js";
  editor.onload = async () => {
    await openStore;
    render();
  };
  editor.onerror = () => {
    studio = false;
    render();
    toast("本機預覽：請將 editor.js 放在相同資料夾以啟用管理功能。");
  };
  document.body.appendChild(editor);
} else if (!legacyRoute()) render();

// 圖示集中於檔尾，網站不需要連線到外部圖示服務。
function siteIcons() {
  return {
    search:
      '\n<svg\n  class="lucide lucide-search"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <circle cx="11" cy="11" r="8" />\n  <path d="m21 21-4.3-4.3" />\n</svg>\n',
    sun: '\n<svg\n  class="lucide lucide-sun"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <circle cx="12" cy="12" r="4" />\n  <path d="M12 2v2" />\n  <path d="M12 20v2" />\n  <path d="m4.93 4.93 1.41 1.41" />\n  <path d="m17.66 17.66 1.41 1.41" />\n  <path d="M2 12h2" />\n  <path d="M20 12h2" />\n  <path d="m6.34 17.66-1.41 1.41" />\n  <path d="m19.07 4.93-1.41 1.41" />\n</svg>\n',
    moon: '\n<svg\n  class="lucide lucide-moon"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />\n</svg>\n',
    menu: '\n<svg\n  class="lucide lucide-menu"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <line x1="4" x2="20" y1="12" y2="12" />\n  <line x1="4" x2="20" y1="6" y2="6" />\n  <line x1="4" x2="20" y1="18" y2="18" />\n</svg>\n',
    "arrow-up":
      '\n<svg\n  class="lucide lucide-arrow-up"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="m5 12 7-7 7 7" />\n  <path d="M12 19V5" />\n</svg>\n',
    "file-down":
      '\n<svg\n  class="lucide lucide-file-down"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />\n  <path d="M14 2v4a2 2 0 0 0 2 2h4" />\n  <path d="M12 18v-6" />\n  <path d="m9 15 3 3 3-3" />\n</svg>\n',
    mail: '\n<svg\n  class="lucide lucide-mail"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <rect width="20" height="16" x="2" y="4" rx="2" />\n  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />\n</svg>\n',
    "book-open":
      '\n<svg\n  class="lucide lucide-book-open"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M12 7v14" />\n  <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />\n</svg>\n',
    settings:
      '\n<svg\n  class="lucide lucide-settings"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />\n  <circle cx="12" cy="12" r="3" />\n</svg>\n',
    x: '\n<svg\n  class="lucide lucide-x"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M18 6 6 18" />\n  <path d="m6 6 12 12" />\n</svg>\n',
    plus: '\n<svg\n  class="lucide lucide-plus"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M5 12h14" />\n  <path d="M12 5v14" />\n</svg>\n',
    pencil:
      '\n<svg\n  class="lucide lucide-pencil"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />\n  <path d="m15 5 4 4" />\n</svg>\n',
    "trash-2":
      '\n<svg\n  class="lucide lucide-trash-2"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M3 6h18" />\n  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />\n  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />\n  <line x1="10" x2="10" y1="11" y2="17" />\n  <line x1="14" x2="14" y1="11" y2="17" />\n</svg>\n',
    "chevron-left":
      '\n<svg\n  class="lucide lucide-chevron-left"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="m15 18-6-6 6-6" />\n</svg>\n',
    "chevron-right":
      '\n<svg\n  class="lucide lucide-chevron-right"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="m9 18 6-6-6-6" />\n</svg>\n',
    "arrow-down":
      '\n<svg\n  class="lucide lucide-arrow-down"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M12 5v14" />\n  <path d="m19 12-7 7-7-7" />\n</svg>\n',
    download:
      '\n<svg\n  class="lucide lucide-download"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />\n  <polyline points="7 10 12 15 17 10" />\n  <line x1="12" x2="12" y1="15" y2="3" />\n</svg>\n',
    image:
      '\n<svg\n  class="lucide lucide-image"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />\n  <circle cx="9" cy="9" r="2" />\n  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />\n</svg>\n',
    upload:
      '\n<svg\n  class="lucide lucide-upload"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />\n  <polyline points="17 8 12 3 7 8" />\n  <line x1="12" x2="12" y1="3" y2="15" />\n</svg>\n',
    check:
      '\n<svg\n  class="lucide lucide-check"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M20 6 9 17l-5-5" />\n</svg>\n',
    "grip-vertical":
      '\n<svg\n  class="lucide lucide-grip-vertical"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <circle cx="9" cy="12" r="1" />\n  <circle cx="9" cy="5" r="1" />\n  <circle cx="9" cy="19" r="1" />\n  <circle cx="15" cy="12" r="1" />\n  <circle cx="15" cy="5" r="1" />\n  <circle cx="15" cy="19" r="1" />\n</svg>\n',
    github:
      '\n<svg\n  class="lucide lucide-github"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />\n  <path d="M9 18c-4.51 2-5-2-7-2" />\n</svg>\n',
    linkedin:
      '\n<svg\n  class="lucide lucide-linkedin"\n  xmlns="http://www.w3.org/2000/svg"\n  width="24"\n  height="24"\n  viewBox="0 0 24 24"\n  fill="none"\n  stroke="currentColor"\n  stroke-width="2"\n  stroke-linecap="round"\n  stroke-linejoin="round"\n>\n  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />\n  <rect width="4" height="12" x="2" y="9" />\n  <circle cx="4" cy="4" r="2" />\n</svg>\n',
  };
}
/* ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

*/

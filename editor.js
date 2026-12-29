// 本機管理工具。編輯內容先寫入 IndexedDB，不會直接修改磁碟上的檔案。

const types = {
  profile: "個人資料",
  news: "最新消息",
  blog: "文章",
  projects: "專案",
  jobs: "工作經歷",
  edu: "學歷",
  skills: "技能",
  printing: "3D 列印",
  drawings: "畫作",
};
const fields = {
  profile: "name cn role place email phone github linkedin image bio summary blog subtitle",
  news: "title date url",
  blog: "title date tags summary featured image body url",
  projects: "title category summary tech metric image photos body url",
  jobs: "title date org place body",
  edu: "title date org place body",
  skills: "title body",
  printing: "title category image photos summary machine material layer fill time body url",
  drawings: "title date image alt body",
};
const names = {
  ...specs,
  title: "標題",
  date: "日期或期間",
  category: "分類",
  org: "公司或學校",
  place: "地點",
  tech: "技術與工具",
  metric: "成果",
  body: "內文",
  bio: "自我介紹",
  summary: "摘要",
  featured: "精選文章",
  name: "英文姓名",
  cn: "中文姓名",
  role: "職稱",
  email: "Email",
  phone: "電話",
  github: "GitHub 網址",
  linkedin: "LinkedIn 網址",
  image: "封面圖片",
  photos: "多角度照片",
  url: "連結",
  tags: "標籤（用逗號分隔）",
  alt: "替代文字",
  blog: "部落格名稱",
  subtitle: "部落格副標",
  draft: "存為草稿，不公開",
};
L.addEventListener("close", () => (L.innerHTML = ""));
let store,
  all = structuredClone(db),
  draft,
  kind,
  undo = null,
  writing = false,
  pending = 0;
function publicData(a) {
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v.filter((x) => !x.draft)]));
}
// 與舊版共用本機資料庫，也可用舊版的 JSON 備份還原。
const openStore = new Promise((resolve, reject) => {
  let r = indexedDB.open("minjia-portfolio-v1", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("site");
  r.onerror = () => reject(r.error);
  r.onsuccess = () => {
    store = r.result;
    let a = store.transaction("site").objectStore("site").get("data");
    a.onsuccess = () => {
      if (a.result) {
        all = a.result;
        db = publicData(all);
      }
      resolve();
    };
    a.onerror = () => reject(a.error);
  };
}).catch(() => {
  store = null;
  toast("瀏覽器不允許儲存，請用一般模式開啟或匯出備份。");
});
async function commit(next, k, back = true, quiet = false) {
  if (writing) return;
  writing = true;
  await openStore;
  try {
    if (store)
      await new Promise((yes, no) => {
        const t = store.transaction("site", "readwrite");
        t.oncomplete = yes;
        t.onabort = () => no(t.error);
        t.objectStore("site").put(next, "data");
      });
    undo = back ? all : null;
    all = next;
    db = publicData(all);
    render();
    if (quiet) toast(store ? "已儲存風格" : "僅本次有效，請備份 JSON");
    else manage(k, store ? "已儲存在這個瀏覽器。" : "僅本次有效，請立即備份。");
  } catch (e) {
    alert("無法儲存。請檢查瀏覽器空間。" + e.message);
  } finally {
    writing = false;
  }
}
// 內容列表與編輯表單
function manage(k = keys[page], note = "") {
  kind = k;
  popup(
    "內容管理",
    `<div class="box"><div class="flex filter">${Object.entries(types)
      .map(([t, n]) => btn("", n, "manage('" + t + "')", k === t ? "primary" : ""))
      .join("")}</div>
 <div class="flex space"><b>${types[k]} · ${all[k].length}</b>${k === "profile" ? "" : btn("", "＋ 新增" + types[k], "openEditor('" + k + "')", "primary")}</div>
 ${all[k].map((x, i) => `<div class="flex item"><b>${E(x.title || x.name)}${x.draft ? " <small>草稿</small>" : ""}</b>${i ? btn("arrow-up", "上移", "move(" + i + ",-1)") : ""}${i < all[k].length - 1 ? btn("arrow-down", "下移", "move(" + i + ",1)") : ""}${btn("pencil", "編輯", "openEditor('" + k + "'," + i + ")")}${k === "profile" ? "" : btn("trash-2", "刪除", "removeItem(" + i + ")", "danger")}</div>`).join("") || '<p class="muted">新增第一筆內容後，就能在對應分頁查看。</p>'}
 <div class="info">${note || "資料只保存在這台裝置的瀏覽器。換機或清除瀏覽資料前請先備份。"}${undo ? btn("", "復原上一步", "commit(undo,kind,false)") : ""}</div><div class="flex filter">${btn("", "備份 JSON", "backup()", "outline")}${btn("", "還原備份", "$('#restore').click()", "outline")}<input id="restore" type="file" accept=".json" hidden onchange="restore(this.files[0])"></div>
 <b>更新 GitHub Pages</b>
 <p class="muted">匯出已公開的內容與圖片，不含草稿。確認可公開的聯絡資訊後，用下載的檔案更新網站中的 content.js。</p>
 <div class="flex filter">${btn("", "匯出 content.js", "exportContent()", "primary")}</div></div>`,
  );
}
function move(i, delta) {
  let next = { ...all, [kind]: [...all[kind]] },
    a = next[kind];
  a.splice(i + delta, 0, ...a.splice(i, 1));
  commit(next, kind);
}
function removeItem(i) {
  if (!confirm("確定刪除「" + all[kind][i].title + "」？")) return;
  let next = { ...all, [kind]: all[kind].filter((_, n) => i !== n) };
  commit(next, kind);
}
function openEditor(k, n = -1) {
  kind = k;
  draft = structuredClone(all[k][n] || { id: "p" + Date.now().toString(36) });
  const old = n >= 0;
  function field(f) {
    let t = names[f],
      v = E(draft[f]),
      req = ["title", "name", "alt"].includes(f),
      type = ["body", "summary", "bio"].includes(f);
    if (f === "image" || f === "photos")
      return `<label>${k === "profile" ? "個人照" : t}${k === "drawings" ? " *" : ""}<input type="file" accept="image/jpeg,image/webp,image/png" ${f === "photos" ? "multiple" : ""} onchange="photos(this,'${f}')"></label><div id="prev-${f}"></div>`;
    if (["draft", "featured"].includes(f))
      return `<label><input type="checkbox" name="${f}" ${draft[f] ? "checked" : ""}> ${t}</label>`;
    if (f === "url" && k === "printing") t = "模型下載網址";
    if (f === "title" && ["jobs", "edu"].includes(k)) t = k === "jobs" ? "職稱" : "科系與學位";
    if (f === "body" && ["jobs", "edu"].includes(k)) t = "說明（每行一項）";
    return `<label>${t}${req ? " *" : ""}${type ? '<textarea name="' + f + '" rows="' + (f === "body" ? 10 : 4) + '">' + v + "</textarea>" : '<input name="' + f + '" value="' + v + '" ' + (req ? "required" : "") + (f === "email" ? ' type="email"' : "") + ">"}${f === "body" && ["blog", "projects", "printing"].includes(k) ? "<small>以 ## 開始小標題，或以 &gt; 開始引言。換行即可分段。</small>" : ""}</label>`;
  }
  popup(
    (old ? "編輯" : "新增") + types[k],
    `<form onsubmit="saveItem(event,${n})"><div class="box">${(fields[k] + (k === "profile" ? "" : " draft")).split(" ").map(field).join("")}</div><div class="bottom flex space">${btn("", "取消", "manage(kind)")}<button class="primary" type="submit">儲存變更</button></div></form>`,
  );
  previewPhotos();
}
function previewPhotos() {
  for (let f of ["image", "photos"]) {
    let box = $("#prev-" + f);
    if (!box) continue;
    box.innerHTML = (f === "image" ? [draft.image] : draft.photos || [])
      .filter(img)
      .map(
        (p, i) =>
          '<div class="flex"><img style="width:80px" src="' +
          p +
          '">' +
          btn(
            "",
            "移除",
            f === "image"
              ? "draft.image='';previewPhotos()"
              : "draft.photos.splice(" + i + ",1);previewPhotos()",
          ) +
          "</div>",
      )
      .join("");
  }
}
async function photos(input, f) {
  let item = draft;
  pending++;
  try {
    for (let file of input.files) {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw Error();
      let im = await createImageBitmap(file),
        scale = Math.min(1, 1800 / Math.max(im.width, im.height)),
        c = document.createElement("canvas");
      c.width = Math.max(1, im.width * scale);
      c.height = Math.max(1, im.height * scale);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      im.close();
      let src = c.toDataURL("image/webp", 0.9);
      if (f === "image") item.image = src;
      else (item.photos ??= []).push(src);
    }
    previewPhotos();
  } catch {
    alert("請選擇有效的 JPG、PNG 或 WebP 圖片。");
  } finally {
    input.value = "";
    pending--;
  }
}
function saveItem(e, n) {
  e.preventDefault();
  if (pending) return alert("圖片處理中，請稍候。");
  let x = { ...draft };
  for (let a of e.target.elements)
    if (a.name) x[a.name] = a.type === "checkbox" ? a.checked : a.value.trim();
  if (!(kind === "profile" ? x.name : x.title)) return alert("請填寫名稱。");
  if (kind === "drawings" && (!img(x.image) || !x.alt)) return alert("請加入畫作與替代文字。");
  for (let u of [x.github, x.linkedin, x.url])
    if (u && !ok(u)) return alert("請輸入完整 https:// 網址或 #/ 站內路徑。");
  let a = [...all[kind]];
  if (n < 0) a.unshift(x);
  else a[n] = x;
  commit({ ...all, [kind]: a }, kind);
}
// 備份含草稿。匯出網站內容時只使用公開資料。
function download(name, data, type) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function backup() {
  download("Minjia-backup.json", JSON.stringify(all), "application/json");
}
async function restore(f) {
  if (!f) return;
  try {
    let n = JSON.parse(await f.text());
    if (
      Object.keys(n).length !== Object.keys(types).length ||
      n.profile.length !== 1 ||
      !n.profile[0].name ||
      n.profile[0].draft
    )
      throw Error();
    for (let k of Object.keys(types)) {
      let seen = new Set();
      if (!Array.isArray(n[k])) throw Error();
      for (let x of n[k]) {
        if (
          typeof x.id !== "string" ||
          !/^[a-z0-9-]+$/.test(x.id) ||
          seen.has(x.id) ||
          (k !== "profile" && !x.title)
        )
          throw Error();
        seen.add(x.id);
        for (let [f, v] of Object.entries(x))
          if (
            f === "photos"
              ? !Array.isArray(v) || !v.every((z) => typeof z === "string" && img(z))
              : ["draft", "featured"].includes(f)
                ? typeof v !== "boolean"
                : typeof v !== "string"
          )
            throw Error();
      }
    }
    if (confirm("用此備份取代目前所有資料？")) commit(n, kind);
  } catch {
    alert("無法讀取，請選擇此網站匯出的 JSON。");
  }
}

async function saveLook(k) {
  await openStore;
  if (writing) {
    navbar();
    return;
  }
  await commit({ ...all, profile: [{ ...all.profile[0], styleKey: k }] }, keys[page], true, true);
}
function exportContent() {
  const content =
    "// 公開網站內容。請勿放入草稿或私人資料。\nwindow.MINJIA_CONTENT = " +
    JSON.stringify(publicData(all), null, 2) +
    ";\n";
  download("content.js", content, "text/javascript;charset=utf-8");
}

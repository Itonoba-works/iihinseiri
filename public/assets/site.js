/* ============================================================
   public/assets/site.js  —  依存なしのバニラJS。全ページで読み込む。
     1) 最終確認日の自動更新
     2) スマホドロワー開閉
     3) ヘッダー圧縮 / 追従CTAの出し入れ
     4) スクロールリビール（1回だけ）
     5) data-aff → アフィリリンク解決 + rel/target 自動付与 + GA4計測
     6) ページ上部へ戻るボタン
============================================================ */
(function () {
  "use strict";
  var d = document;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 0) 3社カードを全幅に出す ----------
     .article-layout の中（本文カラム）にあるとサイドバー幅ぶん狭くなるため、
     グリッドの外へ移してページ幅いっぱいで表示する。
     本文での並び（導入文 → 3社カード → 内部リンク）を保つため、
     直前の導入文と直後の .article-cta も一緒に運ぶ。
     JSが動かない場合は本文内にその並びのまま残る。 */
  function liftPickCards() {
    var layout = d.querySelector(".article-layout");
    if (!layout) return;
    var picks = layout.querySelectorAll(".pick-recommend-wrap");
    if (!picks.length) return;
    var band = d.createElement("div");
    band.className = "pick-band";
    for (var i = 0; i < picks.length; i++) {
      var sec = picks[i];
      var lead = sec.previousElementSibling;
      var cta = sec.nextElementSibling;
      if (lead && lead.tagName === "P") sec.insertBefore(lead, sec.firstChild);
      /* 3社カード直前の見出し（h2）も一緒に運ぶ。残すと本文に中身のない見出しだけが残る */
      var head = sec.previousElementSibling;
      if (head && head.tagName === "H2") sec.insertBefore(head, sec.firstChild);
      if (cta && cta.classList && cta.classList.contains("article-cta")) sec.appendChild(cta);
      band.appendChild(sec);
    }
    layout.parentNode.insertBefore(band, layout.nextSibling);
  }

  /* ---------- 1) 最終確認日 ---------- */
  function stampDate() {
    var n = new Date();
    n.setDate(n.getDate() - 7);
    var jp = n.getFullYear() + "年" + (n.getMonth() + 1) + "月" + n.getDate() + "日";
    var iso = n.toISOString().slice(0, 10);
    Array.prototype.forEach.call(d.querySelectorAll("[data-today]"), function (el) {
      var p = el.getAttribute("data-today");        // "" | "prefix:最終確認："
      el.textContent = (p ? p : "") + jp;
      if (el.tagName === "TIME") el.setAttribute("datetime", iso);
    });
  }

  /* ---------- 2) ドロワー / ナビの記事ツリー ---------- */
  function drawer() {
    var btn = d.querySelector(".nav-toggle");
    var dr = d.querySelector(".nav-drawer");

    function set(open) {
      if (!dr) return;
      dr.classList.toggle("is-open", open);
      d.body.classList.toggle("drawer-open", open);
      if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (btn && dr) {
      btn.addEventListener("click", function () {
        set(!dr.classList.contains("is-open"));
      });
      dr.addEventListener("click", function (e) {
        if (e.target === dr || e.target.closest(".nav-drawer-close") || e.target.closest("a")) set(false);
      });
      d.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
    }

    /* ドロワー内の「記事一覧」アコーディオン */
    Array.prototype.forEach.call(d.querySelectorAll(".nav-drawer .d-toggle"), function (t) {
      t.addEventListener("click", function () {
        var g = t.closest(".d-group");
        if (!g) return;
        var open = g.classList.toggle("is-open");
        t.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });

    /* PCナビのドロップダウン。hover と click の両方で開く（タッチ・キーボード対応） */
    Array.prototype.forEach.call(d.querySelectorAll(".site-nav .has-sub"), function (item) {
      var link = item.querySelector("a[aria-haspopup]");
      function open(v) {
        item.classList.toggle("is-open", v);
        if (link) link.setAttribute("aria-expanded", v ? "true" : "false");
      }
      item.addEventListener("mouseenter", function () { open(true); });
      item.addEventListener("mouseleave", function () { open(false); });
      item.addEventListener("focusin", function () { open(true); });
      item.addEventListener("focusout", function (e) {
        if (!item.contains(e.relatedTarget)) open(false);
      });
      if (link) {
        link.addEventListener("click", function (e) {
          /* 閉じているときの1クリック目は「開く」だけに使う。2クリック目で記事一覧へ */
          if (!item.classList.contains("is-open")) { e.preventDefault(); open(true); }
        });
      }
    });
  }

  /* ---------- 3) ヘッダー圧縮 / 追従CTA ---------- */
  function onScroll() {
    var header = d.querySelector(".site-header");
    var cta = d.querySelector(".sticky-cta");
    var last = -1;
    function tick() {
      var y = window.pageYOffset;
      if (y === last) return;
      last = y;
      if (header) header.classList.toggle("is-scrolled", y > 80);
      if (cta) {
        var nearBottom = y + window.innerHeight > d.body.scrollHeight - 240;
        cta.classList.toggle("is-visible", y > 400 && !nearBottom);
      }
    }
    tick();
    window.addEventListener("scroll", function () { window.requestAnimationFrame(tick); }, { passive: true });
  }

  /* ---------- 4) スクロールリビール ----------
     画面の下端から5%入ったところで動き始める（12%では空白が目立ち、0%では早すぎたため） */
  function reveal() {
    /* 2026-11 セクションごとの動き：主な要素に data-reveal を自動で付ける
       （HTMLを書き換えずに全ページへ効かせる）。並んだカードは順番に少し遅らせて出す */
    var AUTO = [
      ".article-body h2", ".article-body h3:not(.pick-body h3):not(.company-block h3)", ".article-body .table-wrap", ".article-body .table-scroll",
      ".article-body .column-box", ".article-body > .chat-bubble", ".article-body .data-highlight",
      ".article-body .toc", ".article-body .qa-item", ".article-body .info-box",
      ".company-block", ".pick-card", ".wp-sec > .wp-h2", ".wp-cat", ".wp-bnr", ".wp-card", ".wp-widget",
      ".tp-sec"
    ].join(",");
    Array.prototype.forEach.call(d.querySelectorAll(AUTO), function (el) {
      if (el.hasAttribute("data-reveal")) return;
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      var grid = el.matches(".pick-card, .wp-cat, .wp-card");
      el.setAttribute("data-reveal", grid ? String(sib % 6) : "0");
    });
    var targets = d.querySelectorAll("[data-reveal]");
    if (!targets.length) return;
    if (reduce || !("IntersectionObserver" in window)) return;   // JS/OS設定次第で即表示
    d.documentElement.classList.add("js-reveal");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var i = Number(el.getAttribute("data-reveal")) || 0;
        el.style.transitionDelay = Math.min(i, 6) * (el.matches(".pick-card") ? 200 : 80) + "ms";
        el.classList.add("is-in");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -5% 0px", threshold: 0 });
    Array.prototype.forEach.call(targets, function (el) { io.observe(el); });
  }

  /* ---------- 5) アフィリエイトリンクのクリック計測 ----------
     href / rel / target はビルド時に確定済み（src/data/companies.json）。
     ここではGA4への送信だけを行う */
  function affiliates() {
    Array.prototype.forEach.call(d.querySelectorAll("a[data-aff]"), function (a, idx) {
      a.addEventListener("click", function () {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: "affiliate_click",
          company_id: a.getAttribute("data-aff"),
          company_name: (a.textContent || "").trim(),
          has_link: a.hasAttribute("data-aff-external"),
          page_path: location.pathname,
          position: a.getAttribute("data-aff-pos") || "body-" + idx
        });
      });
    });
    Array.prototype.forEach.call(d.querySelectorAll("[data-estimate]"), function (a) {
      a.addEventListener("click", function () {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: "estimate_click", page_path: location.pathname, position: a.getAttribute("data-aff-pos") || "header" });
      });
    });
  }

  /* ---------- 読み込みプログレスバー ---------- */
  function progress() {
    if (reduce) return;
    var bar = d.createElement("div");
    bar.className = "page-progress";
    d.body.appendChild(bar);
    requestAnimationFrame(function () { bar.style.width = "70%"; });
    window.addEventListener("load", function () {
      bar.style.width = "100%";
      setTimeout(function () { bar.style.opacity = "0"; }, 200);
    });
  }

  /* ---------- 表の横スクロール枠を自動付与 ---------- */
  function wrapTables() {
    Array.prototype.forEach.call(d.querySelectorAll("table"), function (t) {
      if (t.closest(".table-wrap, .table-scroll")) return;
      var w = d.createElement("div");
      w.className = "table-scroll";
      t.parentNode.insertBefore(w, t);
      w.appendChild(t);
    });
  }

  /* ---------- 画面を横に押し広げている要素を検出（開発用） ---------- */
  function overflowCheck() {
    if (!/[?&]debug/.test(location.search)) return;
    var w = d.documentElement.clientWidth;
    Array.prototype.forEach.call(d.querySelectorAll("*"), function (el) {
      var r = el.getBoundingClientRect();
      if (r.right > w + 1 || r.left < -1) {
        console.warn("[overflow]", Math.round(r.left) + "→" + Math.round(r.right), el);
      }
    });
  }


  /* ---------- ページ上部へ戻るボタン ----------
     600px 以上スクロールしたら右下に表示。押すとページの一番上へ */
  function toTop() {
    var btn = d.createElement("button");
    btn.type = "button";
    btn.className = "to-top";
    btn.setAttribute("aria-label", "ページの上部へ戻る");
    btn.textContent = "TOP";
    d.body.appendChild(btn);
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    function tick() { btn.classList.toggle("is-visible", window.pageYOffset > 600); }
    tick();
    window.addEventListener("scroll", function () { window.requestAnimationFrame(tick); }, { passive: true });
  }

  /* ---------- 「〇年〇月」を、見ている時点の年月に合わせる ----------
     対象は次の2つだけ。
       ・【〇年〇月最新】/【〇年最新】 → 【今月最新】
       ・フッターの「〇年〇月時点」   → 今月時点
     本文の「〇年〇月時点」の注記、事例の受付年月、法令の年月には触れない。 */
  function stampMonths() {
    var n = new Date();
    var ym = n.getFullYear() + "年" + (n.getMonth() + 1) + "月";
    /* 月あり【2026年10月最新】と月なし【2026年最新】の両方を、今月入りに揃える */
    var newest = function (s) { return s.replace(/【\d{4}年(?:\d{1,2}月)?最新】/g, "【" + ym + "最新】"); };

    /* 【〇年〇月最新】＝ページ見出し・本文・タブのタイトル */
    var w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT, null, false);
    var node, list = [];
    while ((node = w.nextNode())) {
      var pn = node.parentNode;
      if (pn && /^(SCRIPT|STYLE|NOSCRIPT)$/.test(pn.nodeName)) continue;
      if (node.nodeValue && node.nodeValue.indexOf("年") !== -1) list.push(node);
    }
    for (var i = 0; i < list.length; i++) {
      var v = list[i].nodeValue, nv = newest(v);
      if (nv !== v) list[i].nodeValue = nv;
    }
    if (d.title) d.title = newest(d.title);

    /* フッターの出典注記「〇年〇月時点」 */
    Array.prototype.forEach.call(d.querySelectorAll(".footer-bottom"), function (el) {
      var w2 = d.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), t2;
      while ((t2 = w2.nextNode())) {
        var b = t2.nodeValue, a = b.replace(/(\d{4})年(\d{1,2})月(?=\s*時点)/g, ym);
        if (a !== b) t2.nodeValue = a;
      }
    });
  }

  function init() { liftPickCards(); stampDate(); stampMonths(); drawer(); onScroll(); wrapTables(); reveal(); affiliates(); progress(); toTop(); overflowCheck(); }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", init); else init();
})();

/* FAQ 開閉 */
(function () {
  document.querySelectorAll('.qa-item').forEach(function (item) {
    var q = item.querySelector('.qa-q');
    if (!q) return;
    q.setAttribute('role', 'button');
    q.setAttribute('tabindex', '0');
    q.setAttribute('aria-expanded', 'false');
    function toggle() {
      var open = item.classList.toggle('is-open');
      q.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    q.addEventListener('click', toggle);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
})();

/* New ラベル：data-published（YYYY-MM-DD）から30日以内なら表示。開いた日で判定するので、期限を過ぎると自動で消える */
(function () {
  function run() {
  var DAYS = 30, now = Date.now();
  document.querySelectorAll('[data-published]').forEach(function (el) {
    var d = Date.parse(el.getAttribute('data-published') + 'T00:00:00+09:00');
    if (!isNaN(d) && now - d >= 0 && now - d < DAYS * 864e5) {
      var b = el.querySelector('.new-badge'); if (b) b.hidden = false;
    }
  });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

"use strict";

/* ===================== Data ===================== */
const PRODUCTS = [
  { id: "yirg", name: "Yirgacheffe", origin: "Gedeo, Ethiopia", roast: "light", price: 14.5, rating: 4.9, notes: ["blueberry", "jasmine", "lemon"], c1: "#6b7fd7", c2: "#c4b5fd", tag: "Bestseller", featured: 1 },
  { id: "huila", name: "Huila Pink", origin: "Huila, Colombia", roast: "medium", price: 13, rating: 4.8, notes: ["caramel", "red apple", "cocoa"], c1: "#e06c75", c2: "#fbcfe8", featured: 2 },
  { id: "nyeri", name: "Nyeri AA", origin: "Nyeri, Kenya", roast: "light", price: 16, rating: 4.8, notes: ["blackcurrant", "grapefruit", "tomato"], c1: "#9b4dca", c2: "#f0abfc", tag: "Micro-lot", featured: 3 },
  { id: "ember", name: "Ember Espresso", origin: "Brazil & Guatemala", roast: "dark", price: 12, rating: 4.9, notes: ["dark chocolate", "hazelnut", "smoke"], c1: "#5b3a29", c2: "#d6a77a", tag: "House blend", featured: 4 },
  { id: "antigua", name: "Antigua", origin: "Antigua, Guatemala", roast: "medium", price: 13.5, rating: 4.7, notes: ["brown sugar", "almond", "orange"], c1: "#d98e04", c2: "#fde68a", featured: 5 },
  { id: "cerrado", name: "Cerrado Night", origin: "Cerrado, Brazil", roast: "dark", price: 11, rating: 4.6, notes: ["cocoa", "peanut", "molasses"], c1: "#2f3e46", c2: "#84a98c", featured: 6 },
  { id: "kivu", name: "Lake Kivu", origin: "Western, Rwanda", roast: "light", price: 15, rating: 4.7, notes: ["raspberry", "black tea", "honey"], c1: "#2a9d8f", c2: "#a7f3d0", featured: 7 },
  { id: "cajamarca", name: "Cajamarca", origin: "Cajamarca, Peru", roast: "medium", price: 12.5, rating: 4.6, notes: ["milk chocolate", "caramel", "plum"], c1: "#bc6c25", c2: "#fcd5ce", featured: 8 },
];
const ROAST_LEVEL = { light: 1, medium: 2, dark: 3 };
const FREE_SHIPPING = 35;
const CART_KEY = "ember-cart";
const THEME_KEY = "ember-theme-v2";

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const euro = (n) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(n);
const byId = (id) => PRODUCTS.find((p) => p.id === id);

/* ===================== Toast ===================== */
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}

/* ===================== Theme ===================== */
function initTheme() {
  const saved = store.get(THEME_KEY);
  setTheme(saved || "dark");
  $("#theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
    store.set(THEME_KEY, next);
  });
}
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("#theme-toggle").setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}

/* ===================== Nav ===================== */
function initNav() {
  const header = $(".site-header");
  const menuBtn = $("#menu-toggle");
  const links = $("#nav-links");

  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  menuBtn.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  links.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      links.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    }
  });

  // Highlight the section in view
  const navAnchors = $$("a", links);
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          navAnchors.forEach((a) => a.classList.toggle("active", a.hash === "#" + en.target.id));
        }
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  navAnchors.forEach((a) => {
    const sec = document.querySelector(a.hash);
    if (sec) spy.observe(sec);
  });
}

/* ===================== Reveal + counters ===================== */
function initReveal() {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        $$("[data-count]", en.target).forEach(countUp);
        io.unobserve(en.target);
      });
    },
    { threshold: 0.15 }
  );
  $$(".reveal, #timeline").forEach((el) => io.observe(el));
}
function countUp(el) {
  const target = parseFloat(el.dataset.count);
  const decimals = parseInt(el.dataset.decimals || "0", 10);
  const fmt = (v) => (el.dataset.format === "k" ? (v / 1000).toFixed(1) + "k" : v.toFixed(decimals));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = fmt(target);
    return;
  }
  const dur = 1400;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(target * eased);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ===================== Shop ===================== */
const shopState = { filter: "all", query: "", sort: "featured" };

function visibleProducts() {
  const q = shopState.query.trim().toLowerCase();
  let list = PRODUCTS.filter((p) => {
    if (shopState.filter !== "all" && p.roast !== shopState.filter) return false;
    if (!q) return true;
    return [p.name, p.origin, ...p.notes].some((s) => s.toLowerCase().includes(q));
  });
  const sorters = {
    featured: (a, b) => a.featured - b.featured,
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
  };
  return list.sort(sorters[shopState.sort]);
}

function productCard(p, i) {
  const level = ROAST_LEVEL[p.roast];
  return `
  <li class="card" style="--c1:${p.c1};--c2:${p.c2};animation-delay:${i * 50}ms">
    <div class="card-art">
      ${p.tag ? `<span class="tag">${p.tag}</span>` : ""}
      <div class="bag" aria-hidden="true"><strong>${p.name}</strong><small>Ember</small><i></i></div>
    </div>
    <div class="card-body">
      <h3>${p.name}</h3>
      <p class="origin">${p.origin}</p>
      <div class="roast-meter" aria-label="${p.roast} roast">
        <b class="on"></b><b class="${level >= 2 ? "on" : ""}"></b><b class="${level >= 3 ? "on" : ""}"></b>
        <span>${p.roast} roast</span>
      </div>
      <div class="notes">${p.notes.map((n) => `<span>${n}</span>`).join("")}</div>
      <div class="card-foot">
        <div>
          <div class="price-tag">${euro(p.price)}</div>
          <div class="rating" aria-label="Rated ${p.rating} out of 5">★ ${p.rating} · 250 g</div>
        </div>
        <button class="btn btn-primary add-btn" data-add="${p.id}" aria-label="Add ${p.name} to cart">Add</button>
      </div>
    </div>
  </li>`;
}

function renderProducts() {
  const list = visibleProducts();
  $("#products").innerHTML = list.map(productCard).join("");
  $("#empty").hidden = list.length > 0;
  $("#result-count").textContent = `Showing ${list.length} of ${PRODUCTS.length} coffees`;
}

function initShop() {
  $$(".chip").forEach((chip) =>
    chip.addEventListener("click", () => {
      $$(".chip").forEach((c) => {
        c.classList.toggle("is-active", c === chip);
        c.setAttribute("aria-pressed", String(c === chip));
      });
      shopState.filter = chip.dataset.filter;
      renderProducts();
    })
  );
  let debounce;
  $("#search").addEventListener("input", (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      shopState.query = e.target.value;
      renderProducts();
    }, 150);
  });
  $("#sort").addEventListener("change", (e) => {
    shopState.sort = e.target.value;
    renderProducts();
  });
  $("#products").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add]");
    if (!btn) return;
    flyToCart(btn.closest(".card").querySelector(".bag"));
    addToCart(btn.dataset.add);
    btn.textContent = "Added ✓";
    btn.classList.add("added");
    setTimeout(() => {
      btn.textContent = "Add";
      btn.classList.remove("added");
    }, 1200);
  });
  renderProducts();
}

/* ===================== Cart ===================== */
let cart = loadCart();

function loadCart() {
  try {
    const raw = JSON.parse(store.get(CART_KEY)) || {};
    // Drop anything that no longer exists in the catalogue
    return Object.fromEntries(Object.entries(raw).filter(([id, q]) => byId(id) && q > 0));
  } catch {
    return {};
  }
}
function saveCart() {
  store.set(CART_KEY, JSON.stringify(cart));
}
function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  saveCart();
  renderCart(true);
  toast(`${byId(id).name} added to your cart`);
}
function setQty(id, qty) {
  if (qty <= 0) delete cart[id];
  else cart[id] = qty;
  saveCart();
  renderCart();
}

function renderCart(bump = false) {
  const entries = Object.entries(cart);
  const count = entries.reduce((n, [, q]) => n + q, 0);
  const subtotal = entries.reduce((s, [id, q]) => s + byId(id).price * q, 0);

  const badge = $("#cart-count");
  badge.textContent = count;
  $("#cart-open").setAttribute("aria-label", `Open cart, ${count} item${count === 1 ? "" : "s"}`);
  if (bump) {
    badge.classList.remove("bump");
    void badge.offsetWidth; // restart animation
    badge.classList.add("bump");
  }

  $("#cart-items").innerHTML = entries
    .map(([id, q]) => {
      const p = byId(id);
      return `
      <li class="cart-item">
        <div class="thumb" style="--c1:${p.c1}"></div>
        <div>
          <h4>${p.name}</h4>
          <div class="line-price">${euro(p.price)} × ${q} = ${euro(p.price * q)}</div>
          <div class="qty">
            <button data-dec="${id}" aria-label="Remove one ${p.name}">−</button>
            <span aria-live="polite">${q}</span>
            <button data-inc="${id}" aria-label="Add one ${p.name}">+</button>
          </div>
        </div>
        <button class="remove" data-remove="${id}">Remove</button>
      </li>`;
    })
    .join("");

  $("#cart-empty").hidden = count > 0;
  $("#subtotal").textContent = euro(subtotal);
  $("#checkout").disabled = count === 0;

  const left = FREE_SHIPPING - subtotal;
  $("#ship-text").innerHTML =
    left > 0 ? `You're <strong>${euro(left)}</strong> away from free shipping` : `🎉 You've unlocked <strong>free shipping</strong>`;
  $("#ship-bar").style.width = Math.min((subtotal / FREE_SHIPPING) * 100, 100) + "%";
}

function initCart() {
  const drawer = $("#cart");
  const overlay = $("#overlay");
  let lastFocus = null;

  const open = () => {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    $("#cart-close").focus();
  };
  const close = () => {
    overlay.hidden = true;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus();
  };

  $("#cart-open").addEventListener("click", open);
  $("#cart-close").addEventListener("click", close);
  overlay.addEventListener("click", close);

  document.addEventListener("keydown", (e) => {
    if (!drawer.classList.contains("open")) return;
    if (e.key === "Escape") close();
    // Keep keyboard focus inside the drawer
    if (e.key === "Tab") {
      const f = $$("button:not(:disabled)", drawer);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  $("#cart-items").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.inc) setQty(t.dataset.inc, cart[t.dataset.inc] + 1);
    if (t.dataset.dec) setQty(t.dataset.dec, cart[t.dataset.dec] - 1);
    if (t.dataset.remove) setQty(t.dataset.remove, 0);
  });

  $("#checkout").addEventListener("click", () => {
    cart = {};
    saveCart();
    renderCart();
    close();
    confetti();
    toast("Order placed! (This is a demo, nothing was charged.)");
  });

  renderCart();
}

/* ===================== Quiz ===================== */
function initQuiz() {
  const steps = $$(".quiz-step");
  const next = $("#quiz-next");
  const back = $("#quiz-back");
  const bar = $("#quiz-bar");
  const result = $("#quiz-result");
  let current = 0;

  const answered = (i) => !!$(`input:checked`, steps[i]);
  const update = () => {
    steps.forEach((s, i) => s.classList.toggle("is-active", i === current));
    back.disabled = current === 0;
    next.disabled = current < steps.length && !answered(current);
    next.textContent = current === steps.length - 1 ? "See my match" : "Next";
    bar.style.width = (current / steps.length) * 100 + "%";
  };

  $("#quiz-form").addEventListener("change", update);

  next.addEventListener("click", () => {
    if (current === steps.length) return restart();
    if (current < steps.length - 1) {
      current++;
      update();
      return;
    }
    current = steps.length;
    showResult();
  });
  back.addEventListener("click", () => {
    if (current === steps.length) result.hidden = true;
    current = Math.max(0, current - 1);
    update();
  });

  function showResult() {
    const data = Object.fromEntries(new FormData($("#quiz-form")));
    // Simple scoring: flavour picks the roast, brew + milk nudge it
    let score = { fruity: 1, sweet: 2, bold: 3 }[data.flavor];
    if (data.brew === "espresso") score += 0.5;
    if (data.milk === "milk") score += 0.5;
    if (data.brew === "filter") score -= 0.5;
    const roast = score <= 1.5 ? "light" : score <= 2.5 ? "medium" : "dark";
    const pick = PRODUCTS.filter((p) => p.roast === roast).sort((a, b) => b.rating - a.rating)[0];

    steps.forEach((s) => s.classList.remove("is-active"));
    bar.style.width = "100%";
    result.hidden = false;
    result.innerHTML = `
      <p class="eyebrow">Your match</p>
      <h3>${pick.name}</h3>
      <p class="muted">A ${roast} roast from ${pick.origin}, with notes of ${pick.notes.join(", ")}.</p>
      <button type="button" class="btn btn-primary" data-quiz-add="${pick.id}">Add to cart · ${euro(pick.price)}</button>`;
    $("[data-quiz-add]", result).addEventListener("click", () => addToCart(pick.id));
    next.textContent = "Start over";
    next.disabled = false;
    back.disabled = false;
  }

  function restart() {
    $("#quiz-form").reset();
    result.hidden = true;
    current = 0;
    update();
  }

  update();
}

/* ===================== Pricing ===================== */
function initPricing() {
  const sw = $("#billing-switch");
  sw.addEventListener("click", () => {
    const yearly = sw.getAttribute("aria-checked") !== "true";
    sw.setAttribute("aria-checked", String(yearly));
    $("#lbl-monthly").classList.toggle("is-on", !yearly);
    $("#lbl-yearly").classList.toggle("is-on", yearly);
    $$(".price span").forEach((el) => {
      el.classList.add("flip");
      setTimeout(() => {
        el.textContent = "€" + (yearly ? el.dataset.yearly : el.dataset.monthly);
        el.classList.remove("flip");
      }, 180);
    });
    $$("[data-per]").forEach((el) => (el.textContent = yearly ? "/ year" : "/ month"));
  });
  $$("[data-plan]").forEach((b) =>
    b.addEventListener("click", () => toast(`${b.dataset.plan} plan selected. Demo only, no payment taken.`))
  );
}

/* ===================== Carousel ===================== */
function initCarousel() {
  const slides = $$(".slide");
  const dots = $("#dots");
  let i = 0;
  let timer;

  slides.forEach((_, n) => {
    const d = document.createElement("button");
    d.setAttribute("role", "tab");
    d.setAttribute("aria-label", `Review ${n + 1}`);
    d.addEventListener("click", () => { go(n); restartTimer(); });
    dots.appendChild(d);
  });

  function go(n) {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("is-active", k === i));
    $$("button", dots).forEach((d, k) => d.setAttribute("aria-selected", String(k === i)));
  }
  function restartTimer() {
    clearInterval(timer);
    timer = setInterval(() => go(i + 1), 5000);
  }
  const carousel = $("#carousel");
  carousel.addEventListener("mouseenter", () => clearInterval(timer));
  carousel.addEventListener("mouseleave", restartTimer);
  carousel.addEventListener("focusin", () => clearInterval(timer));

  go(0);
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) restartTimer();
}

/* ===================== Newsletter ===================== */
function initNewsletter() {
  const form = $("#news-form");
  const input = $("#email");
  const msg = $("#email-msg");
  const valid = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  input.addEventListener("input", () => {
    input.classList.remove("invalid");
    input.removeAttribute("aria-invalid");
    msg.textContent = "";
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!valid(v)) {
      input.classList.remove("invalid");
      void input.offsetWidth;
      input.classList.add("invalid");
      input.setAttribute("aria-invalid", "true");
      msg.textContent = "Please enter a valid email address.";
      input.focus();
      return;
    }
    msg.textContent = "You're in! Your code is EMBER10.";
    form.reset();
  });
}

/* ===================== Motion ===================== */
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

// Split the headline into words (keeps <em> styling) so each word can rise in
function splitHeadline() {
  const h = $(".split");
  let i = 0;
  const wrap = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(" ");
          const w = document.createElement("span");
          w.className = "w";
          w.innerHTML = `<span style="--i:${i++}"></span>`;
          w.firstChild.textContent = part;
          frag.append(w);
        });
        child.replaceWith(frag);
      } else {
        wrap(child);
      }
    });
  };
  wrap(h);
}

function initIntro() {
  const intro = $("#intro");
  const reveal = () => {
    $(".split").classList.add("in");
    initReveal();
  };
  const finish = () => {
    intro.classList.add("done");
    setTimeout(reveal, 350);
    setTimeout(() => intro.remove(), 1000);
  };
  if (reduced) {
    intro.remove();
    return reveal();
  }
  // Wait for fonts (max ~1s) so the headline animates in its real typeface
  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 1000))])
    .then(() => setTimeout(finish, 450));
}

function initScrollProgress() {
  const bar = $("#scroll-progress");
  let ticking = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", max > 0 ? scrollY / max : 0);
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

function initSpotlight() {
  if (reduced || !finePointer) return;
  const el = $("#spotlight");
  addEventListener("pointermove", (e) => {
    el.style.setProperty("--mx", e.clientX + "px");
    el.style.setProperty("--my", e.clientY + "px");
    el.classList.add("on");
  }, { passive: true });
  document.addEventListener("pointerleave", () => el.classList.remove("on"));
}

function initParallax() {
  if (reduced || !finePointer) return;
  const art = $("#hero-art");
  const hero = $(".hero");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    art.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    art.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
  hero.addEventListener("pointerleave", () => {
    art.style.setProperty("--px", 0);
    art.style.setProperty("--py", 0);
  });
}

function initTilt() {
  if (reduced || !finePointer) return;
  const grid = $("#products");
  grid.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.classList.add("tilting");
    card.style.setProperty("--ry", ((x - 0.5) * 10).toFixed(2) + "deg");
    card.style.setProperty("--rx", ((0.5 - y) * 10).toFixed(2) + "deg");
    card.style.setProperty("--gx", x * 100 + "%");
    card.style.setProperty("--gy", y * 100 + "%");
  });
  grid.addEventListener("pointerout", (e) => {
    const card = e.target.closest(".card");
    if (!card || card.contains(e.relatedTarget)) return;
    card.classList.remove("tilting");
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

function initMagnetic() {
  if (reduced || !finePointer) return;
  $$(".magnetic").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * 0.25}px, ${dy * 0.35}px)`;
    });
    el.addEventListener("pointerleave", () => (el.style.transform = ""));
  });
}

// A copy of the coffee bag arcs into the cart icon
function flyToCart(bag) {
  const target = $("#cart-open");
  const land = () => {
    target.classList.remove("land");
    void target.offsetWidth;
    target.classList.add("land");
  };
  if (reduced || !bag || !bag.animate) return land();
  const from = bag.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const clone = bag.cloneNode(true);
  clone.classList.add("fly");
  Object.assign(clone.style, { left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px", margin: 0 });
  document.body.appendChild(clone);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const anim = clone.animate(
    [
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 120}px) scale(0.6) rotate(-20deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.08) rotate(-40deg)`, opacity: 0.6 },
    ],
    { duration: 800, easing: "cubic-bezier(.5,0,.5,1)" }
  );
  anim.onfinish = () => { clone.remove(); land(); };
}

function confetti() {
  if (reduced) return;
  const canvas = $("#confetti");
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ["#c2541b", "#f2b36b", "#4a2c1d", "#e86f4a", "#fff3e8", "#2a9d8f"];
  const parts = Array.from({ length: 160 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.55,
    vx: (Math.random() - 0.5) * 16,
    vy: -Math.random() * 16 - 6,
    s: Math.random() * 7 + 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    c: colors[(Math.random() * colors.length) | 0],
  }));
  const start = performance.now();
  const frame = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts.forEach((p) => {
      p.vy += 0.38;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - t / 2600);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    });
    if (t < 2600) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(frame);
}

/* ===================== Boot ===================== */
document.addEventListener("DOMContentLoaded", () => {
  $("#year").textContent = new Date().getFullYear();
  splitHeadline();
  initTheme();
  initIntro();
  initScrollProgress();
  initParallax();
  initSpotlight();
  initTilt();
  initMagnetic();
  initNav();
  initShop();
  initCart();
  initQuiz();
  initPricing();
  initCarousel();
  initNewsletter();
});

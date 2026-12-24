const STORAGE_KEY = "psd_market_token";
let token = localStorage.getItem(STORAGE_KEY) || "";
let currentUser = null;
let cachedListings = [];

const STAFF_ROLES = new Set(["mm", "mod", "admin"]);

const $ = (sel) => document.querySelector(sel);

function headers(auth = false) {
  const h = { "Content-Type": "application/json" };
  if (auth && token) h["Authorization"] = `Bearer ${token}`;
  return h;
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isStaff() {
  return Boolean(currentUser && STAFF_ROLES.has(currentUser.role));
}

function setTab(name) {
  if (name === "admin" && !isStaff()) name = "listings";
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${name}`));
  if (name === "orders") loadOrders();
  if (name === "admin" && isStaff()) loadAdmin();
}

function renderAuthUI() {
  const authBtn = $("#openAuthBtn");
  const logoutBtn = $("#logoutBtn");
  const adminTab = $("#adminTabBtn");
  const bar = $("#userBar");

  if (currentUser) {
    if (authBtn) authBtn.textContent = `@${currentUser.username}`;
    if (logoutBtn) logoutBtn.classList.remove("hidden");
    if (adminTab) adminTab.classList.toggle("hidden", !isStaff());
    if (bar) {
      bar.innerHTML = `<strong>${escapeHtml(currentUser.username)}</strong> (${escapeHtml(currentUser.role)}) · Tier ${currentUser.tier_level} · Tope $${currentUser.max_listing_usd} · Plan ${escapeHtml(currentUser.membership_plan)} · Trades ${currentUser.completed_trades}`;
    }
  } else {
    if (authBtn) authBtn.textContent = "Cuenta / Login";
    if (logoutBtn) logoutBtn.classList.add("hidden");
    if (adminTab) adminTab.classList.add("hidden");
    if (bar) {
      bar.textContent = "Sin sesión iniciada. Inicia sesión o regístrate para publicar y solicitar Middleman.";
    }
  }
}

async function fetchMe() {
  if (!token) {
    currentUser = null;
    renderAuthUI();
    return;
  }
  try {
    const res = await fetch("/market/me", { headers: headers(true) });
    if (!res.ok) {
      token = "";
      localStorage.removeItem(STORAGE_KEY);
      currentUser = null;
      renderAuthUI();
      return;
    }
    currentUser = await res.json();
  } catch {
    currentUser = null;
  }
  renderAuthUI();
}

function renderListings() {
  const grid = $("#listingsGrid");
  if (!grid) return;

  const q = ($("#searchInput")?.value || "").trim().toLowerCase();
  const items = cachedListings.filter((item) => {
    if (!q) return true;
    return `${item.title} ${item.platform} ${item.category} ${item.seller_username || ""}`.toLowerCase().includes(q);
  });

  if (!items.length) {
    grid.innerHTML = `<div class="card muted">No hay publicaciones que coincidan.</div>`;
    return;
  }

  grid.innerHTML = items.map((item) => {
    const imgs = item.image_urls || [];
    const thumb = imgs.length
      ? `<img class="listing-thumb" src="${escapeHtml(imgs[0])}" alt="${escapeHtml(item.title)}" loading="lazy" />`
      : `<div class="listing-thumb">${escapeHtml(item.platform || "P2P")} · ${escapeHtml(item.category || "")}</div>`;

    return `
      <article class="listing-card">
        ${thumb}
        <div class="listing-body">
          <div class="listing-meta">${escapeHtml(item.platform)} · ${escapeHtml(item.category)} · Tier ${item.tier_level || item.seller_tier || 1}</div>
          <h3 class="listing-title" data-open-id="${item.id}">${escapeHtml(item.title)}</h3>
          <p class="listing-desc">${escapeHtml(item.description)}</p>
          <div class="listing-price">${item.price_usdt} USDT · Vendedor: ${escapeHtml(item.seller_username || item.seller_id)}</div>
          <div class="row">
            <button class="btn btn-sm btn-ghost" data-open-id="${item.id}" type="button">Ver detalle</button>
            <button class="btn btn-sm" data-order-id="${item.id}" data-method="USDT" type="button">Pedir MM (USDT)</button>
            <button class="btn btn-sm btn-ghost" data-order-id="${item.id}" data-method="BS" type="button">Pedir MM (Bs.)</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

async function loadListings() {
  const cat = $("#categoryFilter")?.value || "";
  const url = cat ? `/market/listings?category=${encodeURIComponent(cat)}` : "/market/listings";
  try {
    const res = await fetch(url);
    if (!res.ok) {
      cachedListings = [];
      renderListings();
      return;
    }
    const data = await res.json();
    cachedListings = data.items || [];
  } catch {
    cachedListings = [];
  }
  renderListings();
}

async function openListingModal(id) {
  const res = await fetch(`/market/listings/${id}`);
  if (!res.ok) return alert("No se pudo abrir la publicación");
  const item = await res.json();
  const imgs = item.image_urls || [];
  const gallery = imgs.length
    ? `<div class="detail-gallery">${imgs.map((u) => `<img src="${escapeHtml(u)}" alt="${escapeHtml(item.title)}" />`).join("")}</div>`
    : `<p class="muted">Sin fotos adjuntas.</p>`;

  const body = $("#listingDetailBody");
  if (body) {
    body.innerHTML = `
      <div class="listing-meta">${escapeHtml(item.platform)} · ${escapeHtml(item.category)} · Tier ${item.tier_level || item.seller_tier || 1}</div>
      <h2>${escapeHtml(item.title)}</h2>
      <p class="muted">Vendedor: <strong>${escapeHtml(item.seller_username || item.seller_id)}</strong> · Precio: <strong>${item.price_usdt} USDT</strong></p>
      ${gallery}
      <p>${escapeHtml(item.description)}</p>
      <div class="row">
        <button class="btn" data-order-id="${item.id}" data-method="USDT" type="button">Solicitar MM (USDT)</button>
        <button class="btn btn-ghost" data-order-id="${item.id}" data-method="BS" type="button">Solicitar MM (Bs.)</button>
        <button id="closeDetailBtn" class="btn btn-sm btn-ghost" type="button">Cerrar</button>
      </div>
    `;
  }
  const dlg = $("#listingDialog");
  if (dlg && typeof dlg.showModal === "function") {
    dlg.showModal();
    $("#closeDetailBtn")?.addEventListener("click", () => dlg.close());
  }
}

async function createOrder(listingId, method) {
  if (!token) {
    const dlg = $("#authDialog");
    if (dlg && typeof dlg.showModal === "function") dlg.showModal();
    return;
  }
  const proof = prompt("Referencia o nota inicial para el Middleman (opcional):", "") || null;
  const res = await fetch("/market/escrow/orders", {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify({ listing_id: Number(listingId), payment_method: method, proof_reference: proof }),
  });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "No se pudo crear la orden");
  alert(`Orden #${data.id} creada en estado ${data.status}`);
  setTab("orders");
}

async function loadOrders() {
  const box = $("#ordersList");
  if (!box) return;
  if (!token) {
    box.innerHTML = `<div class="card muted">Inicia sesión para ver tus órdenes.</div>`;
    return;
  }
  const res = await fetch("/market/escrow/orders", { headers: headers(true) });
  if (!res.ok) {
    box.innerHTML = `<div class="card muted">No se pudieron cargar las órdenes.</div>`;
    return;
  }
  const data = await res.json();
  const orders = data.items || [];
  if (!orders.length) {
    box.innerHTML = `<div class="card muted">No tienes órdenes todavía.</div>`;
    return;
  }
  const staff = isStaff();
  box.innerHTML = orders.map((o) => {
    const canClaim = staff && o.status === "pending_mm" && currentUser?.id !== o.buyer_id && currentUser?.id !== o.seller_id;
    const canResolve = staff && ["holding", "mm_assigned", "disputed", "pending_mm"].includes(o.status) && currentUser?.id !== o.buyer_id && currentUser?.id !== o.seller_id;
    return `
      <div class="order-card">
        <div><strong>Orden #${o.id}</strong> — ${escapeHtml(o.listing_title || "")} (${o.amount_usdt} USDT, fee ${o.fee_amount} en ${escapeHtml(o.payment_method)}) · <em>${escapeHtml(o.status)}</em></div>
        <div class="row">
          ${canClaim ? `<button class="btn btn-sm" data-claim="${o.id}" type="button">Tomar MM</button>` : ""}
          <button class="btn btn-sm btn-ghost" data-dispute="${o.id}" type="button">Disputa</button>
          ${canResolve ? `<button class="btn btn-sm" data-resolve="${o.id}" data-decision="released" type="button">Liberar</button>` : ""}
          ${canResolve ? `<button class="btn btn-sm btn-danger" data-resolve="${o.id}" data-decision="refunded" type="button">Reembolsar</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

async function loadAdmin() {
  if (!isStaff()) return;
  const res = await fetch("/market/admin/overview", { headers: headers(true) });
  const data = await res.json();
  const dump = $("#adminDump");
  if (dump) dump.textContent = JSON.stringify(data, null, 2);
}

// Eventos
document.querySelectorAll(".tab").forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.tab)));
$("#heroPublishBtn")?.addEventListener("click", () => setTab("publish"));
$("#heroOrdersBtn")?.addEventListener("click", () => setTab("orders"));
$("#categoryFilter")?.addEventListener("change", loadListings);
$("#searchInput")?.addEventListener("input", renderListings);

$("#openAuthBtn")?.addEventListener("click", () => $("#authDialog")?.showModal?.());
$("#closeAuthBtn")?.addEventListener("click", () => $("#authDialog")?.close?.());
$("#logoutBtn")?.addEventListener("click", () => {
  token = "";
  currentUser = null;
  localStorage.removeItem(STORAGE_KEY);
  renderAuthUI();
  setTab("listings");
});

$("#authMode")?.addEventListener("change", (e) => {
  $("#authUsername")?.classList.toggle("hidden", e.target.value !== "register");
});

$("#authForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const mode = $("#authMode")?.value || "login";
  const email = ($("#authEmail")?.value || "").trim();
  const password = $("#authPassword")?.value || "";
  const url = mode === "register" ? "/market/auth/register" : "/market/auth/login";
  const body = mode === "register"
    ? { username: ($("#authUsername")?.value || "").trim(), email, password }
    : { email, password };

  const res = await fetch(url, { method: "POST", headers: headers(false), body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "Error de autenticación");
  token = data.token || data.access_token || "";
  localStorage.setItem(STORAGE_KEY, token);
  $("#authDialog")?.close?.();
  await fetchMe();
  await loadListings();
});

$("#publishForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!token) return $("#authDialog")?.showModal?.();
  const fd = new FormData(e.target);
  const rawImgs = String(fd.get("image_urls") || "");
  const uploaderUrls = window.psdUploader ? window.psdUploader.getImageUrls() : [];
  const manualUrls = rawImgs.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  const image_urls = Array.from(new Set([...uploaderUrls, ...manualUrls])).slice(0, 6);

  const payload = {
    title: String(fd.get("title") || "").trim(),
    category: String(fd.get("category") || "account"),
    platform: String(fd.get("platform") || "PSN").trim(),
    price_usdt: Number(fd.get("price_usdt")),
    description: String(fd.get("description") || "").trim(),
    image_urls,
    risk_acknowledged: Boolean(fd.get("risk_acknowledged")),
  };
  const res = await fetch("/market/listings", { method: "POST", headers: headers(true), body: JSON.stringify(payload) });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "No se pudo publicar");
  e.target.reset();
  if (window.psdUploader) window.psdUploader.reset();
  await loadListings();
  setTab("listings");
});

document.addEventListener("click", async (e) => {
  const openId = e.target.dataset?.openId;
  if (openId) return openListingModal(openId);

  const orderId = e.target.dataset?.orderId;
  if (orderId) return createOrder(orderId, e.target.dataset.method);

  const claimId = e.target.dataset?.claim;
  if (claimId) {
    const res = await fetch(`/market/escrow/orders/${claimId}/claim`, { method: "POST", headers: headers(true) });
    const data = await res.json();
    if (!res.ok) return alert(data.detail || "Error al tomar MM");
    return loadOrders();
  }

  const disputeId = e.target.dataset?.dispute;
  if (disputeId) {
    const reason = prompt("Describe el motivo de la disputa (mín. 5 caracteres):");
    if (!reason || reason.trim().length < 5) return;
    const res = await fetch(`/market/escrow/orders/${disputeId}/dispute?reason=${encodeURIComponent(reason.trim())}`, {
      method: "POST", headers: headers(true),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.detail || "Error al abrir disputa");
    return loadOrders();
  }

  const resolveId = e.target.dataset?.resolve;
  if (resolveId) {
    const decision = e.target.dataset.decision;
    const notes = prompt("Notas de resolución (opcional):", "") || null;
    const res = await fetch(`/market/escrow/orders/${resolveId}/resolve`, {
      method: "POST", headers: headers(true), body: JSON.stringify({ decision, notes }),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.detail || "Error al resolver");
    return loadOrders();
  }
});

$("#banBtn")?.addEventListener("click", async () => {
  const user_id = Number($("#modUserId")?.value);
  const reason = ($("#modReason")?.value || "").trim() || "Moderación";
  const res = await fetch("/market/admin/ban", { method: "POST", headers: headers(true), body: JSON.stringify({ user_id, ban: true, reason }) });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "Error");
  loadAdmin();
});

$("#unbanBtn")?.addEventListener("click", async () => {
  const user_id = Number($("#modUserId")?.value);
  const res = await fetch("/market/admin/ban", { method: "POST", headers: headers(true), body: JSON.stringify({ user_id, ban: false }) });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "Error");
  loadAdmin();
});

$("#memBtn")?.addEventListener("click", async () => {
  const user_id = Number($("#modUserId")?.value);
  const plan = $("#modPlan")?.value;
  const days = Number($("#modReason")?.value) || 30;
  const res = await fetch("/market/admin/membership", { method: "POST", headers: headers(true), body: JSON.stringify({ user_id, plan, days }) });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "Error");
  loadAdmin();
});

$("#roleBtn")?.addEventListener("click", async () => {
  const user_id = Number($("#modUserId")?.value);
  const role = $("#modRole")?.value;
  const res = await fetch("/market/admin/role", { method: "POST", headers: headers(true), body: JSON.stringify({ user_id, role }) });
  const data = await res.json();
  if (!res.ok) return alert(data.detail || "Error");
  loadAdmin();
});

(async function init() {
  await fetchMe();
  await loadListings();
})();

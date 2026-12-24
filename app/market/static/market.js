const API = "/market";
let token = localStorage.getItem("psd_market_token") || "";
let currentUser = null;

const headers = () => ({
  "Content-Type": "application/json",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function apiFetch(path, opts = {}) {
  const res = await fetch(`${API}${path}`, { ...opts, headers: { ...headers(), ...(opts.headers || {}) } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
  return data;
}

function renderUserBar() {
  const el = document.getElementById("userBar");
  if (!currentUser) {
    el.innerHTML = 'Sin sesión iniciada. Usa demo: <code>trader@psdgames.lat</code> / <code>TraderPass123!</code> o <code>admin@psdgames.lat</code> / <code>AdminPass123!</code>';
    return;
  }
  el.textContent = `${currentUser.username} (${currentUser.role}) · Tier ${currentUser.tier_level} · Tope $${currentUser.max_listing_usd} · Plan ${currentUser.membership_plan} · Trades ${currentUser.completed_trades}`;
}

async function loadMe() {
  if (!token) return;
  try {
    currentUser = await apiFetch("/me");
    renderUserBar();
  } catch (_) {
    token = "";
    localStorage.removeItem("psd_market_token");
  }
}

async function loadListings() {
  const data = await apiFetch("/listings");
  const grid = document.getElementById("listingsGrid");
  grid.innerHTML = data.items.map(item => `
    <article class="card">
      <small class="muted">${item.platform} · ${item.category} · Tier ${item.seller_tier}</small>
      <h3>${item.title}</h3>
      <p class="muted">${item.description}</p>
      <p><strong>${item.price_usdt} USDT</strong> · Vendedor: ${item.seller_username}</p>
      <div class="row">
        <button class="btn btn-sm" onclick="requestEscrow(${item.id}, 'USDT')">Pedir MM (USDT)</button>
        <button class="btn btn-sm" onclick="requestEscrow(${item.id}, 'BS')">Pedir MM (Bs.)</button>
      </div>
    </article>
  `).join("") || "<p class='muted'>Sin publicaciones activas.</p>";
}

async function requestEscrow(listingId, paymentMethod) {
  const proof = prompt(`Referencia / hash de pago (${paymentMethod}) para coordinar middleman:`) || "";
  try {
    await apiFetch("/escrow/orders", {
      method: "POST",
      body: JSON.stringify({ listing_id: listingId, payment_method: paymentMethod, proof_reference: proof }),
    });
    alert("Orden de middleman creada.");
    await loadOrders();
  } catch (err) {
    alert(err.message);
  }
}

async function loadOrders() {
  if (!token) return;
  const data = await apiFetch("/escrow/orders");
  const box = document.getElementById("ordersList");
  box.innerHTML = data.items.map(o => `
    <div class="card">
      <strong>Orden #${o.id}</strong> — ${o.listing_title} (${o.amount_usdt} USDT, fee ${o.fee_amount} en ${o.payment_method}) · <em>${o.status}</em>
      <div class="row" style="margin-top:8px">
        <button class="btn btn-sm" onclick="claimOrder(${o.id})">Tomar MM</button>
        <button class="btn btn-sm" onclick="disputeOrder(${o.id})">Disputa</button>
        <button class="btn btn-sm" onclick="resolveOrder(${o.id}, 'released')">Liberar</button>
        <button class="btn btn-sm btn-danger" onclick="resolveOrder(${o.id}, 'refunded')">Reembolsar</button>
      </div>
    </div>
  `).join("") || "<p class='muted'>Sin órdenes.</p>";
}

window.requestEscrow = requestEscrow;
window.claimOrder = async (id) => { await apiFetch(`/escrow/orders/${id}/claim`, { method: "POST" }); await loadOrders(); };
window.disputeOrder = async (id) => {
  const reason = prompt("Describe el problema:") || "Disputa abierta";
  await apiFetch(`/escrow/orders/${id}/dispute?reason=${encodeURIComponent(reason)}`, { method: "POST" });
  await loadOrders();
};
window.resolveOrder = async (id, decision) => {
  await apiFetch(`/escrow/orders/${id}/resolve`, { method: "POST", body: JSON.stringify({ decision }) });
  await loadOrders();
  await loadMe();
};

async function loadAdmin() {
  if (!token) return;
  try {
    const data = await apiFetch("/admin/overview");
    document.getElementById("adminDump").textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    document.getElementById("adminDump").textContent = err.message;
  }
}

document.querySelectorAll(".tab").forEach(btn => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "orders") await loadOrders();
    if (btn.dataset.tab === "admin") await loadAdmin();
  });
});

const authDialog = document.getElementById("authDialog");
document.getElementById("openAuthBtn").addEventListener("click", () => authDialog.showModal());
document.getElementById("closeAuthBtn").addEventListener("click", () => authDialog.close());

document.getElementById("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const mode = document.getElementById("authMode").value;
  const email = document.getElementById("authEmail").value;
  const password = document.getElementById("authPassword").value;
  const username = document.getElementById("authUsername").value || email.split("@")[0];
  try {
    const data = await apiFetch(mode === "register" ? "/auth/register" : "/auth/login", {
      method: "POST",
      body: JSON.stringify(mode === "register" ? { username, email, password } : { email, password }),
    });
    token = data.token;
    localStorage.setItem("psd_market_token", token);
    currentUser = data.user;
    renderUserBar();
    authDialog.close();
    await loadOrders();
  } catch (err) {
    alert(err.message);
  }
});

document.getElementById("publishForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    await apiFetch("/listings", {
      method: "POST",
      body: JSON.stringify({
        title: fd.get("title"),
        category: fd.get("category"),
        platform: fd.get("platform"),
        price_usdt: Number(fd.get("price_usdt")),
        description: fd.get("description"),
        risk_acknowledged: fd.get("risk_acknowledged") === "on",
      }),
    });
    alert("Publicación creada.");
    e.target.reset();
    await loadListings();
  } catch (err) {
    alert(err.message);
  }
});

document.getElementById("banBtn").addEventListener("click", async () => {
  const user_id = Number(document.getElementById("modUserId").value);
  const reason = document.getElementById("modReason").value;
  await apiFetch("/admin/ban", { method: "POST", body: JSON.stringify({ user_id, ban: true, reason }) });
  await loadAdmin();
});
document.getElementById("unbanBtn").addEventListener("click", async () => {
  const user_id = Number(document.getElementById("modUserId").value);
  await apiFetch("/admin/ban", { method: "POST", body: JSON.stringify({ user_id, ban: false }) });
  await loadAdmin();
});
document.getElementById("memBtn").addEventListener("click", async () => {
  const user_id = Number(document.getElementById("modUserId").value);
  const plan = document.getElementById("modPlan").value;
  const days = Number(document.getElementById("modReason").value) || 30;
  await apiFetch("/admin/membership", { method: "POST", body: JSON.stringify({ user_id, plan, days }) });
  await loadAdmin();
});

(async () => {
  await loadMe();
  await loadListings();
})();

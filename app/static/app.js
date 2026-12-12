const PSD_CART_KEY = "psdgames_cart_v1";

const psdQuoteState = {
  products: [],
  filtered: [],
  cart: [],
  rate: 1108.0,
  recargoPct: 0.05
};

function getQuoteEls() {
  return {
    platformFilter: document.getElementById("platformFilter"),
    regionFilter: document.getElementById("regionFilter"),
    searchInput: document.getElementById("searchInput"),
    productSelect: document.getElementById("productSelect"),
    qtyInput: document.getElementById("qtyInput"),
    quoteBtn: document.getElementById("quoteBtn"),
    addToCartBtn: document.getElementById("addToCartBtn"),
    statusMsg: document.getElementById("statusMsg"),
    quoteBox: document.getElementById("quoteBox"),
    quoteBadge: document.getElementById("quoteBadge"),
    quoteTitle: document.getElementById("quoteTitle"),
    totalUsdt: document.getElementById("totalUsdt"),
    totalVes: document.getElementById("totalVes"),
    quoteDetails: document.getElementById("quoteDetails"),
    clientMsg: document.getElementById("clientMsg"),
    copyBtn: document.getElementById("copyBtn"),
    cartItemsList: document.getElementById("cartItemsList"),
    cartTotalsBox: document.getElementById("cartTotalsBox"),
    cartTotalUsdt: document.getElementById("cartTotalUsdt"),
    cartTotalVes: document.getElementById("cartTotalVes"),
    cartOrderMsg: document.getElementById("cartOrderMsg"),
    copyCartBtn: document.getElementById("copyCartBtn"),
    waCartBtn: document.getElementById("waCartBtn"),
    clearCartBtn: document.getElementById("clearCartBtn")
  };
}

const QUOTE_FALLBACK_ITEMS = [
  { id: "psn-usa-10", name: "PSN USA $10", platform: "PSN", region: "USA", price_usdt: 12.0, active: true },
  { id: "psn-usa-25", name: "PSN USA $25", platform: "PSN", region: "USA", price_usdt: 28.5, active: true },
  { id: "psn-usa-50", name: "PSN USA $50", platform: "PSN", region: "USA", price_usdt: 54.0, active: true },
  { id: "psn-usa-75", name: "PSN USA $75", platform: "PSN", region: "USA", price_usdt: 78.75, active: true },
  { id: "psn-usa-100", name: "PSN USA $100", platform: "PSN", region: "USA", price_usdt: 105.0, active: true },
  { id: "xbox-usa-10", name: "Xbox USA $10", platform: "Xbox", region: "USA", price_usdt: 11.5, active: true },
  { id: "xbox-usa-25", name: "Xbox USA $25", platform: "Xbox", region: "USA", price_usdt: 27.5, active: true },
  { id: "xbox-usa-50", name: "Xbox USA $50", platform: "Xbox", region: "USA", price_usdt: 53.5, active: true },
  { id: "xbox-usa-100", name: "Xbox USA $100", platform: "Xbox", region: "USA", price_usdt: 105.0, active: true },
  { id: "nintendo-eshop-usa-10", name: "Nintendo eShop USA $10", platform: "Nintendo", region: "USA", price_usdt: 10.5, active: true },
  { id: "nintendo-eshop-usa-20", name: "Nintendo eShop USA $20", platform: "Nintendo", region: "USA", price_usdt: 21.0, active: true },
  { id: "roblox-global-10", name: "Roblox Game Card $10", platform: "Roblox", region: "Global", price_usdt: 10.6, active: true },
  { id: "roblox-global-25", name: "Roblox Game Card $25", platform: "Roblox", region: "Global", price_usdt: 26.35, active: true }
];

function readSharedCart() {
  try {
    const raw = localStorage.getItem(PSD_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeSharedCart(items) {
  try {
    localStorage.setItem(PSD_CART_KEY, JSON.stringify(items));
  } catch (_) {}
}

function setQuoteStatus(text, isError = false) {
  const els = getQuoteEls();
  if (!els.statusMsg) return;
  els.statusMsg.textContent = text;
  els.statusMsg.style.color = isError ? "#fca5a5" : "";
}

function getUnitUsdt(product) {
  return Number(product.precio_venta_usdt ?? product.price_usdt ?? product.price ?? 0) || 0;
}

function calcVesFromUsdt(usdtAmount) {
  const exact = Number(usdtAmount || 0) * Number(psdQuoteState.rate || 1108) * (1 + Number(psdQuoteState.recargoPct || 0));
  return Math.round(exact);
}

function populateQuoteFilters(products) {
  const els = getQuoteEls();
  if (!els.platformFilter || !els.regionFilter) return;

  const platforms = [...new Set(products.map((p) => p.platform).filter(Boolean))].sort();
  const regions = [...new Set(products.map((p) => p.region).filter(Boolean))].sort();

  els.platformFilter.innerHTML =
    '<option value="">Todas</option>' +
    platforms.map((p) => `<option value="${p}">${p}</option>`).join("");

  els.regionFilter.innerHTML =
    '<option value="">Todas</option>' +
    regions.map((r) => `<option value="${r}">${r}</option>`).join("");
}

function applyQuoteFilters() {
  const els = getQuoteEls();
  if (!els.productSelect) return;

  const plat = els.platformFilter ? els.platformFilter.value : "";
  const reg = els.regionFilter ? els.regionFilter.value : "";
  const term = els.searchInput ? els.searchInput.value.trim().toLowerCase() : "";

  psdQuoteState.filtered = psdQuoteState.products.filter((p) => {
    const matchPlat = !plat || p.platform === plat;
    const matchReg = !reg || p.region === reg;
    const haystack = `${p.id || ""} ${p.name || ""} ${p.platform || ""} ${p.region || ""} ${p.description || ""}`.toLowerCase();
    const matchTerm = !term || haystack.includes(term);
    return matchPlat && matchReg && matchTerm;
  });

  els.productSelect.innerHTML = "";
  if (!psdQuoteState.filtered.length) {
    els.productSelect.innerHTML = '<option value="">Sin coincidencias</option>';
    setQuoteStatus("No hay artículos que coincidan con ese filtro.");
    return;
  }

  psdQuoteState.filtered.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    const unitUsdt = getUnitUsdt(p);
    opt.textContent = `${p.name || p.id} (${p.platform || ""} ${p.region || ""}) — ${unitUsdt.toFixed(2)} USDT`.replace(/\s+\(\s*\)/, "");
    els.productSelect.appendChild(opt);
  });

  setQuoteStatus(`${psdQuoteState.filtered.length} artículo(s) disponible(s). Cotiza o agrégalos al carrito.`);
}

async function fetchFirstJson(urls) {
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        return await res.json();
      }
    } catch (_) {}
  }
  return null;
}

async function loadQuoteCatalog() {
  const els = getQuoteEls();
  if (!els.productSelect) return;

  if (typeof STORE_CONFIG !== "undefined") {
    if (Number(STORE_CONFIG.defaultRate) > 0) psdQuoteState.rate = Number(STORE_CONFIG.defaultRate);
    if (STORE_CONFIG.defaultRecargoPct !== undefined) psdQuoteState.recargoPct = Number(STORE_CONFIG.defaultRecargoPct);
  }

  psdQuoteState.cart = readSharedCart();
  renderCart();
  setQuoteStatus("Cargando catálogo...");

  const [cfgData, catData] = await Promise.all([
    fetchFirstJson(["/config", "/api/config"]),
    fetchFirstJson(["/catalogo?active_only=true", "/catalogo", "/catalog", "/api/catalogo", "/productos"])
  ]);

  if (cfgData && typeof cfgData === "object") {
    const rateVal = cfgData.usdt_ves_rate ?? cfgData.rate ?? cfgData.tasa;
    if (rateVal && Number(rateVal) > 0) psdQuoteState.rate = Number(rateVal);
    const recargoVal = cfgData.recargo_pct ?? cfgData.recargo;
    if (recargoVal !== undefined && recargoVal !== null && !Number.isNaN(Number(recargoVal))) {
      psdQuoteState.recargoPct = Number(recargoVal);
    }
  }

  const rawList = Array.isArray(catData)
    ? catData
    : (catData && (catData.products || catData.items || catData.catalog || catData.data)) || [];

  const activeProducts = Array.isArray(rawList)
    ? rawList.filter((item) => item && item.active !== false)
    : [];

  if (activeProducts.length) {
    psdQuoteState.products = activeProducts;
  } else if (typeof FALLBACK_CATALOG !== "undefined" && Array.isArray(FALLBACK_CATALOG) && FALLBACK_CATALOG.length) {
    psdQuoteState.products = FALLBACK_CATALOG.filter((item) => item && item.active !== false);
  } else {
    psdQuoteState.products = QUOTE_FALLBACK_ITEMS.slice();
  }

  populateQuoteFilters(psdQuoteState.products);
  applyQuoteFilters();
  renderCart();

  const params = new URLSearchParams(window.location.search);
  const preselected = params.get("product");
  if (preselected && psdQuoteState.products.some((p) => p.id === preselected)) {
    els.productSelect.value = preselected;
    await handleQuoteCalc();
  }
}

async function handleQuoteCalc() {
  const els = getQuoteEls();
  if (!els.productSelect || !els.qtyInput) return;

  const productId = els.productSelect.value;
  const qty = Math.max(1, parseInt(els.qtyInput.value || "1", 10));
  els.qtyInput.value = qty;

  if (!productId) {
    setQuoteStatus("Selecciona un artículo válido primero.", true);
    return;
  }

  const localProduct = psdQuoteState.products.find((p) => p.id === productId);

  try {
    setQuoteStatus("Calculando cotización...");
    const res = await fetch(
      `/cotizacion/${encodeURIComponent(productId)}?quantity=${encodeURIComponent(qty)}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || `HTTP ${res.status}`);
    }

    const name = data.product_name || (localProduct && localProduct.name) || productId;
    const platform = data.platform || (localProduct && localProduct.platform) || "DIGITAL";
    const region = data.region || (localProduct && localProduct.region) || "";
    const subtotalUsdt = Number(data.subtotal_usdt ?? data.precio_venta_usdt ?? 0);
    const totalVesRound = Number(data.subtotal_ves_redondeado ?? data.precio_venta_ves_redondeado ?? 0);
    const totalVesExact = data.subtotal_ves_exacto ?? data.precio_venta_ves_exacto;
    const rate = Number(data.tasa_usdt_ves ?? psdQuoteState.rate);
    const recargoNum = data.recargo_pct != null ? Number(data.recargo_pct) : psdQuoteState.recargoPct;
    const recargoPct = `${(recargoNum * 100).toFixed(2)}%`;

    psdQuoteState.rate = rate;
    psdQuoteState.recargoPct = recargoNum;

    if (els.quoteBadge) els.quoteBadge.textContent = [platform, region].filter(Boolean).join(" • ");
    if (els.quoteTitle) els.quoteTitle.textContent = `${name} (x${qty})`;
    if (els.totalUsdt) els.totalUsdt.textContent = `${subtotalUsdt.toFixed(2)} USDT`;
    if (els.totalVes) els.totalVes.textContent = `${totalVesRound.toLocaleString("en-US")} Bs.`;

    if (els.quoteDetails) {
      els.quoteDetails.innerHTML = [
        `Tasa USDT/VES: <strong>${rate}</strong>`,
        `Recargo P2P: <strong>${recargoPct}</strong>`,
        totalVesExact != null ? `Exacto Bs.: <strong>${totalVesExact}</strong>` : ""
      ]
        .filter(Boolean)
        .join(" · ");
    }

    if (els.clientMsg) {
      els.clientMsg.value = [
        `📦 ${name}${region ? ` (${region})` : ""} — Cantidad: ${qty}`,
        `💵 Total: ${subtotalUsdt.toFixed(2)} USDT`,
        `🇻🇪 Total en Bs.: ${totalVesRound.toLocaleString("en-US")} Bs.`,
        `💱 Tasa referencial: ${rate} Bs./USDT`
      ].join("\n");
    }

    if (els.quoteBox) els.quoteBox.classList.remove("hidden");
    setQuoteStatus("Cotización actualizada.");
  } catch (err) {
    if (localProduct) {
      const unitUsdt = getUnitUsdt(localProduct);
      const subtotalUsdt = Number((unitUsdt * qty).toFixed(2));
      const totalVesRound = calcVesFromUsdt(subtotalUsdt);
      if (els.quoteBadge) els.quoteBadge.textContent = [localProduct.platform, localProduct.region].filter(Boolean).join(" • ");
      if (els.quoteTitle) els.quoteTitle.textContent = `${localProduct.name} (x${qty})`;
      if (els.totalUsdt) els.totalUsdt.textContent = `${subtotalUsdt.toFixed(2)} USDT`;
      if (els.totalVes) els.totalVes.textContent = `${totalVesRound.toLocaleString("en-US")} Bs.`;
      if (els.quoteDetails) els.quoteDetails.innerHTML = `Tasa USDT/VES: <strong>${psdQuoteState.rate}</strong>`;
      if (els.clientMsg) {
        els.clientMsg.value = [
          `📦 ${localProduct.name} — Cantidad: ${qty}`,
          `💵 Total: ${subtotalUsdt.toFixed(2)} USDT`,
          `🇻🇪 Total en Bs.: ${totalVesRound.toLocaleString("en-US")} Bs.`
        ].join("\n");
      }
      if (els.quoteBox) els.quoteBox.classList.remove("hidden");
      setQuoteStatus("Cotización calculada con tasa local.");
    } else {
      setQuoteStatus(`Error al cotizar: ${err.message}`, true);
    }
  }
}

function addSelectedProductToCart() {
  const els = getQuoteEls();
  if (!els.productSelect || !els.qtyInput) return;

  const productId = els.productSelect.value;
  const qty = Math.max(1, parseInt(els.qtyInput.value || "1", 10));
  els.qtyInput.value = qty;

  const product = psdQuoteState.products.find((p) => p.id === productId);
  if (!product) {
    setQuoteStatus("Selecciona un artículo válido para agregar al carrito.", true);
    return;
  }

  const existing = psdQuoteState.cart.find((item) => item.id === product.id);
  if (existing) {
    existing.qty += qty;
  } else {
    psdQuoteState.cart.push({
      id: product.id,
      name: product.name,
      platform: product.platform || "",
      region: product.region || "",
      price_usdt: getUnitUsdt(product),
      qty
    });
  }

  writeSharedCart(psdQuoteState.cart);
  renderCart();
  setQuoteStatus(`Agregado al carrito: ${product.name} (x${qty}).`);
}

function changeCartQty(productId, delta) {
  const idx = psdQuoteState.cart.findIndex((item) => item.id === productId);
  if (idx === -1) return;
  psdQuoteState.cart[idx].qty += delta;
  if (psdQuoteState.cart[idx].qty <= 0) {
    psdQuoteState.cart.splice(idx, 1);
  }
  writeSharedCart(psdQuoteState.cart);
  renderCart();
}

function clearCart() {
  psdQuoteState.cart = [];
  writeSharedCart(psdQuoteState.cart);
  renderCart();
}

function renderCart() {
  const els = getQuoteEls();
  if (!els.cartItemsList || !els.cartTotalsBox) return;

  if (!psdQuoteState.cart.length) {
    els.cartItemsList.innerHTML =
      '<p class="cart-empty">Aún no has agregado artículos al carrito. Usa "+ Agregar al carrito" para combinar distintas tarjetas o cantidades.</p>';
    els.cartTotalsBox.classList.add("hidden");
    return;
  }

  let totalUsdt = 0;
  let totalVes = 0;
  const lines = ["Hola PSDGames.lat, quiero cotizar / pedir estos artículos:"];

  psdQuoteState.cart.forEach((entry) => {
    const unitUsdt = Number(entry.price_usdt || 0);
    const qty = Math.max(1, parseInt(entry.qty || 1, 10));
    const itemUsdt = Number((unitUsdt * qty).toFixed(2));
    const itemVes = calcVesFromUsdt(itemUsdt);
    totalUsdt += itemUsdt;
    totalVes += itemVes;

    lines.push(`• ${entry.name} x${qty} — ${itemUsdt.toFixed(2)} USDT (${itemVes.toLocaleString("en-US")} Bs.)`);
  });

  els.cartItemsList.innerHTML = psdQuoteState.cart
    .map((entry) => {
      const unitUsdt = Number(entry.price_usdt || 0);
      const qty = Math.max(1, parseInt(entry.qty || 1, 10));
      const itemUsdt = Number((unitUsdt * qty).toFixed(2));
      const itemVes = calcVesFromUsdt(itemUsdt);

      return `
        <div class="cart-item-row">
          <div class="cart-item-info">
            <strong>${entry.name}</strong>
            <span>${itemUsdt.toFixed(2)} USDT · ${itemVes.toLocaleString("en-US")} Bs.</span>
          </div>
          <div class="cart-item-controls">
            <button type="button" class="qty-mini-btn" onclick="changeCartQty('${entry.id}', -1)" aria-label="Restar">-</button>
            <span><strong>${qty}</strong></span>
            <button type="button" class="qty-mini-btn" onclick="changeCartQty('${entry.id}', 1)" aria-label="Sumar">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  totalUsdt = Number(totalUsdt.toFixed(2));
  lines.push(`💵 Total USDT: ${totalUsdt.toFixed(2)} USDT`);
  lines.push(`🇻🇪 Total Bs.: ${totalVes.toLocaleString("en-US")} Bs.`);
  lines.push(`💱 Tasa referencial: ${psdQuoteState.rate} Bs./USDT`);

  if (els.cartTotalUsdt) els.cartTotalUsdt.textContent = `${totalUsdt.toFixed(2)} USDT`;
  if (els.cartTotalVes) els.cartTotalVes.textContent = `${totalVes.toLocaleString("en-US")} Bs.`;
  if (els.cartOrderMsg) els.cartOrderMsg.value = lines.join("\n");

  if (els.waCartBtn) {
    const waNum = typeof STORE_CONFIG !== "undefined" ? String(STORE_CONFIG.whatsappNumber || "").replace(/\D/g, "") : "584141928253";
    const msgEncoded = encodeURIComponent(lines.join("\n"));
    els.waCartBtn.href = waNum ? `https://wa.me/${waNum}?text=${msgEncoded}` : `https://wa.me/?text=${msgEncoded}`;
  }

  els.cartTotalsBox.classList.remove("hidden");
}

async function handleQuoteCopy() {
  const els = getQuoteEls();
  if (!els.clientMsg || !els.copyBtn) return;
  const text = els.clientMsg.value;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  const prev = els.copyBtn.textContent;
  els.copyBtn.textContent = "¡Copiado!";
  setTimeout(() => { els.copyBtn.textContent = prev; }, 1500);
}

async function handleCartCopy() {
  const els = getQuoteEls();
  if (!els.cartOrderMsg || !els.copyCartBtn) return;
  const text = els.cartOrderMsg.value;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  const prev = els.copyCartBtn.textContent;
  els.copyCartBtn.textContent = "¡Orden copiada!";
  setTimeout(() => { els.copyCartBtn.textContent = prev; }, 1500);
}

function bootCotizadorUI() {
  const els = getQuoteEls();
  if (!els.productSelect) return;

  if (els.platformFilter) els.platformFilter.addEventListener("change", applyQuoteFilters);
  if (els.regionFilter) els.regionFilter.addEventListener("change", applyQuoteFilters);
  if (els.searchInput) els.searchInput.addEventListener("input", applyQuoteFilters);
  if (els.quoteBtn) els.quoteBtn.addEventListener("click", handleQuoteCalc);
  if (els.addToCartBtn) els.addToCartBtn.addEventListener("click", addSelectedProductToCart);
  if (els.copyBtn) els.copyBtn.addEventListener("click", handleQuoteCopy);
  if (els.copyCartBtn) els.copyCartBtn.addEventListener("click", handleCartCopy);
  if (els.clearCartBtn) els.clearCartBtn.addEventListener("click", clearCart);

  loadQuoteCatalog();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootCotizadorUI);
} else {
  bootCotizadorUI();
}

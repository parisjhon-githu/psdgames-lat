const PSD_CART_KEY = "psdgames_cart_v1";

const psdQuoteState = {
  products: [],
  filtered: [],
  cart: [],
  rate: typeof STORE_CONFIG !== "undefined" ? STORE_CONFIG.defaultRate : 1108.0,
  recargoPct: typeof STORE_CONFIG !== "undefined" ? STORE_CONFIG.defaultRecargoPct : 0.05
};

const psdQuoteEls = {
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
  if (!psdQuoteEls.statusMsg) return;
  psdQuoteEls.statusMsg.textContent = text;
  psdQuoteEls.statusMsg.style.color = isError ? "#fca5a5" : "";
}

function getUnitUsdt(product) {
  return Number(product.precio_venta_usdt ?? product.price_usdt ?? product.price ?? 0) || 0;
}

function calcVesFromUsdt(usdtAmount) {
  const exact = Number(usdtAmount || 0) * Number(psdQuoteState.rate || 1108) * (1 + Number(psdQuoteState.recargoPct || 0));
  return Math.round(exact);
}

function populateQuoteFilters(products) {
  if (!psdQuoteEls.platformFilter || !psdQuoteEls.regionFilter) return;
  const platforms = [...new Set(products.map((p) => p.platform).filter(Boolean))].sort();
  const regions = [...new Set(products.map((p) => p.region).filter(Boolean))].sort();

  psdQuoteEls.platformFilter.innerHTML =
    '<option value="">Todas</option>' +
    platforms.map((p) => `<option value="${p}">${p}</option>`).join("");

  psdQuoteEls.regionFilter.innerHTML =
    '<option value="">Todas</option>' +
    regions.map((r) => `<option value="${r}">${r}</option>`).join("");
}

function applyQuoteFilters() {
  if (!psdQuoteEls.productSelect) return;
  const plat = psdQuoteEls.platformFilter ? psdQuoteEls.platformFilter.value : "";
  const reg = psdQuoteEls.regionFilter ? psdQuoteEls.regionFilter.value : "";
  const term = psdQuoteEls.searchInput ? psdQuoteEls.searchInput.value.trim().toLowerCase() : "";

  psdQuoteState.filtered = psdQuoteState.products.filter((p) => {
    const matchPlat = !plat || p.platform === plat;
    const matchReg = !reg || p.region === reg;
    const haystack = `${p.id || ""} ${p.name || ""} ${p.platform || ""} ${p.region || ""} ${p.description || ""}`.toLowerCase();
    const matchTerm = !term || haystack.includes(term);
    return matchPlat && matchReg && matchTerm;
  });

  psdQuoteEls.productSelect.innerHTML = "";
  if (!psdQuoteState.filtered.length) {
    psdQuoteEls.productSelect.innerHTML = '<option value="">Sin coincidencias</option>';
    setQuoteStatus("No hay artículos que coincidan con ese filtro.");
    return;
  }

  psdQuoteState.filtered.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    const unitUsdt = getUnitUsdt(p);
    opt.textContent = `${p.name || p.id} (${p.platform || ""} ${p.region || ""}) — ${unitUsdt.toFixed(2)} USDT`.replace(/\s+\(\s*\)/, "");
    psdQuoteEls.productSelect.appendChild(opt);
  });

  setQuoteStatus(`${psdQuoteState.filtered.length} artículo(s) disponible(s). Cotiza o agrégalos al carrito.`);
}

async function loadQuoteCatalog() {
  if (!psdQuoteEls.productSelect) return;
  psdQuoteState.cart = readSharedCart();
  renderCart();

  try {
    setQuoteStatus("Cargando catálogo...");
    let catData = null;
    const endpoints = ["/catalogo?active_only=true", "/catalogo", "/catalog", "/api/catalogo", "/productos"];

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, { cache: "no-store" });
        if (res.ok) {
          catData = await res.json();
          break;
        }
      } catch (_) {}
    }

    try {
      const cfgRes = await fetch("/config", { cache: "no-store" });
      if (cfgRes && cfgRes.ok) {
        const cfg = await cfgRes.json();
        if (cfg && Number(cfg.usdt_ves_rate) > 0) psdQuoteState.rate = Number(cfg.usdt_ves_rate);
        if (cfg && cfg.recargo_pct !== undefined && !Number.isNaN(Number(cfg.recargo_pct))) {
          psdQuoteState.recargoPct = Number(cfg.recargo_pct);
        }
      }
    } catch (_) {}

    const rawList = Array.isArray(catData)
      ? catData
      : (catData && (catData.products || catData.items || catData.catalog || catData.data)) || [];

    const activeProducts = Array.isArray(rawList)
      ? rawList.filter((item) => item && item.active !== false)
      : [];

    psdQuoteState.products = activeProducts.length
      ? activeProducts
      : (typeof FALLBACK_CATALOG !== "undefined" ? FALLBACK_CATALOG.slice() : []);

    populateQuoteFilters(psdQuoteState.products);
    applyQuoteFilters();
    renderCart();

    const params = new URLSearchParams(window.location.search);
    const preselected = params.get("product");
    if (preselected && psdQuoteState.products.some((p) => p.id === preselected)) {
      psdQuoteEls.productSelect.value = preselected;
      await handleQuoteCalc();
    }
  } catch (err) {
    if (typeof FALLBACK_CATALOG !== "undefined" && FALLBACK_CATALOG.length) {
      psdQuoteState.products = FALLBACK_CATALOG.slice();
      populateQuoteFilters(psdQuoteState.products);
      applyQuoteFilters();
      setQuoteStatus("Catálogo local cargado (revisa conexión con /catalogo si necesitas actualizar).");
    } else {
      setQuoteStatus(`Error cargando el catálogo: ${err.message}`, true);
    }
  }
}

async function handleQuoteCalc() {
  if (!psdQuoteEls.productSelect || !psdQuoteEls.qtyInput) return;
  const productId = psdQuoteEls.productSelect.value;
  const qty = Math.max(1, parseInt(psdQuoteEls.qtyInput.value || "1", 10));
  psdQuoteEls.qtyInput.value = qty;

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

    if (psdQuoteEls.quoteBadge) psdQuoteEls.quoteBadge.textContent = [platform, region].filter(Boolean).join(" • ");
    if (psdQuoteEls.quoteTitle) psdQuoteEls.quoteTitle.textContent = `${name} (x${qty})`;
    if (psdQuoteEls.totalUsdt) psdQuoteEls.totalUsdt.textContent = `${subtotalUsdt.toFixed(2)} USDT`;
    if (psdQuoteEls.totalVes) psdQuoteEls.totalVes.textContent = `${totalVesRound.toLocaleString("en-US")} Bs.`;

    if (psdQuoteEls.quoteDetails) {
      psdQuoteEls.quoteDetails.innerHTML = [
        `Tasa USDT/VES: <strong>${rate}</strong>`,
        `Recargo P2P: <strong>${recargoPct}</strong>`,
        totalVesExact != null ? `Exacto Bs.: <strong>${totalVesExact}</strong>` : ""
      ]
        .filter(Boolean)
        .join(" · ");
    }

    if (psdQuoteEls.clientMsg) {
      psdQuoteEls.clientMsg.value = [
        `📦 ${name}${region ? ` (${region})` : ""} — Cantidad: ${qty}`,
        `💵 Total: ${subtotalUsdt.toFixed(2)} USDT`,
        `🇻🇪 Total en Bs.: ${totalVesRound.toLocaleString("en-US")} Bs.`,
        `💱 Tasa referencial: ${rate} Bs./USDT`
      ].join("\n");
    }

    if (psdQuoteEls.quoteBox) psdQuoteEls.quoteBox.classList.remove("hidden");
    setQuoteStatus("Cotización actualizada.");
  } catch (err) {
    if (localProduct) {
      const unitUsdt = getUnitUsdt(localProduct);
      const subtotalUsdt = Number((unitUsdt * qty).toFixed(2));
      const totalVesRound = calcVesFromUsdt(subtotalUsdt);
      if (psdQuoteEls.quoteBadge) psdQuoteEls.quoteBadge.textContent = [localProduct.platform, localProduct.region].filter(Boolean).join(" • ");
      if (psdQuoteEls.quoteTitle) psdQuoteEls.quoteTitle.textContent = `${localProduct.name} (x${qty})`;
      if (psdQuoteEls.totalUsdt) psdQuoteEls.totalUsdt.textContent = `${subtotalUsdt.toFixed(2)} USDT`;
      if (psdQuoteEls.totalVes) psdQuoteEls.totalVes.textContent = `${totalVesRound.toLocaleString("en-US")} Bs.`;
      if (psdQuoteEls.quoteDetails) psdQuoteEls.quoteDetails.innerHTML = `Tasa USDT/VES: <strong>${psdQuoteState.rate}</strong>`;
      if (psdQuoteEls.clientMsg) {
        psdQuoteEls.clientMsg.value = [
          `📦 ${localProduct.name} — Cantidad: ${qty}`,
          `💵 Total: ${subtotalUsdt.toFixed(2)} USDT`,
          `🇻🇪 Total en Bs.: ${totalVesRound.toLocaleString("en-US")} Bs.`
        ].join("\n");
      }
      if (psdQuoteEls.quoteBox) psdQuoteEls.quoteBox.classList.remove("hidden");
      setQuoteStatus("Cotización calculada con tasa local.");
    } else {
      setQuoteStatus(`Error al cotizar: ${err.message}`, true);
    }
  }
}

function addSelectedProductToCart() {
  if (!psdQuoteEls.productSelect || !psdQuoteEls.qtyInput) return;
  const productId = psdQuoteEls.productSelect.value;
  const qty = Math.max(1, parseInt(psdQuoteEls.qtyInput.value || "1", 10));
  psdQuoteEls.qtyInput.value = qty;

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
  if (!psdQuoteEls.cartItemsList || !psdQuoteEls.cartTotalsBox) return;

  if (!psdQuoteState.cart.length) {
    psdQuoteEls.cartItemsList.innerHTML =
      '<p class="cart-empty">Aún no has agregado artículos al carrito. Usa "+ Agregar al carrito" para combinar distintas tarjetas o cantidades.</p>';
    psdQuoteEls.cartTotalsBox.classList.add("hidden");
    return;
  }

  let totalUsdt = 0;
  let totalVes = 0;
  const lines = ["Hola PSDGames.lat, quiero cotizar / pedir estos artículos:"];

  psdQuoteEls.cartItemsList.innerHTML = psdQuoteState.cart
    .map((entry) => {
      const unitUsdt = Number(entry.price_usdt || 0);
      const qty = Math.max(1, parseInt(entry.qty || 1, 10));
      const itemUsdt = Number((unitUsdt * qty).toFixed(2));
      const itemVes = calcVesFromUsdt(itemUsdt);
      totalUsdt += itemUsdt;
      totalVes += itemVes;

      lines.push(`• ${entry.name} x${qty} — ${itemUsdt.toFixed(2)} USDT (${itemVes.toLocaleString("en-US")} Bs.)`);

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

  if (psdQuoteEls.cartTotalUsdt) psdQuoteEls.cartTotalUsdt.textContent = `${totalUsdt.toFixed(2)} USDT`;
  if (psdQuoteEls.cartTotalVes) psdQuoteEls.cartTotalVes.textContent = `${totalVes.toLocaleString("en-US")} Bs.`;
  if (psdQuoteEls.cartOrderMsg) psdQuoteEls.cartOrderMsg.value = lines.join("\n");

  if (psdQuoteEls.waCartBtn) {
    const waNum = typeof STORE_CONFIG !== "undefined" ? String(STORE_CONFIG.whatsappNumber || "").replace(/\D/g, "") : "";
    const msgEncoded = encodeURIComponent(lines.join("\n"));
    psdQuoteEls.waCartBtn.href = waNum ? `https://wa.me/${waNum}?text=${msgEncoded}` : `https://wa.me/?text=${msgEncoded}`;
  }

  psdQuoteEls.cartTotalsBox.classList.remove("hidden");
}

async function handleQuoteCopy() {
  if (!psdQuoteEls.clientMsg || !psdQuoteEls.copyBtn) return;
  const text = psdQuoteEls.clientMsg.value;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  const prev = psdQuoteEls.copyBtn.textContent;
  psdQuoteEls.copyBtn.textContent = "¡Copiado!";
  setTimeout(() => { psdQuoteEls.copyBtn.textContent = prev; }, 1500);
}

async function handleCartCopy() {
  if (!psdQuoteEls.cartOrderMsg || !psdQuoteEls.copyCartBtn) return;
  const text = psdQuoteEls.cartOrderMsg.value;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  const prev = psdQuoteEls.copyCartBtn.textContent;
  psdQuoteEls.copyCartBtn.textContent = "¡Orden copiada!";
  setTimeout(() => { psdQuoteEls.copyCartBtn.textContent = prev; }, 1500);
}

if (psdQuoteEls.platformFilter) psdQuoteEls.platformFilter.addEventListener("change", applyQuoteFilters);
if (psdQuoteEls.regionFilter) psdQuoteEls.regionFilter.addEventListener("change", applyQuoteFilters);
if (psdQuoteEls.searchInput) psdQuoteEls.searchInput.addEventListener("input", applyQuoteFilters);
if (psdQuoteEls.quoteBtn) psdQuoteEls.quoteBtn.addEventListener("click", handleQuoteCalc);
if (psdQuoteEls.addToCartBtn) psdQuoteEls.addToCartBtn.addEventListener("click", addSelectedProductToCart);
if (psdQuoteEls.copyBtn) psdQuoteEls.copyBtn.addEventListener("click", handleQuoteCopy);
if (psdQuoteEls.copyCartBtn) psdQuoteEls.copyCartBtn.addEventListener("click", handleCartCopy);
if (psdQuoteEls.clearCartBtn) psdQuoteEls.clearCartBtn.addEventListener("click", clearCart);

if (psdQuoteEls.productSelect) {
  loadQuoteCatalog();
}

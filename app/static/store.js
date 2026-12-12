const STORE_CONFIG = {
  whatsappNumber: "584141928253",
  instagramHandle: "psdgames.lat",
  defaultRate: 1108.0,
  defaultRecargoPct: 0.05,
  psnImage: "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=800&q=80",
  xboxImage: "https://images.unsplash.com/photo-1621259182978-fbf93132d53d?auto=format&fit=crop&w=800&q=80",
  nintendoImage: "https://images.unsplash.com/photo-1578303512597-81e6cc155b3e?auto=format&fit=crop&w=800&q=80",
  robloxImage: "https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?auto=format&fit=crop&w=800&q=80",
  paymentMethods: [
    {
      title: "Pago Móvil / Transferencia (Bs.)",
      detail: "Pago directo en Bolívares al monto redondeado calculado con la tasa activa USDT/VES y recargo del 5%."
    },
    {
      title: "USDT (Red TRC20 / BEP20 / Binance Pay)",
      detail: "Envío exacto del monto en USDT mostrado en la tarjeta o en el resumen de tu pedido."
    },
    {
      title: "Coordinación rápida tras confirmar pago",
      detail: "Envía el comprobante por WhatsApp o Instagram junto con el resumen de tu pedido para recibir tu código."
    }
  ]
};

const CART_STORAGE_KEY = "psdgames_cart_v1";

const FALLBACK_CATALOG = [
  { id: "psn-usa-10", platform: "PSN", region: "USA", denomination_usd: 10, price_usdt: 12.0, name: "PSN USA $10", description: "Código digital PlayStation Network región Estados Unidos para cuentas USA.", active: true },
  { id: "psn-usa-25", platform: "PSN", region: "USA", denomination_usd: 25, price_usdt: 28.5, name: "PSN USA $25", description: "Saldo instantáneo para juegos, complementos y suscripciones PS Store USA.", active: true },
  { id: "psn-usa-50", platform: "PSN", region: "USA", denomination_usd: 50, price_usdt: 54.0, name: "PSN USA $50", description: "Recarga directa para PlayStation Store USA con entrega digital rápida.", active: true },
  { id: "psn-usa-75", platform: "PSN", region: "USA", denomination_usd: 75, price_usdt: 78.75, name: "PSN USA $75", description: "Ideal para títulos completos y bundles en cuentas PlayStation USA.", active: true },
  { id: "psn-usa-100", platform: "PSN", region: "USA", denomination_usd: 100, price_usdt: 105.0, name: "PSN USA $100", description: "Máxima denominación estándar para compras grandes en PS Store USA.", active: true },
  { id: "xbox-usa-10", platform: "Xbox", region: "USA", denomination_usd: 10, price_usdt: 11.5, name: "Xbox USA $10", description: "Tarjeta regalo digital Xbox región USA para juegos y saldo Microsoft.", active: true },
  { id: "xbox-usa-25", platform: "Xbox", region: "USA", denomination_usd: 25, price_usdt: 27.5, name: "Xbox USA $25", description: "Saldo prepago Xbox USA para tienda digital y contenido adicional.", active: true },
  { id: "xbox-usa-50", platform: "Xbox", region: "USA", denomination_usd: 50, price_usdt: 53.5, name: "Xbox USA $50", description: "Recarga Xbox USA de $50 lista para canjear en cuentas de EE. UU.", active: true },
  { id: "xbox-usa-100", platform: "Xbox", region: "USA", denomination_usd: 100, price_usdt: 105.0, name: "Xbox USA $100", description: "Tarjeta digital Xbox USA de $100 con entrega rápida.", active: true },
  { id: "nintendo-eshop-usa-10", platform: "Nintendo", region: "USA", denomination_usd: 10, price_usdt: 10.5, name: "Nintendo eShop USA $10", description: "Saldo digital para Nintendo Switch / eShop USA.", active: true },
  { id: "nintendo-eshop-usa-20", platform: "Nintendo", region: "USA", denomination_usd: 20, price_usdt: 21.0, name: "Nintendo eShop USA $20", description: "Recarga Nintendo eShop USA de $20 para juegos y DLC.", active: true },
  { id: "roblox-global-10", platform: "Roblox", region: "Global", denomination_usd: 10, price_usdt: 10.6, name: "Roblox Game Card $10", description: "Tarjeta digital Roblox para Robux y compras en el juego.", active: true },
  { id: "roblox-global-25", platform: "Roblox", region: "Global", denomination_usd: 25, price_usdt: 26.35, name: "Roblox Game Card $25", description: "Tarjeta digital Roblox de $25 para canjear en cuenta.", active: true }
];

function loadSavedCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveCartToStorage(cartItems) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  } catch (_) {}
}

let storeState = {
  products: FALLBACK_CATALOG.slice(),
  cart: loadSavedCart(),
  rate: STORE_CONFIG.defaultRate,
  recargoPct: STORE_CONFIG.defaultRecargoPct,
  filter: "all",
  selectedProduct: null
};

function formatUsdt(num) {
  return Number(num || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatRate(num) {
  const value = Number(num || STORE_CONFIG.defaultRate);
  if (Number.isInteger(value)) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function calcVesRounded(usdtAmount) {
  const exact = Number(usdtAmount || 0) * Number(storeState.rate || STORE_CONFIG.defaultRate) * (1 + Number(storeState.recargoPct || 0));
  return Math.round(exact);
}

function formatVes(usdtAmount) {
  return calcVesRounded(usdtAmount).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function detectPlatform(item) {
  const raw = `${item.platform || ""} ${item.category || ""} ${item.id || ""} ${item.name || item.nombre || ""}`.toLowerCase();
  if (raw.includes("xbox")) return "xbox";
  if (raw.includes("nintendo") || raw.includes("eshop")) return "nintendo";
  if (raw.includes("roblox")) return "roblox";
  return "psn";
}

function getPlatformBadgeLabel(item, platform) {
  const region = (item.region || "").toUpperCase();
  if (platform === "xbox") return `XBOX ${region || "USA"}`.trim();
  if (platform === "nintendo") return `NINTENDO ${region || "USA"}`.trim();
  if (platform === "roblox") return `ROBLOX ${region || "GLOBAL"}`.trim();
  return `PSN ${region || "USA"}`.trim();
}

function getProductPriceUsdt(item) {
  const raw =
    item.precio_venta_usdt ??
    item.price_usdt ??
    item.precio_usdt ??
    item.unit_price_usdt ??
    item.usdt_price ??
    item.price ??
    0;
  return Number(raw) || 0;
}

function getProductTitle(item) {
  return item.nombre || item.name || item.title || item.id || "Tarjeta Digital";
}

function getProductDesc(item) {
  const platform = detectPlatform(item);
  if (item.description || item.descripcion) return item.description || item.descripcion;
  if (platform === "xbox") return "Código digital Xbox región USA con entrega rápida en USDT o Bolívares.";
  if (platform === "nintendo") return "Código digital Nintendo eShop región USA con entrega rápida en USDT o Bolívares.";
  if (platform === "roblox") return "Tarjeta digital Roblox Global con entrega rápida en USDT o Bolívares.";
  return "Código digital PlayStation Network región USA con entrega rápida en USDT o Bolívares.";
}

function getProductImage(item) {
  if (item.image || item.imagen) return item.image || item.imagen;
  const platform = detectPlatform(item);
  if (platform === "xbox") return STORE_CONFIG.xboxImage;
  if (platform === "nintendo") return STORE_CONFIG.nintendoImage;
  if (platform === "roblox") return STORE_CONFIG.robloxImage;
  return STORE_CONFIG.psnImage;
}

function getDenomLabel(item) {
  const denom = item.denomination_usd ?? item.denominacion ?? item.valor_usd;
  if (denom !== undefined && denom !== null && denom !== "") {
    return `$${denom} USD`;
  }
  return `${formatUsdt(getProductPriceUsdt(item))} USDT`;
}

function findProductByEncodedId(encodedId) {
  const target = decodeURIComponent(encodedId);
  return (
    storeState.products.find((item, idx) => {
      const platform = detectPlatform(item);
      return String(item.id || `${platform}-${idx}`) === target;
    }) || null
  );
}

function addItemToStoreCart(encodedId, qty = 1) {
  const product = findProductByEncodedId(encodedId);
  if (!product || product.active === false) return;

  const cleanQty = Math.max(1, parseInt(qty, 10) || 1);
  const pid = String(product.id || getProductTitle(product));
  const existing = storeState.cart.find((entry) => entry.id === pid);

  if (existing) {
    existing.qty += cleanQty;
  } else {
    storeState.cart.push({
      id: pid,
      name: getProductTitle(product),
      platform: product.platform || detectPlatform(product).toUpperCase(),
      region: product.region || "",
      price_usdt: getProductPriceUsdt(product),
      qty: cleanQty
    });
  }

  saveCartToStorage(storeState.cart);
  renderStoreCart();
}

function updateStoreCartQty(productId, delta) {
  const idx = storeState.cart.findIndex((entry) => entry.id === productId);
  if (idx === -1) return;
  storeState.cart[idx].qty += delta;
  if (storeState.cart[idx].qty <= 0) {
    storeState.cart.splice(idx, 1);
  }
  saveCartToStorage(storeState.cart);
  renderStoreCart();
}

function clearStoreCart() {
  storeState.cart = [];
  saveCartToStorage(storeState.cart);
  renderStoreCart();
}

function buildMultiItemOrderText(items) {
  let totalUsdt = 0;
  let totalVes = 0;
  const lines = ["Hola PSDGames.lat, quiero hacer este pedido:"];

  items.forEach((entry) => {
    const unitUsdt = Number(entry.price_usdt || 0);
    const qty = Math.max(1, parseInt(entry.qty || 1, 10));
    const subUsdt = Number((unitUsdt * qty).toFixed(2));
    const subVes = calcVesRounded(subUsdt);
    totalUsdt += subUsdt;
    totalVes += subVes;
    lines.push(`• ${entry.name} x${qty} — ${formatUsdt(subUsdt)} USDT (${subVes.toLocaleString("en-US")} Bs.)`);
  });

  totalUsdt = Number(totalUsdt.toFixed(2));
  lines.push(`💵 Total USDT: ${formatUsdt(totalUsdt)} USDT`);
  lines.push(`🇻🇪 Total Bs.: ${totalVes.toLocaleString("en-US")} Bs.`);
  lines.push(`💱 Tasa aplicada: ${formatRate(storeState.rate)} Bs./USDT`);
  return lines.join("\n");
}

function renderStoreCart() {
  const panel = document.getElementById("storeCartPanel");
  const listEl = document.getElementById("storeCartItems");
  const countEl = document.getElementById("storeCartCount");
  const totalUsdtEl = document.getElementById("storeCartTotalUsdt");
  const totalVesEl = document.getElementById("storeCartTotalVes");
  const waBtn = document.getElementById("storeCartWaBtn");
  const copyBtn = document.getElementById("storeCartCopyBtn");

  if (!panel || !listEl) return;

  const totalUnits = storeState.cart.reduce((acc, item) => acc + (parseInt(item.qty || 1, 10) || 1), 0);
  if (countEl) countEl.textContent = `${totalUnits} ${totalUnits === 1 ? "artículo" : "artículos"}`;

  if (!storeState.cart.length) {
    panel.classList.add("hidden");
    listEl.innerHTML = "";
    return;
  }

  panel.classList.remove("hidden");
  let totalUsdt = 0;
  let totalVes = 0;

  listEl.innerHTML = storeState.cart
    .map((entry) => {
      const unitUsdt = Number(entry.price_usdt || 0);
      const qty = Math.max(1, parseInt(entry.qty || 1, 10));
      const subUsdt = Number((unitUsdt * qty).toFixed(2));
      const subVes = calcVesRounded(subUsdt);
      totalUsdt += subUsdt;
      totalVes += subVes;

      return `
        <div class="store-cart-row">
          <div class="store-cart-meta">
            <strong>${entry.name}</strong>
            <span>${formatUsdt(subUsdt)} USDT · ${subVes.toLocaleString("en-US")} Bs.</span>
          </div>
          <div class="store-cart-actions">
            <button type="button" class="qty-mini-btn" onclick="updateStoreCartQty('${entry.id}', -1)" aria-label="Restar">-</button>
            <span class="store-cart-qty">${qty}</span>
            <button type="button" class="qty-mini-btn" onclick="updateStoreCartQty('${entry.id}', 1)" aria-label="Sumar">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  totalUsdt = Number(totalUsdt.toFixed(2));
  if (totalUsdtEl) totalUsdtEl.textContent = `${formatUsdt(totalUsdt)} USDT`;
  if (totalVesEl) totalVesEl.textContent = `${totalVes.toLocaleString("en-US")} Bs.`;

  const msg = buildMultiItemOrderText(storeState.cart);
  if (waBtn) {
    const cleanPhone = String(STORE_CONFIG.whatsappNumber || "").replace(/\D/g, "");
    waBtn.href = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  if (copyBtn) {
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(msg);
        const prev = copyBtn.textContent;
        copyBtn.textContent = "Copiado ✓";
        setTimeout(() => { copyBtn.textContent = prev; }, 1500);
      } catch (_) {}
    };
  }
}

function renderRateBar() {
  const rateBadge = document.getElementById("rateBadge");
  const rateMeta = document.getElementById("rateMeta");
  if (rateBadge) {
    rateBadge.textContent = `${formatRate(storeState.rate)} Bs.`;
  }
  if (rateMeta) {
    const pct = Math.round(Number(storeState.recargoPct || 0) * 10000) / 100;
    rateMeta.textContent = `Recargo ${pct}% • Sincronizado en vivo`;
  }
}

function renderProducts() {
  const grid = document.getElementById("storeGrid");
  if (!grid) return;

  const visible = storeState.products.filter((item) => {
    const isSoon = Boolean(item.coming_soon || item.proximamente);
    if (isSoon) return false;
    if (storeState.filter === "all") return true;
    return detectPlatform(item) === storeState.filter;
  });

  if (!visible.length) {
    grid.innerHTML = `<div class="status-msg">No hay tarjetas disponibles para este filtro.</div>`;
    return;
  }

  grid.innerHTML = visible
    .map((item, idx) => {
      const platform = detectPlatform(item);
      const platformBadge = getPlatformBadgeLabel(item, platform);
      const priceUsdt = getProductPriceUsdt(item);
      const priceVesFormatted = formatVes(priceUsdt);
      const encodedId = encodeURIComponent(String(item.id || `${platform}-${idx}`));
      const isOutOfStock = item.active === false;

      return `
        <article class="product-card${isOutOfStock ? " out-of-stock" : ""}" data-platform="${platform}">
          <div class="product-cover">
            <img src="${getProductImage(item)}" alt="${getProductTitle(item)}" loading="lazy" />
            <span class="platform-chip ${platform}">${platformBadge}</span>
            <span class="denom-pill">${isOutOfStock ? "AGOTADO" : getDenomLabel(item)}</span>
          </div>
          <div class="product-body">
            <h3>${getProductTitle(item)}</h3>
            <p class="product-desc">${getProductDesc(item)}</p>
            <div class="price-row">
              <span class="price-usdt">${formatUsdt(priceUsdt)} USDT</span>
              <span class="price-ves">${priceVesFormatted} Bs.</span>
            </div>
            <div class="card-actions">
              <button type="button" class="btn btn-order" ${isOutOfStock ? "disabled" : `onclick="addItemToStoreCart('${encodedId}', 1)"`}>
                ${isOutOfStock ? "Agotado" : "+ Agregar"}
              </button>
              <button type="button" class="btn btn-payments" ${isOutOfStock ? "disabled" : `onclick="openOrderModal('${encodedId}')"`}>
                ${isOutOfStock ? "Sin stock" : "Pedido rápido"}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function buildOrderText(product, qty) {
  const title = getProductTitle(product);
  const unitUsdt = getProductPriceUsdt(product);
  const totalUsdt = unitUsdt * qty;
  const totalVesFormatted = formatVes(totalUsdt);

  return [
    "Hola PSDGames.lat, quiero hacer un pedido:",
    `• Producto: ${title}`,
    `• Cantidad: ${qty}`,
    `• Total USDT: ${formatUsdt(totalUsdt)} USDT`,
    `• Total Bs.: ${totalVesFormatted} Bs.`
  ].join("\n");
}

function refreshOrderModal() {
  if (!storeState.selectedProduct) return;
  const qtyInput = document.getElementById("orderQtyInput");
  const summaryBox = document.getElementById("orderSummaryBox");
  const waBtn = document.getElementById("waOrderBtn");
  const igBtn = document.getElementById("igOrderBtn");

  const qty = Math.max(1, parseInt(qtyInput ? qtyInput.value : "1", 10) || 1);
  if (qtyInput && String(qtyInput.value) !== String(qty)) {
    qtyInput.value = String(qty);
  }

  const title = getProductTitle(storeState.selectedProduct);
  const unitUsdt = getProductPriceUsdt(storeState.selectedProduct);
  const totalUsdt = unitUsdt * qty;
  const totalVesFormatted = formatVes(totalUsdt);
  const message = buildOrderText(storeState.selectedProduct, qty);

  if (summaryBox) {
    summaryBox.innerHTML = `
      <div><strong>Producto:</strong> ${title}</div>
      <div><strong>Cantidad:</strong> ${qty}</div>
      <div><strong>Tasa aplicada:</strong> ${formatRate(storeState.rate)} Bs./USDT</div>
      <div><strong>Total en USDT:</strong> ${formatUsdt(totalUsdt)} USDT</div>
      <div><strong>Total en Bs.:</strong> <span class="highlight">${totalVesFormatted} Bs.</span></div>
    `;
  }

  if (waBtn) {
    const cleanPhone = String(STORE_CONFIG.whatsappNumber || "").replace(/\D/g, "");
    waBtn.href = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  if (igBtn) {
    const cleanIg = String(STORE_CONFIG.instagramHandle || "").replace(/^@/, "").trim();
    igBtn.href = cleanIg ? `https://ig.me/m/${cleanIg}` : "https://www.instagram.com/";
  }
}

function openOrderModal(encodedId) {
  const product = findProductByEncodedId(encodedId);
  if (!product || product.active === false) return;

  storeState.selectedProduct = product;
  const qtyInput = document.getElementById("orderQtyInput");
  if (qtyInput) qtyInput.value = "1";

  refreshOrderModal();
  const modal = document.getElementById("orderModal");
  if (modal) modal.classList.add("open");
}

function openPaymentsModal(encodedId) {
  const product = findProductByEncodedId(encodedId);
  const body = document.getElementById("paymentsModalBody");
  const modal = document.getElementById("paymentsModal");

  if (body) {
    let productHeader = "";
    if (product) {
      const unitUsdt = getProductPriceUsdt(product);
      productHeader = `
        <div class="summary-box">
          <strong>${getProductTitle(product)}</strong><br />
          Referencia: <strong>${formatUsdt(unitUsdt)} USDT</strong> o <strong>${formatVes(unitUsdt)} Bs.</strong>
        </div>
      `;
    }

    body.innerHTML =
      productHeader +
      STORE_CONFIG.paymentMethods
        .map(
          (m) => `
          <div class="payment-item">
            <h4>${m.title}</h4>
            <p>${m.detail}</p>
          </div>
        `
        )
        .join("");
  }

  if (modal) modal.classList.add("open");
}

function closeModals() {
  document.querySelectorAll(".modal-backdrop.open").forEach((el) => el.classList.remove("open"));
}

async function fetchJsonSafe(urls) {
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

async function syncBackendData() {
  const [cfgData, catData] = await Promise.all([
    fetchJsonSafe(["/config", "/api/config"]),
    fetchJsonSafe(["/catalogo?active_only=false", "/catalogo", "/catalog", "/api/catalogo", "/api/catalog", "/productos"])
  ]);

  if (cfgData && typeof cfgData === "object") {
    const rateVal = cfgData.usdt_ves_rate ?? cfgData.rate ?? cfgData.tasa;
    if (rateVal && Number(rateVal) > 0) {
      storeState.rate = Number(rateVal);
    }
    const recargoVal = cfgData.recargo_pct ?? cfgData.recargo;
    if (recargoVal !== undefined && recargoVal !== null && !Number.isNaN(Number(recargoVal))) {
      storeState.recargoPct = Number(recargoVal);
    }
  }

  if (catData) {
    const rawList = Array.isArray(catData)
      ? catData
      : (catData.items || catData.products || catData.catalog || catData.data || []);

    const validList = Array.isArray(rawList)
      ? rawList.filter((item) => item && (item.id || item.name || item.nombre || item.title))
      : [];

    if (validList.length) {
      storeState.products = validList;
    }
  }

  renderRateBar();
  renderProducts();
  renderStoreCart();
}

function bootStoreUI() {
  renderRateBar();
  renderProducts();
  renderStoreCart();

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      storeState.filter = btn.dataset.filter || "all";
      renderProducts();
    });
  });

  const clearCartBtn = document.getElementById("storeCartClearBtn");
  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", clearStoreCart);
  }

  const qtyInput = document.getElementById("orderQtyInput");
  if (qtyInput) {
    qtyInput.addEventListener("input", refreshOrderModal);
    qtyInput.addEventListener("change", refreshOrderModal);
  }

  const copyBtn = document.getElementById("copyOrderBtn");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      if (!storeState.selectedProduct) return;
      const qtyInputEl = document.getElementById("orderQtyInput");
      const qty = Math.max(1, parseInt(qtyInputEl ? qtyInputEl.value : "1", 10) || 1);
      const text = buildOrderText(storeState.selectedProduct, qty);
      try {
        await navigator.clipboard.writeText(text);
        const oldText = copyBtn.textContent;
        copyBtn.textContent = "Copiado ✓";
        setTimeout(() => { copyBtn.textContent = oldText; }, 1500);
      } catch (_) {}
    });
  }

  const closeOrder = document.getElementById("closeOrderModal");
  const closePayments = document.getElementById("closePaymentsModal");
  if (closeOrder) closeOrder.addEventListener("click", closeModals);
  if (closePayments) closePayments.addEventListener("click", closeModals);

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModals();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModals();
  });

  syncBackendData();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootStoreUI);
} else {
  bootStoreUI();
}

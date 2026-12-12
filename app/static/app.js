const psdQuoteState = {
  products: [],
  filtered: [],
};

const psdQuoteEls = {
  platformFilter: document.getElementById("platformFilter"),
  regionFilter: document.getElementById("regionFilter"),
  searchInput: document.getElementById("searchInput"),
  productSelect: document.getElementById("productSelect"),
  qtyInput: document.getElementById("qtyInput"),
  quoteBtn: document.getElementById("quoteBtn"),
  statusMsg: document.getElementById("statusMsg"),
  quoteBox: document.getElementById("quoteBox"),
  quoteBadge: document.getElementById("quoteBadge"),
  quoteTitle: document.getElementById("quoteTitle"),
  totalUsdt: document.getElementById("totalUsdt"),
  totalVes: document.getElementById("totalVes"),
  quoteDetails: document.getElementById("quoteDetails"),
  clientMsg: document.getElementById("clientMsg"),
  copyBtn: document.getElementById("copyBtn"),
};

function setQuoteStatus(text, isError = false) {
  if (!psdQuoteEls.statusMsg) return;
  psdQuoteEls.statusMsg.textContent = text;
  psdQuoteEls.statusMsg.style.color = isError ? "#fca5a5" : "";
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
    const unitUsdt = p.precio_venta_usdt ?? p.price_usdt ?? "";
    opt.textContent = `${p.name || p.id} (${p.platform || ""} ${p.region || ""}) — ${unitUsdt} USDT`.replace(/\s+\(\s*\)/, "");
    psdQuoteEls.productSelect.appendChild(opt);
  });

  setQuoteStatus(`${psdQuoteState.filtered.length} artículo(s) disponible(s). Selecciona y presiona Cotizar.`);
}

async function loadQuoteCatalog() {
  if (!psdQuoteEls.productSelect) return;
  try {
    setQuoteStatus("Cargando catálogo...");
    const res = await fetch("/catalogo?active_only=true", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    psdQuoteState.products = Array.isArray(data) ? data : (data.items || data.products || []);
    populateQuoteFilters(psdQuoteState.products);
    applyQuoteFilters();

    const params = new URLSearchParams(window.location.search);
    const preselected = params.get("product");
    if (preselected && psdQuoteState.products.some((p) => p.id === preselected)) {
      psdQuoteEls.productSelect.value = preselected;
      await handleQuoteCalc();
    }
  } catch (err) {
    setQuoteStatus(`Error cargando el catálogo: ${err.message}`, true);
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

  try {
    setQuoteStatus("Calculando cotización...");
    const res = await fetch(
      `/cotizacion/${encodeURIComponent(productId)}?cantidad=${encodeURIComponent(qty)}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || `HTTP ${res.status}`);
    }

    const name = data.product_name || productId;
    const platform = data.platform || "DIGITAL";
    const region = data.region || "";
    const subtotalUsdt = data.subtotal_usdt ?? data.precio_venta_usdt;
    const totalVesRound = data.subtotal_ves_redondeado ?? data.precio_venta_ves_redondeado;
    const totalVesExact = data.subtotal_ves_exacto ?? data.precio_venta_ves_exacto;
    const rate = data.tasa_usdt_ves;
    const recargoPct = data.recargo_pct != null ? `${(Number(data.recargo_pct) * 100).toFixed(2)}%` : "—";

    if (psdQuoteEls.quoteBadge) psdQuoteEls.quoteBadge.textContent = [platform, region].filter(Boolean).join(" • ");
    if (psdQuoteEls.quoteTitle) psdQuoteEls.quoteTitle.textContent = `${name} (x${qty})`;
    if (psdQuoteEls.totalUsdt) psdQuoteEls.totalUsdt.textContent = `${subtotalUsdt} USDT`;
    if (psdQuoteEls.totalVes) psdQuoteEls.totalVes.textContent = `${totalVesRound} Bs.`;

    if (psdQuoteEls.quoteDetails) {
      psdQuoteEls.quoteDetails.innerHTML = [
        `Tasa USDT/VES: <strong>${rate}</strong>`,
        `Recargo P2P: <strong>${recargoPct}</strong>`,
        totalVesExact != null ? `Exacto Bs.: <strong>${totalVesExact}</strong>` : "",
      ]
        .filter(Boolean)
        .join(" · ");
    }

    if (psdQuoteEls.clientMsg) {
      psdQuoteEls.clientMsg.value =
        `📦 ${name}${region ? ` (${region})` : ""} — Cantidad: ${qty}
` +
        `💵 Total: ${subtotalUsdt} USDT
` +
        `🇻🇪 Total en Bs.: ${totalVesRound} Bs.
` +
        `💱 Tasa referencial: ${rate} Bs./USDT`;
    }

    if (psdQuoteEls.quoteBox) psdQuoteEls.quoteBox.classList.remove("hidden");
    setQuoteStatus("Cotización actualizada.");
  } catch (err) {
    setQuoteStatus(`Error al cotizar: ${err.message}`, true);
  }
}

async function handleQuoteCopy() {
  if (!psdQuoteEls.clientMsg || !psdQuoteEls.copyBtn) return;
  const text = psdQuoteEls.clientMsg.value;
  if (!text) return;
  await navigator.clipboard.writeText(text);
  const prev = psdQuoteEls.copyBtn.textContent;
  psdQuoteEls.copyBtn.textContent = "¡Copiado!";
  setTimeout(() => {
    psdQuoteEls.copyBtn.textContent = prev;
  }, 1500);
}

if (psdQuoteEls.platformFilter) psdQuoteEls.platformFilter.addEventListener("change", applyQuoteFilters);
if (psdQuoteEls.regionFilter) psdQuoteEls.regionFilter.addEventListener("change", applyQuoteFilters);
if (psdQuoteEls.searchInput) psdQuoteEls.searchInput.addEventListener("input", applyQuoteFilters);
if (psdQuoteEls.quoteBtn) psdQuoteEls.quoteBtn.addEventListener("click", handleQuoteCalc);
if (psdQuoteEls.copyBtn) psdQuoteEls.copyBtn.addEventListener("click", handleQuoteCopy);

if (psdQuoteEls.productSelect) {
  loadQuoteCatalog();
}

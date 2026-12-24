// PSDMarket Media Uploader — soporta cámara/galería en móvil, drag&drop en laptop y URLs manuales
(function () {
  const MAX_FILES = 6;
  const MAX_BYTES = 5 * 1024 * 1024;

  function collectManualUrls(textarea) {
    if (!textarea || !textarea.value) return [];
    return textarea.value
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s));
  }

  function renderPreviews(container, urls, onRemove) {
    if (!container) return;
    container.innerHTML = "";
    urls.forEach((url, idx) => {
      const card = document.createElement("div");
      card.className = "preview-item";
      const img = document.createElement("img");
      img.src = url;
      img.alt = `Vista previa ${idx + 1}`;
      img.loading = "lazy";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preview-remove";
      btn.textContent = "×";
      btn.title = "Quitar imagen";
      btn.addEventListener("click", () => onRemove(idx));
      card.append(img, btn);
      container.appendChild(card);
    });
  }

  async function uploadFilesToServer(files, uploadEndpoint) {
    const uploadedUrls = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > MAX_BYTES) {
        throw new Error(`"${file.name}" supera el límite de 5 MB.`);
      }
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(uploadEndpoint, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "Error subiendo imagen");
        throw new Error(errText || "Error subiendo imagen");
      }
      const data = await res.json();
      if (data.url) uploadedUrls.push(data.url);
    }
    return uploadedUrls;
  }

  window.initPSDMarketUploader = function initPSDMarketUploader(opts = {}) {
    const dropzone = document.getElementById(opts.dropzoneId || "psd-dropzone");
    const fileInput = document.getElementById(opts.fileInputId || "psd-file-input");
    const urlTextarea = document.getElementById(opts.urlTextareaId || "psd-image-urls");
    const previewGrid = document.getElementById(opts.previewGridId || "psd-preview-grid");
    const statusEl = document.getElementById(opts.statusId || "psd-upload-status");
    const uploadEndpoint = opts.uploadEndpoint || "/api/market/uploads";

    let uploadedUrls = [];

    const syncPreviews = () => {
      const manual = collectManualUrls(urlTextarea);
      const merged = [...uploadedUrls, ...manual].slice(0, MAX_FILES);
      renderPreviews(previewGrid, merged, (idx) => {
        if (idx < uploadedUrls.length) {
          uploadedUrls.splice(idx, 1);
        } else if (urlTextarea) {
          const manualIdx = idx - uploadedUrls.length;
          const nextManual = manual.filter((_, i) => i !== manualIdx);
          urlTextarea.value = nextManual.join("\n");
        }
        syncPreviews();
      });
    };

    const handleFiles = async (fileList) => {
      const incoming = Array.from(fileList || []);
      if (!incoming.length) return;
      const slotsLeft = MAX_FILES - uploadedUrls.length;
      if (slotsLeft <= 0) {
        if (statusEl) statusEl.textContent = `Máximo ${MAX_FILES} imágenes por publicación.`;
        return;
      }
      const batch = incoming.slice(0, slotsLeft);
      try {
        if (statusEl) statusEl.textContent = `Subiendo ${batch.length} imagen(es)...`;
        const urls = await uploadFilesToServer(batch, uploadEndpoint);
        uploadedUrls = [...uploadedUrls, ...urls].slice(0, MAX_FILES);
        if (statusEl) statusEl.textContent = `${uploadedUrls.length} imagen(es) lista(s).`;
        syncPreviews();
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message || "No se pudieron subir las fotos.";
      }
    };

    if (dropzone && fileInput) {
      dropzone.addEventListener("click", () => fileInput.click());
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        handleFiles(e.dataTransfer.files);
      });
      fileInput.addEventListener("change", (e) => handleFiles(e.target.files));
    }

    if (urlTextarea) {
      urlTextarea.addEventListener("input", syncPreviews);
    }

    syncPreviews();

    return {
      getImageUrls: () => {
        const manual = collectManualUrls(urlTextarea);
        return [...uploadedUrls, ...manual].slice(0, MAX_FILES);
      },
      reset: () => {
        uploadedUrls = [];
        if (urlTextarea) urlTextarea.value = "";
        if (statusEl) statusEl.textContent = "";
        syncPreviews();
      },
    };
  };
})();

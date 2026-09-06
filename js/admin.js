/* =========================================================
   NUEVO DESTINO VIAJES — js/admin.js
   CRUD de paquetes con Firestore + subida de archivos a Storage.
   Requiere firebase-config.js cargado antes.
   ========================================================= */

/* ---- MODO MOCK: probar sin Firebase conectado -----------
   Poné esto en true para trabajar con datos en memoria
   (no toca Firestore ni Storage para nada). Cuando quieras
   volver a la base real, poné MOCK_MODE = false. --------- */
const MOCK_MODE = false;

let _mockPaquetes = [];   // acá viven los paquetes mientras estás en modo mock
let _mockIdCounter = 1;

/* ---- Auth del panel ------------------------------------- */
auth.onAuthStateChanged((user) => {
  if (!user) {
    window.location.href = "agencia.html";
  } else {
    document.getElementById("adm-username-display").textContent =
      user.email || "Administrador";
    initPanel();
  }
});

document.getElementById("logoutBtn")?.addEventListener("click", async () => {
  await auth.signOut();
  window.location.href = "agencia.html";
});

/* ---- Iniciar el panel ----------------------------------- */
function initPanel() {
  escucharPaquetes();
  initModal();
  initFormulario();
  initPreviews();
}

/* ---- Escuchar cambios en Firestore en tiempo real ------- */
function escucharPaquetes() {
  if (MOCK_MODE) {
    renderizarTabla(_mockPaquetes);
    actualizarStats(_mockPaquetes);
    return;
  }
  PAQUETES_COL.orderBy("createdAt", "desc").onSnapshot(
    (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ firestoreId: doc.id, ...doc.data() }));
      renderizarTabla(lista);
      actualizarStats(lista);
    },
    (err) => console.error("Error Firestore:", err)
  );
}

/* ---- Stats ---------------------------------------------- */
function actualizarStats(lista) {
  const activos = lista.filter(p => p.estado === "activo").length;
  setText("statTotal",         activos);
  setText("statInternacional", lista.filter(p => p.categoria === "internacional").length);
  setText("statNacional",      lista.filter(p => p.categoria === "nacional").length);
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

/* ---- Renderizar tabla ----------------------------------- */
function renderizarTabla(lista) {
  const body = document.getElementById("packagesBody");
  if (!body) return;

  if (lista.length === 0) {
    body.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--gray-500)">
      Sin paquetes todavía. Creá el primero con el botón de arriba.
    </td></tr>`;
    return;
  }

  body.innerHTML = lista.map(pkg => `
    <tr>
      <td class="adm-table__name">
        ${obtenerUrlImagen(pkg.imagenUrl) ? `<img src="${escHtml(obtenerUrlImagen(pkg.imagenUrl))}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;margin-right:8px;vertical-align:middle;">` : ""}
        ${escHtml(pkg.nombre)}
      </td>
      <td><span class="adm-cat-badge adm-cat-badge--${pkg.categoria}">${pkg.categoria}</span></td>
      <td>${escHtml(pkg.duracion || "—")}</td>
      <td class="adm-table__price">${escHtml(pkg.precio)}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="adm-status adm-status--${pkg.estado}">${pkg.estado === "activo" ? "Activo" : "Inactivo"}</span>
          ${obtenerUrlImagen(pkg.imagenUrl) ? `<span class="adm-file-badge">📷</span>` : ""}
        </div>
      </td>
      <td>
        <div class="adm-table__actions">
          <button class="adm-icon-btn" onclick="editarPaquete('${pkg.firestoreId}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="adm-icon-btn adm-icon-btn--delete" onclick="eliminarPaquete('${pkg.firestoreId}', '${escHtml(pkg.nombre)}')" title="Eliminar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
              <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
            </svg>
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

/* ---- Subir archivo a Firebase Storage ------------------- */
async function subirArchivo(archivo, ruta) {
  if (!archivo) return null;
  if (MOCK_MODE) {
    return URL.createObjectURL(archivo);
  }
  const { error } = await supabaseClient.storage
    .from(SUPABASE_BUCKET)
    .upload(ruta, archivo, { contentType: "image/webp", upsert: true });
  if (error) throw error;

  const { data } = supabaseClient.storage.from(SUPABASE_BUCKET).getPublicUrl(ruta);
  return data.publicUrl;
}

function convertirAWebP(archivo, calidad = 0.86) {
  return new Promise((resolve, reject) => {
    const imagen = new Image();
    const url = URL.createObjectURL(archivo);

    imagen.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = imagen.naturalWidth;
      canvas.height = imagen.naturalHeight;
      canvas.getContext("2d").drawImage(imagen, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo convertir la imagen a WebP."));
      }, "image/webp", calidad);
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("El archivo seleccionado no es una imagen válida."));
    };
    imagen.src = url;
  });
}

/* ---- Guardar paquete (crear o actualizar) --------------- */
async function guardarPaquete(e) {
  e.preventDefault();

  const firestoreId = document.getElementById("pkgFirestoreId").value.trim();
  const nombre      = document.getElementById("pkgNombre").value.trim();
  const categoria   = document.getElementById("pkgCategoria").value;
  const precio      = document.getElementById("pkgPrecio").value.trim();

  if (!nombre || !categoria || !precio) {
    mostrarToast("Completá los campos obligatorios (*).", "error");
    return;
  }

  // Cambiar texto del botón mientras guarda
  const submitLabel = document.getElementById("submitLabel");
  const textoOriginal = submitLabel.textContent;
  submitLabel.textContent = "Guardando...";

  try {
    const archivoImagen = document.getElementById("pkgImagen").files[0];

    // ID temporal para la ruta en Storage
    const idStorage = firestoreId || `temp_${Date.now()}`;

    // Subir la imagen si se seleccionó un archivo
    let imagenUrl = null;
    if (archivoImagen) {
      submitLabel.textContent = "Subiendo imagen...";
      const imagenWebP = await convertirAWebP(archivoImagen);
      imagenUrl = await subirArchivo(imagenWebP, `paquetes/${idStorage}/imagen.webp`);
    }

    // Armar objeto con los datos (solo incluir imagenUrl si hay una nueva)
    const datos = {
      nombre,
      categoria,
      duracion:    document.getElementById("pkgDuracion").value.trim(),
      precio,
      personas:    document.getElementById("pkgPersonas").value.trim(),
      descripcion: document.getElementById("pkgDesc").value.trim(),
      incluye:     document.getElementById("pkgIncluye").value.trim(),
      fechasSalida: obtenerFechasSalida(),
      estado:      document.getElementById("pkgEstado").value,
      updatedAt:   MOCK_MODE ? new Date() : firebase.firestore.FieldValue.serverTimestamp(),
    };

    if (imagenUrl) datos.imagenUrl = imagenUrl;

    if (MOCK_MODE) {
      if (firestoreId) {
        // Actualizar paquete existente en la lista mock
        const idx = _mockPaquetes.findIndex(p => p.firestoreId === firestoreId);
        if (idx !== -1) _mockPaquetes[idx] = { ..._mockPaquetes[idx], ...datos };
        mostrarToast("Paquete actualizado ✓ (mock)");
      } else {
        // Crear paquete nuevo en la lista mock
        _mockPaquetes.unshift({
          firestoreId: `mock_${_mockIdCounter++}`,
          ...datos,
          createdAt: new Date(),
        });
        mostrarToast("Paquete creado ✓ (mock)");
      }
      renderizarTabla(_mockPaquetes);
      actualizarStats(_mockPaquetes);
    } else if (firestoreId) {
      // Actualizar paquete existente
      await PAQUETES_COL.doc(firestoreId).update(datos);
      mostrarToast("Paquete actualizado ✓");
    } else {
      // Crear paquete nuevo
      await PAQUETES_COL.add({
        ...datos,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      mostrarToast("Paquete creado ✓");
    }

    cerrarModal();

  } catch (err) {
    console.error("Error al guardar:", err);
    const codigo = err?.code || "";
    const mensaje = codigo === "permission-denied"
      ? "Firestore rechazó el guardado. Revisá el acceso del administrador."
      : codigo.startsWith("storage/") || err?.statusCode === "403"
        ? "Supabase rechazó la subida. Revisá la política INSERT del bucket."
        : `Error al guardar: ${err?.message || "intentá de nuevo"}`;
    mostrarToast(mensaje, "error");
    submitLabel.textContent = textoOriginal;
  }
}

/* ---- Editar paquete ------------------------------------- */
window.editarPaquete = async function(firestoreId) {
  try {
    let pkg;
    if (MOCK_MODE) {
      pkg = _mockPaquetes.find(p => p.firestoreId === firestoreId);
      if (!pkg) return;
    } else {
      const doc = await PAQUETES_COL.doc(firestoreId).get();
      if (!doc.exists) return;
      pkg = doc.data();
    }

    document.getElementById("pkgFirestoreId").value = firestoreId;
    document.getElementById("pkgNombre").value      = pkg.nombre       || "";
    document.getElementById("pkgCategoria").value   = pkg.categoria    || "";
    document.getElementById("pkgDuracion").value    = pkg.duracion     || "";
    document.getElementById("pkgPrecio").value      = pkg.precio       || "";
    document.getElementById("pkgPersonas").value    = pkg.personas     || "";
    document.getElementById("pkgDesc").value        = pkg.descripcion  || "";
    document.getElementById("pkgIncluye").value     = pkg.incluye      || "";
    document.getElementById("pkgEstado").value      = pkg.estado       || "activo";
    renderizarFechasSalida(pkg.fechasSalida || (pkg.fechaSalida ? [pkg.fechaSalida] : []));

    // Mostrar preview de la imagen existente
    mostrarPreviewUrl("previewImagen", pkg.imagenUrl, "imagen");

    abrirModal("Editar paquete", "Actualizar");
  } catch (err) {
    console.error("Error al cargar paquete:", err);
    mostrarToast("Error al cargar el paquete.", "error");
  }
};

/* ---- Eliminar paquete ----------------------------------- */
window.eliminarPaquete = async function(firestoreId, nombre) {
  if (!confirm(`¿Eliminar "${nombre}"? Esta acción no se puede deshacer.`)) return;
  try {
    if (MOCK_MODE) {
      _mockPaquetes = _mockPaquetes.filter(p => p.firestoreId !== firestoreId);
      renderizarTabla(_mockPaquetes);
      actualizarStats(_mockPaquetes);
      mostrarToast("Paquete eliminado. (mock)");
      return;
    }
    await PAQUETES_COL.doc(firestoreId).delete();
    mostrarToast("Paquete eliminado.");
  } catch (err) {
    console.error("Error al eliminar:", err);
    mostrarToast("Error al eliminar el paquete.", "error");
  }
};

/* ---- Preview de archivos seleccionados ------------------ */
function initPreviews() {
  configurarPreview("pkgImagen", "previewImagen", "imagen");
  document.getElementById("addFechaSalida")?.addEventListener("click", agregarFechaSalida);
}

function configurarPreview(inputId, previewId, tipo) {
  const input = document.getElementById(inputId);
  if (!input) return;

  // Actualizar label con el nombre del archivo
  input.addEventListener("change", () => {
    const archivo = input.files[0];
    if (!archivo) return;

    const label = input.nextElementSibling;
    if (label) label.textContent = archivo.name;

    const preview = document.getElementById(previewId);
    if (!preview) return;

    const url = URL.createObjectURL(archivo);
    preview.innerHTML = `<img src="${url}" alt="Vista previa de la imagen" class="adm-file-preview__img">`;
  });
}

function agregarFechaSalida() {
  const input = document.getElementById("pkgFechaSalida");
  if (!input.value) return;
  const fechas = obtenerFechasSalida();
  if (!fechas.includes(input.value)) fechas.push(input.value);
  renderizarFechasSalida(fechas.sort());
  input.value = "";
}

function obtenerFechasSalida() {
  return [...document.querySelectorAll("#pkgFechasList [data-fecha]")]
    .map((elemento) => elemento.dataset.fecha);
}

function renderizarFechasSalida(fechas) {
  const lista = document.getElementById("pkgFechasList");
  if (!lista) return;
  lista.innerHTML = fechas.map((fecha) => `
    <span class="adm-date-chip" data-fecha="${escHtml(fecha)}">
      ${formatearFecha(fecha)}
      <button type="button" aria-label="Quitar fecha ${formatearFecha(fecha)}">&times;</button>
    </span>
  `).join("");
  lista.querySelectorAll("button").forEach((boton) => {
    boton.addEventListener("click", () => {
      boton.closest("[data-fecha]")?.remove();
    });
  });
}

function formatearFecha(fecha) {
  const partes = String(fecha).split("-");
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
}

function mostrarPreviewUrl(previewId, url, tipo) {
  const preview = document.getElementById(previewId);
  if (!preview || !url) return;

  const urlSegura = obtenerUrlImagen(url);
  if (!urlSegura) return;
  preview.innerHTML = `<img src="${escHtml(urlSegura)}" alt="Vista previa de la imagen" class="adm-file-preview__img">
    <a href="${escHtml(urlSegura)}" target="_blank" rel="noopener" style="font-size:12px;display:block;margin-top:4px;color:var(--gray-500)">Ver archivo actual</a>`;
}

/* ---- Modal ---------------------------------------------- */
function initModal() {
  document.getElementById("newPackageBtn")?.addEventListener("click", () => {
    document.getElementById("packageForm").reset();
    document.getElementById("pkgFirestoreId").value = "";
    limpiarPreviews();
    abrirModal("Nuevo paquete", "Guardar paquete");
  });

  document.getElementById("modalClose")?.addEventListener("click",     cerrarModal);
  document.getElementById("packageBackdrop")?.addEventListener("click", cerrarModal);
  document.getElementById("cancelPackage")?.addEventListener("click",   cerrarModal);

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !document.getElementById("packageModal").hidden) cerrarModal();
  });
}

function abrirModal(titulo, textoSubmit) {
  document.getElementById("modalTitle").textContent  = titulo;
  document.getElementById("submitLabel").textContent = textoSubmit;
  document.getElementById("packageModal").hidden     = false;
  document.body.style.overflow = "hidden";
  document.getElementById("pkgNombre").focus();
}

function cerrarModal() {
  document.getElementById("packageModal").hidden = true;
  document.body.style.overflow = "";
  document.getElementById("packageForm").reset();
  document.getElementById("pkgFirestoreId").value = "";
  limpiarPreviews();
}

function limpiarPreviews() {
  const el = document.getElementById("previewImagen");
  if (el) el.innerHTML = "";

  const fechas = document.getElementById("pkgFechasList");
  if (fechas) fechas.innerHTML = "";

  const wrap = document.getElementById("wrapImagen");
  if (wrap) {
    const label = wrap.querySelector(".adm-file-label");
    if (label) label.textContent = label.parentElement.querySelector("input")?.dataset.label || "Seleccionar imagen";
  }
}

function initFormulario() {
  document.getElementById("packageForm")?.addEventListener("submit", guardarPaquete);
}

/* ---- Toast ---------------------------------------------- */
function mostrarToast(msg, tipo = "success") {
  const existente = document.querySelector(".adm-toast");
  if (existente) existente.remove();

  const toast = document.createElement("div");
  toast.className = `adm-toast adm-toast--${tipo}`;
  toast.textContent = msg;
  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("is-visible"));
  setTimeout(() => {
    toast.classList.remove("is-visible");
    setTimeout(() => toast.remove(), 400);
  }, 3200);
}

/* ---- Helper --------------------------------------------- */
function escHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function obtenerUrlImagen(url = "") {
  return /^https?:\/\//i.test(String(url)) ? String(url) : "";
}

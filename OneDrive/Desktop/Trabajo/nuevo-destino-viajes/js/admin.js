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

let _mockPaquetes = [
  { firestoreId: "mock_1", nombre: "Bariloche Clásico", categoria: "nacional", duracion: "7 días", precio: "$850.000", estado: "activo", createdAt: new Date() },
  { firestoreId: "mock_2", nombre: "Playas de Brasil", categoria: "internacional", duracion: "6 días", precio: "USD 900", estado: "activo", createdAt: new Date() }
];   // acá viven los paquetes mientras estás en modo mock
let _mockIdCounter = 3;

let _mockTemas = [];
let _mockTemaIdCounter = 1;

let _mockAmbientaciones = [];
let _mockAmbientacionIdCounter = 1;

// El juego es un único documento ("principal"), no una lista
let _mockJuego = {
  questions: [
    {
      question: "¿Qué paisaje te gustaría ver al despertar?",
      answers: [
        { text: "Montañas y aire fresco", category: "montana", packageId: "" },
        { text: "Mar y playa", category: "playa", packageId: "" },
        { text: "Calles llenas de historia", category: "ciudad", packageId: "" },
        { text: "Naturaleza y aventura", category: "aventura", packageId: "" }
      ]
    },
    {
      question: "¿Cómo preferís viajar?",
      answers: [
        { text: "Buscando nuevos desafíos", category: "montana", packageId: "" },
        { text: "A mi ritmo", category: "playa", packageId: "" },
        { text: "Con todo organizado", category: "ciudad", packageId: "" },
        { text: "En grupo y compartiendo", category: "aventura", packageId: "" }
      ]
    },
    {
      question: "¿Qué plan elegirías?",
      answers: [
        { text: "Una caminata entre paisajes", category: "montana", packageId: "" },
        { text: "Un día de playa", category: "playa", packageId: "" },
        { text: "Un recorrido cultural", category: "ciudad", packageId: "" },
        { text: "Una excursión diferente", category: "aventura", packageId: "" }
      ]
    },
    {
      question: "¿Qué necesitás de tu próximo viaje?",
      answers: [
        { text: "Respirar tranquilidad", category: "montana", packageId: "" },
        { text: "Desconectar", category: "playa", packageId: "" },
        { text: "Conocer algo nuevo", category: "ciudad", packageId: "" },
        { text: "Sentir adrenalina", category: "aventura", packageId: "" }
      ]
    }
  ]
};

const CATEGORIAS_JUEGO = [
  { value: "montana",  label: "🏔️ Montaña"  },
  { value: "playa",    label: "🏖️ Playa"    },
  { value: "ciudad",   label: "🏙️ Ciudad"   },
  { value: "aventura", label: "🏕️ Aventura" }
];

let _paquetesCache = []; // se completa con los paquetes reales (o mock) al escuchar Firestore

const AMBIENTACION_LABELS = {
  navidad: "🎄 Navidad", verano: "☀️ Verano", otono: "🍂 Otoño",
  invierno: "❄️ Invierno", primavera: "🌸 Primavera"
};

let _juegoQuestions = [];

/* ---- Auth: requiere login para poder escribir en Firestore ---- */
auth.onAuthStateChanged((user) => {
  if (!user) {
    window.location.href = "agencia.html";
  } else {
    document.getElementById("adm-username-display").textContent =
      user.email || "Administrador";
    initPanel();
  }
});

/* ---- Iniciar el panel ----------------------------------- */
function initPanel() {
  initTabs();
  escucharPaquetes();
  initModal();
  initFormulario();
  initPreviews();

  initTemas();
  initAmbientaciones();
  initJuego();
}

/* ---- Navegación por pestañas del sidebar ----------------- */
function initTabs() {
  document.querySelectorAll(".adm-nav__item[data-section]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const seccion = link.dataset.section;

      document.querySelectorAll(".adm-nav__item[data-section]").forEach((el) => el.classList.remove("is-active"));
      link.classList.add("is-active");

      document.querySelectorAll(".adm-section").forEach((panel) => {
        panel.hidden = panel.dataset.sectionPanel !== seccion;
      });
    });
  });
}

/* ---- Cache de paquetes para los selects (temas / juego) -- */
function poblarSelectsPaquetes() {
  const selects = [document.getElementById("temaPackageId"), ...document.querySelectorAll(".jg-respuesta__pkg")];
  selects.forEach((select) => {
    if (!select) return;
    const valorActual = select.value;
    const opciones = _paquetesCache
      .map((p) => `<option value="${p.firestoreId}">${escHtml(p.nombre)}</option>`)
      .join("");
    const placeholder = select.id === "temaPackageId"
      ? `<option value="">Seleccioná un paquete...</option>`
      : `<option value="">— Sin paquete (resultado genérico) —</option>`;
    select.innerHTML = placeholder + opciones;
    select.value = valorActual;
  });
}

/* ---- Escuchar cambios en Firestore en tiempo real ------- */
function escucharPaquetes() {
  if (MOCK_MODE) {
    _paquetesCache = _mockPaquetes;
    renderizarTabla(_mockPaquetes);
    actualizarStats(_mockPaquetes);
    poblarSelectsPaquetes();
    return;
  }
  PAQUETES_COL.orderBy("createdAt", "desc").onSnapshot(
    (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ firestoreId: doc.id, ...doc.data() }));
      _paquetesCache = lista;
      renderizarTabla(lista);
      actualizarStats(lista);
      poblarSelectsPaquetes();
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
        ${pkg.imagenUrl ? `<img src="${pkg.imagenUrl}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;margin-right:8px;vertical-align:middle;">` : ""}
        ${escHtml(pkg.nombre)}
      </td>
      <td><span class="adm-cat-badge adm-cat-badge--${pkg.categoria}">${pkg.categoria}</span></td>
      <td>${escHtml(pkg.duracion || "—")}</td>
      <td class="adm-table__price">${escHtml(pkg.precio)}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="adm-status adm-status--${pkg.estado}">${pkg.estado === "activo" ? "Activo" : "Inactivo"}</span>
          ${pkg.imagenUrl ? `<span class="adm-file-badge">📷</span>` : ""}
          ${pkg.pdfUrl    ? `<span class="adm-file-badge">📄</span>` : ""}
          ${pkg.flyerUrl  ? `<span class="adm-file-badge">🗺️</span>` : ""}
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
    // En modo mock no tocamos Storage: usamos una URL local temporal
    // solo para poder previsualizar el archivo durante la prueba.
    return URL.createObjectURL(archivo);
  }
  const ref = storage.ref(ruta);
  await ref.put(archivo);
  return await ref.getDownloadURL();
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
    // Obtener archivos seleccionados
    const archivoImagen  = document.getElementById("pkgImagen").files[0];
    const archivoPdf     = document.getElementById("pkgPdf").files[0];
    const archivoFlyer   = document.getElementById("pkgFlyer").files[0];
    const urlImagenManual = document.getElementById("pkgImagenUrl").value.trim();

    // ID temporal para la ruta en Storage
    const idStorage = firestoreId || `temp_${Date.now()}`;

    // Subir archivos solo si se seleccionaron
    let imagenUrl = null;
    let pdfUrl    = null;
    let flyerUrl  = null;

    if (archivoImagen) {
      // Si se subió un archivo, tiene prioridad sobre la URL pegada
      submitLabel.textContent = "Subiendo imagen...";
      imagenUrl = await subirArchivo(archivoImagen, `paquetes/${idStorage}/imagen`);
    } else if (urlImagenManual) {
      // Si no hay archivo pero se pegó una URL, se usa directamente
      imagenUrl = urlImagenManual;
    }

    if (archivoPdf) {
      submitLabel.textContent = "Subiendo PDF...";
      pdfUrl = await subirArchivo(archivoPdf, `paquetes/${idStorage}/itinerario`);
    }

    if (archivoFlyer) {
      submitLabel.textContent = "Subiendo flyer...";
      flyerUrl = await subirArchivo(archivoFlyer, `paquetes/${idStorage}/flyer`);
    }

    // Armar objeto con los datos (solo incluir URLs si se subieron archivos nuevos)
    const datos = {
      nombre,
      categoria,
      duracion:    document.getElementById("pkgDuracion").value.trim(),
      precio,
      descripcion: document.getElementById("pkgDesc").value.trim(),
      incluye:     document.getElementById("pkgIncluye").value.trim(),
      estado:      document.getElementById("pkgEstado").value,
      updatedAt:   MOCK_MODE ? new Date() : firebase.firestore.FieldValue.serverTimestamp(),
    };

    if (imagenUrl) datos.imagenUrl = imagenUrl;
    if (pdfUrl)    datos.pdfUrl    = pdfUrl;
    if (flyerUrl)  datos.flyerUrl  = flyerUrl;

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
    mostrarToast("Error al guardar. Intentá de nuevo.", "error");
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
    document.getElementById("pkgDesc").value        = pkg.descripcion  || "";
    document.getElementById("pkgIncluye").value     = pkg.incluye      || "";
    document.getElementById("pkgEstado").value      = pkg.estado       || "activo";
    document.getElementById("pkgImagenUrl").value   = pkg.imagenUrl    || "";

    // Mostrar previews de archivos existentes
    mostrarPreviewUrl("previewImagen", pkg.imagenUrl, "imagen");
    mostrarPreviewUrl("previewPdf",    pkg.pdfUrl,    "pdf");
    mostrarPreviewUrl("previewFlyer",  pkg.flyerUrl,  "flyer");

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

/* =========================================================
   TEMAS ESPECIALES (TEMAS_COL)
   ========================================================= */
function initTemas() {
  escucharTemas();

  document.getElementById("newTemaBtn")?.addEventListener("click", () => {
    document.getElementById("temaForm").reset();
    document.getElementById("temaFirestoreId").value = "";
    document.getElementById("temaPrimaryColor").value = "#F5C400";
    document.getElementById("temaAccentColor").value = "#1A1A1A";
    actualizarCamposCountdown();
    abrirModalGenerico("temaModal", "temaModalTitle", "Nuevo tema");
  });

  document.getElementById("temaModalClose")?.addEventListener("click", () => cerrarModalGenerico("temaModal"));
  document.getElementById("temaBackdrop")?.addEventListener("click", () => cerrarModalGenerico("temaModal"));
  document.getElementById("cancelTema")?.addEventListener("click", () => cerrarModalGenerico("temaModal"));
  document.getElementById("temaForm")?.addEventListener("submit", guardarTema);
  document.getElementById("temaCountdownMode")?.addEventListener("change", actualizarCamposCountdown);
}

function actualizarCamposCountdown() {
  const modo = document.getElementById("temaCountdownMode").value;
  document.getElementById("wrapTemaCountdownDate").hidden = modo !== "custom";
  document.getElementById("wrapTemaPackage").hidden = modo !== "package";
}

function escucharTemas() {
  if (MOCK_MODE) {
    renderizarTemas(_mockTemas);
    return;
  }
  TEMAS_COL.orderBy("startDate", "desc").onSnapshot(
    (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ firestoreId: doc.id, ...doc.data() }));
      renderizarTemas(lista);
    },
    (err) => console.error("Error Firestore (temas):", err)
  );
}

function renderizarTemas(lista) {
  const body = document.getElementById("temasBody");
  if (!body) return;
  if (lista.length === 0) {
    body.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--gray-500)">
      Sin temas cargados. Creá el primero con el botón de arriba.
    </td></tr>`;
    return;
  }
  body.innerHTML = lista.map(tema => `
    <tr>
      <td>
        <span class="adm-color-dot" style="background:${tema.primaryColor || "#F5C400"}"></span>
        ${escHtml(tema.name)}
      </td>
      <td>${escHtml(tema.title || "—")}</td>
      <td class="adm-vigencia">${formatearFechaCorta(tema.startDate)} → ${formatearFechaCorta(tema.endDate)}</td>
      <td><span class="adm-status adm-status--${tema.status === "publicado" ? "activo" : "inactivo"}">${tema.status === "publicado" ? "Publicado" : "Borrador"}</span></td>
      <td>
        <div class="adm-table__actions">
          <button class="adm-icon-btn" onclick="editarTema('${tema.firestoreId}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="adm-icon-btn adm-icon-btn--delete" onclick="eliminarTema('${tema.firestoreId}', '${escHtml(tema.name)}')" title="Eliminar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

async function guardarTema(e) {
  e.preventDefault();
  const firestoreId = document.getElementById("temaFirestoreId").value.trim();
  const name = document.getElementById("temaNombre").value.trim();
  const title = document.getElementById("temaTitle").value.trim();
  const startDate = document.getElementById("temaStartDate").value;
  const endDate = document.getElementById("temaEndDate").value;

  if (!name || !title || !startDate || !endDate) {
    mostrarToast("Completá los campos obligatorios (*).", "error");
    return;
  }
  if (endDate < startDate) {
    mostrarToast("La fecha de fin no puede ser anterior a la de inicio.", "error");
    return;
  }

  const datos = {
    name, title,
    message: document.getElementById("temaMessage").value.trim(),
    primaryColor: document.getElementById("temaPrimaryColor").value,
    accentColor: document.getElementById("temaAccentColor").value,
    startDate, endDate,
    countdownMode: document.getElementById("temaCountdownMode").value,
    countdownDate: document.getElementById("temaCountdownDate").value || "",
    packageId: document.getElementById("temaPackageId").value || "",
    buttonText: document.getElementById("temaButtonText").value.trim(),
    buttonLink: document.getElementById("temaButtonLink").value.trim(),
    status: document.getElementById("temaEstado").value,
    updatedAt: MOCK_MODE ? new Date() : firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    if (MOCK_MODE) {
      if (firestoreId) {
        const idx = _mockTemas.findIndex(t => t.firestoreId === firestoreId);
        if (idx !== -1) _mockTemas[idx] = { ..._mockTemas[idx], ...datos };
        mostrarToast("Tema actualizado ✓ (mock)");
      } else {
        _mockTemas.unshift({ firestoreId: `mock_tema_${_mockTemaIdCounter++}`, ...datos, createdAt: new Date() });
        mostrarToast("Tema creado ✓ (mock)");
      }
      renderizarTemas(_mockTemas);
    } else if (firestoreId) {
      await TEMAS_COL.doc(firestoreId).update(datos);
      mostrarToast("Tema actualizado ✓");
    } else {
      await TEMAS_COL.add({ ...datos, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
      mostrarToast("Tema creado ✓");
    }
    cerrarModalGenerico("temaModal");
  } catch (err) {
    console.error("Error al guardar tema:", err);
    mostrarToast("Error al guardar el tema. Intentá de nuevo.", "error");
  }
}

window.editarTema = async function (firestoreId) {
  try {
    let tema;
    if (MOCK_MODE) {
      tema = _mockTemas.find(t => t.firestoreId === firestoreId);
      if (!tema) return;
    } else {
      const doc = await TEMAS_COL.doc(firestoreId).get();
      if (!doc.exists) return;
      tema = doc.data();
    }

    document.getElementById("temaFirestoreId").value = firestoreId;
    document.getElementById("temaNombre").value = tema.name || "";
    document.getElementById("temaTitle").value = tema.title || "";
    document.getElementById("temaMessage").value = tema.message || "";
    document.getElementById("temaPrimaryColor").value = tema.primaryColor || "#F5C400";
    document.getElementById("temaAccentColor").value = tema.accentColor || "#1A1A1A";
    document.getElementById("temaStartDate").value = tema.startDate || "";
    document.getElementById("temaEndDate").value = tema.endDate || "";
    document.getElementById("temaCountdownMode").value = tema.countdownMode || "none";
    document.getElementById("temaCountdownDate").value = tema.countdownDate || "";
    document.getElementById("temaPackageId").value = tema.packageId || "";
    document.getElementById("temaButtonText").value = tema.buttonText || "";
    document.getElementById("temaButtonLink").value = tema.buttonLink || "";
    document.getElementById("temaEstado").value = tema.status || "borrador";
    actualizarCamposCountdown();

    abrirModalGenerico("temaModal", "temaModalTitle", "Editar tema");
  } catch (err) {
    console.error("Error al cargar tema:", err);
    mostrarToast("Error al cargar el tema.", "error");
  }
};

window.eliminarTema = async function (firestoreId, name) {
  if (!confirm(`¿Eliminar el tema "${name}"? Esta acción no se puede deshacer.`)) return;
  try {
    if (MOCK_MODE) {
      _mockTemas = _mockTemas.filter(t => t.firestoreId !== firestoreId);
      renderizarTemas(_mockTemas);
      mostrarToast("Tema eliminado. (mock)");
      return;
    }
    await TEMAS_COL.doc(firestoreId).delete();
    mostrarToast("Tema eliminado.");
  } catch (err) {
    console.error("Error al eliminar tema:", err);
    mostrarToast("Error al eliminar el tema.", "error");
  }
};

/* =========================================================
   AMBIENTACIONES DE ÉPOCA (AMBIENTACIONES_COL)
   ========================================================= */
function initAmbientaciones() {
  escucharAmbientaciones();

  document.getElementById("newAmbientacionBtn")?.addEventListener("click", () => {
    document.getElementById("ambientacionForm").reset();
    document.getElementById("ambientacionFirestoreId").value = "";
    abrirModalGenerico("ambientacionModal", "ambientacionModalTitle", "Nueva ambientación");
  });

  document.getElementById("ambientacionModalClose")?.addEventListener("click", () => cerrarModalGenerico("ambientacionModal"));
  document.getElementById("ambientacionBackdrop")?.addEventListener("click", () => cerrarModalGenerico("ambientacionModal"));
  document.getElementById("cancelAmbientacion")?.addEventListener("click", () => cerrarModalGenerico("ambientacionModal"));
  document.getElementById("ambientacionForm")?.addEventListener("submit", guardarAmbientacion);
}

function escucharAmbientaciones() {
  if (MOCK_MODE) {
    renderizarAmbientaciones(_mockAmbientaciones);
    return;
  }
  AMBIENTACIONES_COL.orderBy("startDate", "desc").onSnapshot(
    (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ firestoreId: doc.id, ...doc.data() }));
      renderizarAmbientaciones(lista);
    },
    (err) => console.error("Error Firestore (ambientaciones):", err)
  );
}

function renderizarAmbientaciones(lista) {
  const body = document.getElementById("ambientacionesBody");
  if (!body) return;
  if (lista.length === 0) {
    body.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:40px;color:var(--gray-500)">
      Sin ambientaciones cargadas. Creá la primera con el botón de arriba.
    </td></tr>`;
    return;
  }
  body.innerHTML = lista.map(amb => `
    <tr>
      <td><span class="adm-tipo-badge">${AMBIENTACION_LABELS[amb.type] || amb.type}</span></td>
      <td class="adm-vigencia">${formatearFechaCorta(amb.startDate)} → ${formatearFechaCorta(amb.endDate)}</td>
      <td><span class="adm-status adm-status--${amb.status === "publicado" ? "activo" : "inactivo"}">${amb.status === "publicado" ? "Publicado" : "Borrador"}</span></td>
      <td>
        <div class="adm-table__actions">
          <button class="adm-icon-btn" onclick="editarAmbientacion('${amb.firestoreId}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="adm-icon-btn adm-icon-btn--delete" onclick="eliminarAmbientacion('${amb.firestoreId}')" title="Eliminar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

async function guardarAmbientacion(e) {
  e.preventDefault();
  const firestoreId = document.getElementById("ambientacionFirestoreId").value.trim();
  const type = document.getElementById("ambientacionType").value;
  const startDate = document.getElementById("ambientacionStartDate").value;
  const endDate = document.getElementById("ambientacionEndDate").value;

  if (!type || !startDate || !endDate) {
    mostrarToast("Completá los campos obligatorios (*).", "error");
    return;
  }
  if (endDate < startDate) {
    mostrarToast("La fecha de fin no puede ser anterior a la de inicio.", "error");
    return;
  }

  const datos = {
    type, startDate, endDate,
    status: document.getElementById("ambientacionEstado").value,
    updatedAt: MOCK_MODE ? new Date() : firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    if (MOCK_MODE) {
      if (firestoreId) {
        const idx = _mockAmbientaciones.findIndex(a => a.firestoreId === firestoreId);
        if (idx !== -1) _mockAmbientaciones[idx] = { ..._mockAmbientaciones[idx], ...datos };
        mostrarToast("Ambientación actualizada ✓ (mock)");
      } else {
        _mockAmbientaciones.unshift({ firestoreId: `mock_amb_${_mockAmbientacionIdCounter++}`, ...datos, createdAt: new Date() });
        mostrarToast("Ambientación creada ✓ (mock)");
      }
      renderizarAmbientaciones(_mockAmbientaciones);
    } else if (firestoreId) {
      await AMBIENTACIONES_COL.doc(firestoreId).update(datos);
      mostrarToast("Ambientación actualizada ✓");
    } else {
      await AMBIENTACIONES_COL.add({ ...datos, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
      mostrarToast("Ambientación creada ✓");
    }
    cerrarModalGenerico("ambientacionModal");
  } catch (err) {
    console.error("Error al guardar ambientación:", err);
    mostrarToast("Error al guardar la ambientación. Intentá de nuevo.", "error");
  }
}

window.editarAmbientacion = async function (firestoreId) {
  try {
    let amb;
    if (MOCK_MODE) {
      amb = _mockAmbientaciones.find(a => a.firestoreId === firestoreId);
      if (!amb) return;
    } else {
      const doc = await AMBIENTACIONES_COL.doc(firestoreId).get();
      if (!doc.exists) return;
      amb = doc.data();
    }

    document.getElementById("ambientacionFirestoreId").value = firestoreId;
    document.getElementById("ambientacionType").value = amb.type || "";
    document.getElementById("ambientacionStartDate").value = amb.startDate || "";
    document.getElementById("ambientacionEndDate").value = amb.endDate || "";
    document.getElementById("ambientacionEstado").value = amb.status || "borrador";

    abrirModalGenerico("ambientacionModal", "ambientacionModalTitle", "Editar ambientación");
  } catch (err) {
    console.error("Error al cargar ambientación:", err);
    mostrarToast("Error al cargar la ambientación.", "error");
  }
};

window.eliminarAmbientacion = async function (firestoreId) {
  if (!confirm("¿Eliminar esta ambientación? Esta acción no se puede deshacer.")) return;
  try {
    if (MOCK_MODE) {
      _mockAmbientaciones = _mockAmbientaciones.filter(a => a.firestoreId !== firestoreId);
      renderizarAmbientaciones(_mockAmbientaciones);
      mostrarToast("Ambientación eliminada. (mock)");
      return;
    }
    await AMBIENTACIONES_COL.doc(firestoreId).delete();
    mostrarToast("Ambientación eliminada.");
  } catch (err) {
    console.error("Error al eliminar ambientación:", err);
    mostrarToast("Error al eliminar la ambientación.", "error");
  }
};

/* =========================================================
   JUEGO "QUÉ DESTINO SOS" (GAME_CONFIG_COL, doc "principal")
   ========================================================= */
function initJuego() {
  cargarJuego();
  document.getElementById("addPreguntaBtn")?.addEventListener("click", () => {
    leerJuegoDelDOM(); // conserva lo que ya se escribió antes de re-renderizar
    _juegoQuestions.push({
      question: "",
      answers: CATEGORIAS_JUEGO.map(cat => ({ text: "", category: cat.value, packageId: "" }))
    });
    renderizarJuego();
  });
  document.getElementById("saveJuegoBtn")?.addEventListener("click", guardarJuego);
}

async function cargarJuego() {
  try {
    if (MOCK_MODE) {
      _juegoQuestions = JSON.parse(JSON.stringify(_mockJuego.questions));
      renderizarJuego();
      return;
    }
    const doc = await GAME_CONFIG_COL.doc("principal").get();
    _juegoQuestions = (doc.exists && Array.isArray(doc.data().questions)) ? doc.data().questions : [];
    renderizarJuego();
  } catch (err) {
    console.error("Error al cargar el juego:", err);
    mostrarToast("Error al cargar la configuración del juego.", "error");
  }
}

function renderizarJuego() {
  const cont = document.getElementById("juegoPreguntas");
  if (!cont) return;

  cont.innerHTML = _juegoQuestions.map((q, qi) => `
    <div class="jg-pregunta" data-qi="${qi}">
      <div class="jg-pregunta__header">
        <input type="text" class="jg-pregunta__texto" placeholder="Texto de la pregunta" value="${escAttr(q.question)}">
        <button type="button" class="jg-pregunta__remove" title="Eliminar pregunta" data-remove-pregunta="${qi}">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
        </button>
      </div>
      ${CATEGORIAS_JUEGO.map((cat, ai) => {
        const respuesta = q.answers?.find(a => a.category === cat.value) || q.answers?.[ai] || { text: "", packageId: "" };
        return `
        <div class="jg-respuesta" data-ai="${ai}">
          <span class="jg-respuesta__cat">${cat.label}</span>
          <input type="text" class="jg-respuesta__texto" placeholder="Texto de la respuesta" value="${escAttr(respuesta.text)}">
          <select class="jg-respuesta__pkg">
            <option value="">— Sin paquete (resultado genérico) —</option>
          </select>
        </div>`;
      }).join("")}
    </div>
  `).join("");

  poblarSelectsPaquetes();

  // Restaurar el paquete elegido en cada select (poblarSelectsPaquetes ya reconstruyó las opciones)
  cont.querySelectorAll(".jg-pregunta").forEach((card) => {
    const qi = Number(card.dataset.qi);
    card.querySelectorAll(".jg-respuesta").forEach((row) => {
      const ai = Number(row.dataset.ai);
      const cat = CATEGORIAS_JUEGO[ai].value;
      const respuesta = _juegoQuestions[qi].answers?.find(a => a.category === cat) || _juegoQuestions[qi].answers?.[ai];
      const select = row.querySelector(".jg-respuesta__pkg");
      if (select && respuesta?.packageId) select.value = respuesta.packageId;
    });
  });

  cont.querySelectorAll("[data-remove-pregunta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (_juegoQuestions.length <= 1) {
        mostrarToast("Tiene que quedar al menos una pregunta.", "error");
        return;
      }
      leerJuegoDelDOM(); // conserva lo que ya se escribió antes de re-renderizar
      _juegoQuestions.splice(Number(btn.dataset.removePregunta), 1);
      renderizarJuego();
    });
  });
}

function leerJuegoDelDOM() {
  document.querySelectorAll("#juegoPreguntas .jg-pregunta").forEach((card) => {
    const qi = Number(card.dataset.qi);
    _juegoQuestions[qi].question = card.querySelector(".jg-pregunta__texto").value.trim();
    card.querySelectorAll(".jg-respuesta").forEach((row) => {
      const ai = Number(row.dataset.ai);
      const cat = CATEGORIAS_JUEGO[ai];
      _juegoQuestions[qi].answers[ai] = {
        text: row.querySelector(".jg-respuesta__texto").value.trim(),
        category: cat.value,
        packageId: row.querySelector(".jg-respuesta__pkg").value || ""
      };
    });
  });
}

async function guardarJuego() {
  leerJuegoDelDOM();

  const sinTexto = _juegoQuestions.some(q => !q.question || q.answers.some(a => !a.text));
  if (sinTexto) {
    mostrarToast("Completá el texto de todas las preguntas y respuestas.", "error");
    return;
  }

  const btn = document.getElementById("saveJuegoBtn");
  const textoOriginal = btn.innerHTML;
  btn.disabled = true;

  try {
    if (MOCK_MODE) {
      _mockJuego.questions = JSON.parse(JSON.stringify(_juegoQuestions));
      mostrarToast("Juego actualizado ✓ (mock)");
    } else {
      await GAME_CONFIG_COL.doc("principal").set({ questions: _juegoQuestions }, { merge: false });
      mostrarToast("Juego actualizado ✓");
    }
  } catch (err) {
    console.error("Error al guardar el juego:", err);
    mostrarToast("Error al guardar el juego. Intentá de nuevo.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = textoOriginal;
  }
}

/* ---- Helpers de modal genérico (temas / ambientaciones) -- */
function abrirModalGenerico(modalId, titleId, titulo) {
  document.getElementById(titleId).textContent = titulo;
  document.getElementById(modalId).hidden = false;
  document.body.style.overflow = "hidden";
}

function cerrarModalGenerico(modalId) {
  document.getElementById(modalId).hidden = true;
  document.body.style.overflow = "";
}

function formatearFechaCorta(iso) {
  if (!iso) return "—";
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
}

function escAttr(str = "") {
  return escHtml(str).replace(/'/g, "&#39;");
}

/* ---- Preview de archivos seleccionados ------------------ */
function initPreviews() {
  configurarPreview("pkgImagen", "previewImagen", "imagen");
  configurarPreview("pkgPdf",    "previewPdf",    "pdf");
  configurarPreview("pkgFlyer",  "previewFlyer",  "flyer");
  configurarPreviewUrlManual();
}

/* ---- Preview en vivo de la URL de imagen pegada manualmente ---- */
function configurarPreviewUrlManual() {
  const input = document.getElementById("pkgImagenUrl");
  if (!input) return;

  input.addEventListener("input", () => {
    const url = input.value.trim();
    const preview = document.getElementById("previewImagen");
    if (!preview) return;

    // Si hay un archivo seleccionado, ese preview manda; no lo pisamos.
    if (document.getElementById("pkgImagen").files[0]) return;

    if (url) {
      preview.innerHTML = `<img src="${url}" alt="preview" style="max-height:80px;border-radius:6px;margin-top:6px;" onerror="this.style.display='none'">`;
    } else {
      preview.innerHTML = "";
    }
  });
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

    if (tipo === "imagen" || (tipo === "flyer" && archivo.type.startsWith("image/"))) {
      const url = URL.createObjectURL(archivo);
      preview.innerHTML = `<img src="${url}" alt="preview" style="max-height:80px;border-radius:6px;margin-top:6px;">`;
    } else if (tipo === "pdf" || archivo.type === "application/pdf") {
      preview.innerHTML = `<span class="adm-file-ok">📄 ${archivo.name}</span>`;
    }
  });
}

function mostrarPreviewUrl(previewId, url, tipo) {
  const preview = document.getElementById(previewId);
  if (!preview || !url) return;

  if (tipo === "imagen" || tipo === "flyer") {
    preview.innerHTML = `<img src="${url}" alt="preview" style="max-height:80px;border-radius:6px;margin-top:6px;">
      <a href="${url}" target="_blank" style="font-size:12px;display:block;margin-top:4px;color:var(--gray-500)">Ver archivo actual</a>`;
  } else if (tipo === "pdf") {
    preview.innerHTML = `<a href="${url}" target="_blank" class="adm-file-ok">📄 Ver PDF actual</a>`;
  }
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
    if (e.key !== "Escape") return;
    if (!document.getElementById("packageModal").hidden) cerrarModal();
    if (!document.getElementById("temaModal")?.hidden) cerrarModalGenerico("temaModal");
    if (!document.getElementById("ambientacionModal")?.hidden) cerrarModalGenerico("ambientacionModal");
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
  ["previewImagen", "previewPdf", "previewFlyer"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = "";
  });
  ["wrapImagen", "wrapFlyer", "wrapPdf"].forEach(id => {
    const wrap = document.getElementById(id);
    if (wrap) {
      const label = wrap.querySelector(".adm-file-label");
      if (label) label.textContent = "Seleccionar archivo";
    }
  });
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

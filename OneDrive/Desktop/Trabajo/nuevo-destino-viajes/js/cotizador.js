/* =========================================================
   NUEVO DESTINO VIAJES — cotizador.js
   Wizard de 4 pasos: servicio → viaje → datos → confirmar
   ========================================================= */

(function () {
  "use strict";

  const WHATSAPP_NUMBER = "5493413341317"; // mismo número del botón flotante

  const state = {
    step: 1,
    servicio: "",
    equipaje: ""
  };

  const stepsEl = document.getElementById("cotizadorSteps");
  const panels = document.querySelectorAll(".cotizador__panel");
  const servicioGrid = document.getElementById("servicioGrid");
  const equipajeGrid = document.getElementById("equipajeGrid");
  const bloqueVuelo = document.getElementById("bloqueVuelo");
  const tieneVueloCheckbox = document.getElementById("fTieneVuelo");
  const camposVuelo = document.getElementById("camposVuelo");
  const btnNoSe = document.getElementById("btnNoSe");
  const btnEnviarWhatsapp = document.getElementById("btnEnviarWhatsapp");

  if (!stepsEl) return; // esta página no está cargada

  const SERVICIO_LABELS = {
    "aeropuertos": "Aeropuertos",
    "eventos-deportivos": "Eventos deportivos",
    "eventos": "Eventos",
    "egresados": "Egresados / Escolar",
    "empresarial": "Empresarial",
    "otro": "Otro (turismo, excursión u otros)"
  };

  const EQUIPAJE_LABELS = {
    "sin-equipaje": "Sin equipaje",
    "1-valija": "1 valija por persona",
    "mas-de-1-valija": "Más de 1 valija por persona"
  };

  const PERSONAS_LABELS = {
    "1-4": "1 a 4",
    "5-10": "5 a 10",
    "11-15": "11 a 15",
    "16-19": "16 a 19",
    "+19": "Más de 19"
  };

  // ---------- Selección de opciones tipo "card" ----------
  function setupOptionGrid(grid, onSelect) {
    if (!grid) return;
    grid.querySelectorAll(".cotizador__option").forEach((option) => {
      option.addEventListener("click", () => {
        grid.querySelectorAll(".cotizador__option").forEach((el) => el.classList.remove("is-selected"));
        option.classList.add("is-selected");
        onSelect(option.dataset.value);
      });
    });
  }

  setupOptionGrid(servicioGrid, (value) => {
    state.servicio = value;
    clearError("servicio");
    bloqueVuelo.hidden = value !== "aeropuertos";
    if (value !== "aeropuertos") {
      tieneVueloCheckbox.checked = false;
      camposVuelo.hidden = true;
    }
    // Avanza automáticamente al elegir el servicio
    goToStep(2);
  });

  setupOptionGrid(equipajeGrid, (value) => {
    state.equipaje = value;
    clearError("equipaje");
  });

  tieneVueloCheckbox?.addEventListener("change", () => {
    camposVuelo.hidden = !tieneVueloCheckbox.checked;
  });

  btnNoSe?.addEventListener("click", () => {
    const mensaje = "Hola! No sé bien qué tipo de servicio necesito, ¿me pueden ayudar a armar mi viaje?";
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`, "_blank", "noopener");
  });

  // ---------- Navegación entre pasos ----------
  document.querySelectorAll("[data-next]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = state.step;
      if (validateStep(current)) {
        goToStep(Number(button.dataset.next));
      }
    });
  });

  document.querySelectorAll("[data-back]").forEach((button) => {
    button.addEventListener("click", () => {
      goToStep(Math.max(1, state.step - 1));
    });
  });

  function goToStep(step) {
    state.step = step;
    panels.forEach((panel) => {
      panel.hidden = Number(panel.dataset.panel) !== step;
    });
    stepsEl.querySelectorAll(".cotizador__step").forEach((el) => {
      const n = Number(el.dataset.step);
      el.classList.toggle("is-active", n === step);
      el.classList.toggle("is-done", n < step);
    });
    if (step === 4) renderResumen();
    document.querySelector(".cotizador__card")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- Validación ----------
  function showError(field, message) {
    const el = document.querySelector(`[data-error-for="${field}"]`);
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
    const input = document.getElementById(field);
    input?.classList.add("is-invalid");
  }

  function clearError(field) {
    const el = document.querySelector(`[data-error-for="${field}"]`);
    if (el) el.hidden = true;
    const input = document.getElementById(field);
    input?.classList.remove("is-invalid");
  }

  function validateStep(step) {
    let valid = true;

    if (step === 2) {
      ["fOrigen", "fDestino", "fFecha", "fPersonas"].forEach((id) => clearError(id));
      clearError("equipaje");

      const origen = document.getElementById("fOrigen").value.trim();
      const destino = document.getElementById("fDestino").value.trim();
      const fecha = document.getElementById("fFecha").value;
      const personas = document.getElementById("fPersonas").value;

      if (!origen) { showError("fOrigen", "Ingresá el origen del viaje."); valid = false; }
      if (!destino) { showError("fDestino", "Ingresá el destino del viaje."); valid = false; }
      if (!fecha) {
        showError("fFecha", "Elegí una fecha.");
        valid = false;
      } else if (fecha < new Date().toISOString().slice(0, 10)) {
        showError("fFecha", "La fecha no puede ser anterior a hoy.");
        valid = false;
      }
      if (!personas) { showError("fPersonas", "Seleccioná la cantidad de personas."); valid = false; }
      if (!state.equipaje) {
        document.querySelector('[data-error-for="equipaje"]').hidden = false;
        valid = false;
      }
    }

    if (step === 3) {
      ["fNombre", "fApellido", "fWhatsapp", "fDni"].forEach((id) => clearError(id));

      const nombre = document.getElementById("fNombre").value.trim();
      const apellido = document.getElementById("fApellido").value.trim();
      const whatsapp = document.getElementById("fWhatsapp").value.trim();
      const dni = document.getElementById("fDni").value.trim();

      const soloLetras = /^[A-Za-zÀ-ÿ\s']{2,40}$/;
      const soloDigitosTel = whatsapp.replace(/\D/g, "");
      const soloDigitosDni = dni.replace(/\D/g, "");

      if (!soloLetras.test(nombre)) { showError("fNombre", "Ingresá un nombre válido (solo letras)."); valid = false; }
      if (!soloLetras.test(apellido)) { showError("fApellido", "Ingresá un apellido válido (solo letras)."); valid = false; }
      if (soloDigitosTel.length < 8 || soloDigitosTel.length > 15) { showError("fWhatsapp", "Ingresá un número de WhatsApp válido."); valid = false; }
      if (soloDigitosDni.length < 7 || soloDigitosDni.length > 8) { showError("fDni", "Ingresá un DNI válido (7 u 8 números)."); valid = false; }
    }

    return valid;
  }

  // ---------- Resumen final ----------
  function renderResumen() {
    const origen = document.getElementById("fOrigen").value.trim();
    const destino = document.getElementById("fDestino").value.trim();
    const fecha = document.getElementById("fFecha").value;
    const horaSalida = document.getElementById("fHoraSalida").value;
    const horaLlegada = document.getElementById("fHoraLlegada").value;
    const personas = document.getElementById("fPersonas").value;
    const tieneVuelo = tieneVueloCheckbox?.checked;
    const vueloNumero = document.getElementById("fVueloNumero").value.trim();
    const vueloHorario = document.getElementById("fVueloHorario").value;

    const resumenViaje = [
      ["Servicio", SERVICIO_LABELS[state.servicio] || "-"],
      ["Origen", origen],
      ["Destino", destino],
      ["Fecha", formatearFecha(fecha)],
      horaSalida ? ["Hora de salida", horaSalida] : null,
      horaLlegada ? ["Hora de llegada", horaLlegada] : null,
      ["Personas", PERSONAS_LABELS[personas] || personas],
      ["Equipaje", EQUIPAJE_LABELS[state.equipaje] || "-"],
      tieneVuelo && vueloNumero ? ["Vuelo", vueloNumero] : null,
      tieneVuelo && vueloHorario ? ["Horario de vuelo", vueloHorario] : null
    ].filter(Boolean);

    document.getElementById("resumenViaje").innerHTML = resumenViaje
      .map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`)
      .join("");

    const nombre = document.getElementById("fNombre").value.trim();
    const apellido = document.getElementById("fApellido").value.trim();
    const whatsapp = document.getElementById("fWhatsapp").value.trim();
    const dni = document.getElementById("fDni").value.trim();

    const resumenDatos = [
      ["Nombre", nombre],
      ["Apellido", apellido],
      ["WhatsApp", whatsapp],
      ["DNI", dni]
    ];

    document.getElementById("resumenDatos").innerHTML = resumenDatos
      .map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`)
      .join("");

    // Armar el link de WhatsApp
    const lineas = [
      "¡Hola! Quiero cotizar un viaje:",
      "",
      `• Servicio: ${SERVICIO_LABELS[state.servicio] || "-"}`,
      `• Origen: ${origen}`,
      `• Destino: ${destino}`,
      `• Fecha: ${formatearFecha(fecha)}`
    ];
    if (horaSalida) lineas.push(`• Hora de salida: ${horaSalida}`);
    if (horaLlegada) lineas.push(`• Hora de llegada: ${horaLlegada}`);
    lineas.push(`• Personas: ${PERSONAS_LABELS[personas] || personas}`);
    lineas.push(`• Equipaje: ${EQUIPAJE_LABELS[state.equipaje] || "-"}`);
    if (tieneVuelo && vueloNumero) lineas.push(`• Vuelo: ${vueloNumero}`);
    if (tieneVuelo && vueloHorario) lineas.push(`• Horario de vuelo: ${vueloHorario}`);
    lineas.push("");
    lineas.push(`• Nombre: ${nombre} ${apellido}`);
    lineas.push(`• WhatsApp: ${whatsapp}`);
    lineas.push(`• DNI: ${dni}`);

    const mensaje = lineas.join("\n");
    btnEnviarWhatsapp.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`;
  }

  function formatearFecha(iso) {
    if (!iso) return "-";
    const [anio, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${anio}`;
  }

  function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value || "-";
    return div.innerHTML;
  }

  // Estado inicial
  goToStep(1);

})();

(() => {
  const configNode = document.getElementById("ps-admin-config");
  if (!configNode) return;

  let config;
  try {
    config = JSON.parse(configNode.textContent);
  } catch (error) {
    console.error("Die Admin-Konfiguration ist ungültig.", error);
    return;
  }

  const storageKey = `pagescripts:demo-admin:${config.id}`;
  const defaults = Object.fromEntries(config.fields.map((field) => [field.key, String(field.default ?? "")]));
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  function normalizeSettings(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new Error("Die Einstellungen müssen ein JSON-Objekt sein.");
    }
    const normalized = {};
    for (const field of config.fields) {
      const value = input[field.key] ?? defaults[field.key];
      if (typeof value !== "string" || value.length > (field.maxLength || 1000)) {
        throw new Error(`Ungültiger oder zu langer Wert für „${field.label}“.`);
      }
      const cleanValue = value.trim();
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanValue)) {
        throw new Error(`Bitte prüfe die E-Mail-Adresse für „${field.label}“.`);
      }
      if (field.type === "number") {
        const number = Number(cleanValue);
        if (!Number.isFinite(number) || (field.min !== undefined && number < Number(field.min)) ||
            (field.max !== undefined && number > Number(field.max))) {
          throw new Error(`Der Wert für „${field.label}“ liegt außerhalb des erlaubten Bereichs.`);
        }
      }
      if (field.type === "select" && !(field.options || []).some((option) => option.value === cleanValue)) {
        throw new Error(`Ungültige Auswahl für „${field.label}“.`);
      }
      normalized[field.key] = cleanValue;
    }
    return normalized;
  }

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      return normalizeSettings(saved);
    } catch (error) {
      status.textContent = "Einstellungen konnten nicht gelesen werden: " + error.message;
      return { ...defaults };
    }
  }

  let settings = readSettings();

  function applySettings() {
    for (const binding of config.bindings || []) {
      const element = document.querySelector(binding.selector);
      if (!element) continue;
      const value = settings[binding.key] ?? defaults[binding.key] ?? "";
      if (binding.attribute === "value") {
        element.value = value;
        const eventName = element instanceof HTMLSelectElement ? "change" : "input";
        element.dispatchEvent(new Event(eventName, { bubbles: true }));
      } else if (binding.attribute === "href") {
        element.setAttribute("href", (binding.prefix || "") + value);
      } else if (binding.attribute) {
        element.setAttribute(binding.attribute, value);
      } else {
        element.textContent = value;
      }
    }
    window.dispatchEvent(new CustomEvent("ps-admin-settings-changed", { detail: { ...settings } }));
  }

  const style = document.createElement("style");
  style.textContent = `
    #ps-admin-open{position:fixed;right:18px;bottom:18px;z-index:9998;border:0;border-radius:999px;
      padding:11px 16px;background:#123d3a;color:#fff;font:700 14px system-ui,sans-serif;
      box-shadow:0 6px 24px #10203033;cursor:pointer}
    #ps-admin-dialog{width:min(560px,calc(100% - 28px));max-height:85vh;overflow:auto;border:0;
      border-radius:14px;padding:24px;color:#17232b;font:15px/1.5 system-ui,sans-serif;
      box-shadow:0 20px 70px #10203055}
    #ps-admin-dialog::backdrop{background:#0b182dcc}
    #ps-admin-dialog h2{margin-top:0}
    #ps-admin-dialog label{display:grid;gap:6px;margin:14px 0;font-weight:650}
    #ps-admin-dialog input,#ps-admin-dialog textarea,#ps-admin-dialog select{width:100%;box-sizing:border-box;
      border:1px solid #aebfc2;border-radius:7px;padding:10px;font:inherit}
    #ps-admin-dialog textarea{min-height:90px;resize:vertical}
    #ps-admin-dialog .ps-admin-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
    #ps-admin-dialog button,#ps-admin-dialog .ps-admin-file{border:0;border-radius:7px;padding:10px 14px;
      background:#087f72;color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer}
    #ps-admin-dialog .ps-admin-secondary{background:#e8f0ef;color:#173044}
    #ps-admin-dialog .ps-admin-note{padding:10px 12px;background:#fff7dc;border-radius:8px}
  `;
  document.head.append(style);

  const openButton = document.createElement("button");
  openButton.id = "ps-admin-open";
  openButton.type = "button";
  openButton.textContent = "⚙ Admin-Bereich (Demo)";
  const dialog = document.createElement("dialog");
  dialog.id = "ps-admin-dialog";
  dialog.setAttribute("aria-labelledby", "ps-admin-title");
  const heading = document.createElement("h2");
  heading.id = "ps-admin-title";
  heading.textContent = config.title || "Admin-Bereich";
  const note = document.createElement("p");
  note.className = "ps-admin-note";
  note.textContent = "Lokale Demo-Verwaltung: Einstellungen bleiben nur in diesem Browser. Keine Anmeldung, kein Server-Backend und nicht für echte Kundendaten oder den Produktivbetrieb geeignet.";
  const form = document.createElement("form");
  const controls = new Map();

  for (const field of config.fields) {
    const label = document.createElement("label");
    label.textContent = field.label;
    let control;
    if (field.type === "textarea") {
      control = document.createElement("textarea");
    } else if (field.type === "select") {
      control = document.createElement("select");
      for (const option of field.options || []) {
        const item = document.createElement("option");
        item.value = option.value;
        item.textContent = option.label;
        control.append(item);
      }
    } else {
      control = document.createElement("input");
      control.type = field.type || "text";
    }
    control.name = field.key;
    if (field.maxLength) control.maxLength = field.maxLength;
    if (field.min !== undefined) control.min = String(field.min);
    if (field.max !== undefined) control.max = String(field.max);
    label.append(control);
    form.append(label);
    controls.set(field.key, control);
  }

  const actions = document.createElement("div");
  actions.className = "ps-admin-actions";
  const saveButton = document.createElement("button");
  saveButton.type = "submit";
  saveButton.textContent = "Speichern";
  const exportButton = document.createElement("button");
  exportButton.type = "button";
  exportButton.className = "ps-admin-secondary";
  exportButton.textContent = "JSON exportieren";
  const importLabel = document.createElement("label");
  importLabel.className = "ps-admin-file ps-admin-secondary";
  importLabel.textContent = "JSON importieren";
  const importInput = document.createElement("input");
  importInput.type = "file";
  importInput.accept = "application/json,.json";
  importInput.hidden = true;
  importLabel.append(importInput);
  const resetButton = document.createElement("button");
  resetButton.type = "button";
  resetButton.className = "ps-admin-secondary";
  resetButton.textContent = "Zurücksetzen";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "ps-admin-secondary";
  closeButton.textContent = "Schließen";
  actions.append(saveButton, exportButton, importLabel, resetButton, closeButton);
  form.append(actions, status);
  dialog.append(heading, note, form);
  document.body.append(openButton, dialog);

  function fillForm() {
    for (const [key, control] of controls) control.value = settings[key] ?? "";
  }

  function saveSettings(next) {
    const normalized = normalizeSettings(next);
    localStorage.setItem(storageKey, JSON.stringify(normalized));
    settings = normalized;
    applySettings();
    fillForm();
    status.textContent = "Einstellungen wurden in diesem Browser gespeichert.";
  }

  openButton.addEventListener("click", () => {
    fillForm();
    dialog.showModal();
  });
  closeButton.addEventListener("click", () => dialog.close());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    try {
      saveSettings(Object.fromEntries([...controls].map(([key, control]) => [key, control.value])));
    } catch (error) {
      status.textContent = error.message;
    }
  });
  exportButton.addEventListener("click", () => {
    const file = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${config.id}-einstellungen.json`;
    link.click();
    URL.revokeObjectURL(url);
    status.textContent = "Einstellungen wurden exportiert.";
  });
  importInput.addEventListener("change", async () => {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      saveSettings(imported);
      status.textContent = "Einstellungen wurden importiert.";
    } catch (error) {
      status.textContent = "Import fehlgeschlagen: " + error.message;
    } finally {
      importInput.value = "";
    }
  });
  resetButton.addEventListener("click", () => {
    if (!window.confirm("Alle lokalen Einstellungen dieses Produkt-Demos zurücksetzen?")) return;
    try {
      localStorage.removeItem(storageKey);
      settings = { ...defaults };
      applySettings();
      fillForm();
      status.textContent = "Standardeinstellungen wiederhergestellt.";
    } catch (error) {
      status.textContent = "Zurücksetzen fehlgeschlagen: " + error.message;
    }
  });

  applySettings();
})();

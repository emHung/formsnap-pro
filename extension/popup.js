(function () {
  "use strict";

  const FREE_PROFILE_LIMIT = 2;

  const DEFAULT_PROFILES = [
    {
      id: "profile-personal",
      name: "Cá nhân (Mặc định)",
      fields: {
        fullName: "Nguyen Van A",
        email: "contact@example.com",
        phone: "0901234567",
        company: "FormSnap Studio",
        address: "123 Nguyen Hue, Quan 1",
        city: "Ho Chi Minh",
        country: "Vietnam",
        website: "https://github.com/emHung"
      }
    },
    {
      id: "profile-qa",
      name: "QA Test Sandbox",
      fields: {
        fullName: "QA Tester 01",
        email: "qa.test+01@example.com",
        phone: "0988000111",
        company: "QA Lab",
        address: "Test Street 404",
        city: "Ha Noi",
        postalCode: "100000",
        notes: "Automated QA form check"
      }
    }
  ];

  let state = {
    profiles: [],
    activeProfileId: null,
    isPro: false,
    licenseKey: "",
    vaultLocked: false,
    encryptedVault: null
  };

  const els = {
    planBadge: document.getElementById("planBadge"),
    btnTogglePro: document.getElementById("btnTogglePro"),
    proPanel: document.getElementById("proPanel"),
    btnClosePro: document.getElementById("btnClosePro"),
    licenseInput: document.getElementById("licenseInput"),
    btnActivatePro: document.getElementById("btnActivatePro"),
    proStatus: document.getElementById("proStatus"),
    lockedView: document.getElementById("lockedView"),
    unlockPass: document.getElementById("unlockPass"),
    btnUnlock: document.getElementById("btnUnlock"),
    unlockError: document.getElementById("unlockError"),
    mainView: document.getElementById("mainView"),
    btnFillNow: document.getElementById("btnFillNow"),
    btnCaptureNow: document.getElementById("btnCaptureNow"),
    profileSelect: document.getElementById("profileSelect"),
    btnNewProfile: document.getElementById("btnNewProfile"),
    btnDeleteProfile: document.getElementById("btnDeleteProfile"),
    fieldsContainer: document.getElementById("fieldsContainer"),
    btnAddField: document.getElementById("btnAddField"),
    btnSaveFields: document.getElementById("btnSaveFields"),
    lockPass: document.getElementById("lockPass"),
    btnLockVault: document.getElementById("btnLockVault"),
    btnExportVault: document.getElementById("btnExportVault"),
    btnImportVault: document.getElementById("btnImportVault"),
    importFileInput: document.getElementById("importFileInput"),
    globalStatus: document.getElementById("globalStatus")
  };

  function setStatus(msg, isError) {
    els.globalStatus.textContent = msg;
    els.globalStatus.classList.toggle("error", Boolean(isError));
  }

  function getActiveProfile() {
    return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0] || null;
  }

  async function persistState() {
    await chrome.storage.local.set({
      profiles: state.vaultLocked ? [] : state.profiles,
      activeProfileId: state.activeProfileId,
      isPro: state.isPro,
      licenseKey: state.licenseKey,
      vaultLocked: state.vaultLocked,
      encryptedVault: state.encryptedVault
    });
  }

  function renderPlanBadge() {
    if (state.isPro) {
      els.planBadge.textContent = "PRO UNLOCKED";
      els.planBadge.className = "badge badge-pro";
    } else {
      els.planBadge.textContent = `FREE (${state.profiles.length}/${FREE_PROFILE_LIMIT} Profiles)`;
      els.planBadge.className = "badge badge-free";
    }
  }

  function renderFields(profile) {
    els.fieldsContainer.innerHTML = "";
    if (!profile) return;
    const entries = Object.entries(profile.fields || {});
    entries.forEach(([k, v]) => appendFieldRow(k, v));
  }

  function appendFieldRow(key, value) {
    const row = document.createElement("div");
    row.className = "field-row";

    const keyInput = document.createElement("input");
    keyInput.type = "text";
    keyInput.className = "field-key";
    keyInput.placeholder = "Tên trường";
    keyInput.value = key || "";

    const valInput = document.createElement("input");
    valInput.type = "text";
    valInput.className = "field-val";
    valInput.placeholder = "Giá trị điền";
    valInput.value = value || "";

    const delBtn = document.createElement("button");
    delBtn.className = "btn-icon";
    delBtn.textContent = "×";
    delBtn.title = "Xóa trường";
    delBtn.addEventListener("click", () => row.remove());

    row.appendChild(keyInput);
    row.appendChild(valInput);
    row.appendChild(delBtn);
    els.fieldsContainer.appendChild(row);
  }

  function renderUI() {
    renderPlanBadge();
    if (state.vaultLocked) {
      els.lockedView.classList.remove("hidden");
      els.mainView.classList.add("hidden");
      return;
    }
    els.lockedView.classList.add("hidden");
    els.mainView.classList.remove("hidden");

    els.profileSelect.innerHTML = "";
    state.profiles.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === state.activeProfileId) opt.selected = true;
      els.profileSelect.appendChild(opt);
    });
    renderFields(getActiveProfile());
  }

  function collectFieldsFromDOM() {
    const rows = els.fieldsContainer.querySelectorAll(".field-row");
    const fields = {};
    rows.forEach((row) => {
      const k = row.querySelector(".field-key").value.trim();
      const v = row.querySelector(".field-val").value;
      if (k) fields[k] = v;
    });
    return fields;
  }

  async function init() {
    const stored = await chrome.storage.local.get([
      "profiles",
      "activeProfileId",
      "isPro",
      "licenseKey",
      "vaultLocked",
      "encryptedVault"
    ]);
    state.isPro = Boolean(stored.isPro);
    state.licenseKey = stored.licenseKey || "";
    state.vaultLocked = Boolean(stored.vaultLocked);
    state.encryptedVault = stored.encryptedVault || null;

    if (!state.vaultLocked) {
      state.profiles = Array.isArray(stored.profiles) && stored.profiles.length
        ? stored.profiles
        : DEFAULT_PROFILES;
      state.activeProfileId = stored.activeProfileId || state.profiles[0].id;
      await persistState();
    }
    renderUI();
  }

  els.profileSelect.addEventListener("change", async () => {
    state.activeProfileId = els.profileSelect.value;
    await persistState();
    renderFields(getActiveProfile());
  });

  els.btnAddField.addEventListener("click", () => {
    appendFieldRow("", "");
  });

  els.btnSaveFields.addEventListener("click", async () => {
    const active = getActiveProfile();
    if (!active) return;
    active.fields = collectFieldsFromDOM();
    await persistState();
    setStatus(`Đã lưu hồ sơ "${active.name}".`, false);
  });

  els.btnNewProfile.addEventListener("click", async () => {
    if (!state.isPro && state.profiles.length >= FREE_PROFILE_LIMIT) {
      els.proPanel.classList.remove("hidden");
      setStatus("Bản Free tối đa 2 hồ sơ. Kích hoạt Pro để mở khóa không giới hạn.", true);
      return;
    }
    const name = prompt("Tên hồ sơ mới:", `Hồ sơ ${state.profiles.length + 1}`);
    if (!name || !name.trim()) return;
    const newProfile = {
      id: `profile-${Date.now()}`,
      name: name.trim(),
      fields: { fullName: "", email: "", phone: "" }
    };
    state.profiles.push(newProfile);
    state.activeProfileId = newProfile.id;
    await persistState();
    renderUI();
    setStatus(`Đã tạo hồ sơ "${newProfile.name}".`, false);
  });

  els.btnDeleteProfile.addEventListener("click", async () => {
    if (state.profiles.length <= 1) {
      setStatus("Cần giữ lại ít nhất 1 hồ sơ.", true);
      return;
    }
    const active = getActiveProfile();
    state.profiles = state.profiles.filter((p) => p.id !== active.id);
    state.activeProfileId = state.profiles[0].id;
    await persistState();
    renderUI();
    setStatus(`Đã xóa hồ sơ "${active.name}".`, false);
  });

  els.btnFillNow.addEventListener("click", async () => {
    const active = getActiveProfile();
    if (!active) return;
    active.fields = collectFieldsFromDOM();
    await persistState();

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) return;
    try {
      const res = await chrome.tabs.sendMessage(tab.id, {
        type: "FORMSNAP_FILL",
        profile: active
      });
      if (res && res.filledCount > 0) {
        setStatus(`Đã điền ${res.filledCount} trường trên trang.`, false);
      } else {
        setStatus("Không tìm thấy trường nào khớp trên trang hiện tại.", true);
      }
    } catch (_err) {
      setStatus("Trang hiện tại không hỗ trợ chạy Extension (chrome:// hoặc trang hệ thống).", true);
    }
  });

  els.btnCaptureNow.addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) return;
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: "FORMSNAP_CAPTURE" });
      if (!res || !res.capturedCount) {
        setStatus("Chưa có dữ liệu nào đã điền trên trang để quét.", true);
        return;
      }
      if (!state.isPro && state.profiles.length >= FREE_PROFILE_LIMIT) {
        const active = getActiveProfile();
        active.fields = { ...active.fields, ...res.fields };
        await persistState();
        renderUI();
        setStatus(`Đã gộp ${res.capturedCount} trường vào hồ sơ "${active.name}".`, false);
        return;
      }
      const capturedProfile = {
        id: `profile-${Date.now()}`,
        name: `Quét: ${res.hostname || "Form"}`,
        fields: res.fields
      };
      state.profiles.push(capturedProfile);
      state.activeProfileId = capturedProfile.id;
      await persistState();
      renderUI();
      setStatus(`Đã tạo hồ sơ mới từ ${res.capturedCount} trường đã quét.`, false);
    } catch (_err) {
      setStatus("Không thể quét trên trang hiện tại.", true);
    }
  });

  els.btnLockVault.addEventListener("click", async () => {
    const pass = els.lockPass.value;
    if (!pass || pass.length < 4) {
      setStatus("Nhập mật khẩu tối thiểu 4 ký tự để khóa Vault.", true);
      return;
    }
    try {
      const bundle = await globalThis.FormSnapVault.encryptVault(state.profiles, pass);
      state.encryptedVault = bundle;
      state.vaultLocked = true;
      state.profiles = [];
      els.lockPass.value = "";
      await persistState();
      renderUI();
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  els.btnUnlock.addEventListener("click", async () => {
    const pass = els.unlockPass.value;
    els.unlockError.textContent = "";
    try {
      const profiles = await globalThis.FormSnapVault.decryptVault(state.encryptedVault, pass);
      state.profiles = Array.isArray(profiles) && profiles.length ? profiles : DEFAULT_PROFILES;
      state.activeProfileId = state.profiles[0].id;
      state.vaultLocked = false;
      state.encryptedVault = null;
      els.unlockPass.value = "";
      await persistState();
      renderUI();
      setStatus("Đã mở khóa Vault thành công.", false);
    } catch (err) {
      els.unlockError.textContent = err.message;
    }
  });

  els.btnTogglePro.addEventListener("click", () => {
    els.proPanel.classList.toggle("hidden");
  });
  els.btnClosePro.addEventListener("click", () => {
    els.proPanel.classList.add("hidden");
  });

  els.btnActivatePro.addEventListener("click", async () => {
    const key = els.licenseInput.value.trim().toUpperCase();
    if (globalThis.FormSnapVault.validateLicenseKey(key)) {
      state.isPro = true;
      state.licenseKey = key;
      await persistState();
      renderPlanBadge();
      els.proStatus.className = "status-msg";
      els.proStatus.textContent = "Kích hoạt FormSnap Pro thành công!";
    } else {
      els.proStatus.className = "status-msg error";
      els.proStatus.textContent = "Mã bản quyền không hợp lệ.";
    }
  });

  els.btnExportVault.addEventListener("click", async () => {
    if (!state.isPro) {
      els.proPanel.classList.remove("hidden");
      setStatus("Xuất file mã hóa là tính năng Pro.", true);
      return;
    }
    const pass = prompt("Đặt mật khẩu bảo vệ file backup (.fsnap.json):");
    if (!pass || pass.length < 4) return;
    const bundle = await globalThis.FormSnapVault.encryptVault(state.profiles, pass);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `formsnap-backup-${new Date().toISOString().slice(0, 10)}.fsnap.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Đã xuất file backup mã hóa AES-256.", false);
  });

  els.btnImportVault.addEventListener("click", () => {
    if (!state.isPro) {
      els.proPanel.classList.remove("hidden");
      setStatus("Nhập file mã hóa là tính năng Pro.", true);
      return;
    }
    els.importFileInput.click();
  });

  els.importFileInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      const pass = prompt("Nhập mật khẩu giải mã file backup:");
      if (!pass) return;
      const profiles = await globalThis.FormSnapVault.decryptVault(bundle, pass);
      if (!Array.isArray(profiles) || !profiles.length) {
        throw new Error("File backup không chứa hồ sơ hợp lệ.");
      }
      state.profiles = profiles;
      state.activeProfileId = profiles[0].id;
      await persistState();
      renderUI();
      setStatus(`Đã khôi phục ${profiles.length} hồ sơ từ file backup.`, false);
    } catch (err) {
      setStatus(err.message || "Lỗi nhập file backup.", true);
    } finally {
      els.importFileInput.value = "";
    }
  });

  init();
})();

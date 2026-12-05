(function () {
  "use strict";

  const IGNORED_TYPES = new Set([
    "hidden", "password", "submit", "button", "reset", "file", "image"
  ]);

  function isVisible(el) {
    if (!el || el.disabled || el.readOnly) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function findLabelText(el) {
    if (el.id) {
      const explicit = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (explicit) return explicit.innerText.trim();
    }
    const parentLabel = el.closest("label");
    if (parentLabel) return parentLabel.innerText.trim();
    const prev = el.previousElementSibling;
    if (prev && (prev.tagName === "LABEL" || prev.tagName === "SPAN")) {
      return prev.innerText.trim();
    }
    return "";
  }

  function buildDescriptor(el) {
    return {
      tag: el.tagName,
      type: el.type || "text",
      name: el.getAttribute("name") || "",
      id: el.id || "",
      autocomplete: el.getAttribute("autocomplete") || "",
      placeholder: el.getAttribute("placeholder") || "",
      ariaLabel: el.getAttribute("aria-label") || "",
      labelText: findLabelText(el)
    };
  }

  function queryFillableElements() {
    const nodes = document.querySelectorAll("input, textarea, select");
    const result = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.tagName === "INPUT" && IGNORED_TYPES.has((el.type || "").toLowerCase())) {
        continue;
      }
      if (!isVisible(el)) continue;
      result.push(el);
    }
    return result;
  }

  function showToast(text, isError) {
    const existing = document.getElementById("formsnap-pro-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "formsnap-pro-toast";
    toast.textContent = text;
    Object.assign(toast.style, {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      zIndex: "2147483647",
      padding: "10px 16px",
      borderRadius: "10px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "13px",
      fontWeight: "600",
      color: "#f8fafc",
      background: isError ? "#991b1b" : "#0f172a",
      border: isError ? "1px solid #ef4444" : "1px solid #38bdf8",
      boxShadow: "0 10px 25px rgba(0, 0, 0, 0.35)",
      transition: "opacity 0.25s ease"
    });
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 260);
    }, 2400);
  }

  function fillAriaChoiceGroups(profile) {
    const matcher = globalThis.FormSnapMatcher;
    if (!matcher || !profile || !profile.fields) return 0;
    const groups = document.querySelectorAll('[role="radiogroup"], [role="list"]');
    let filled = 0;

    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      const heading = group.closest('[role="listitem"]') || group.parentElement;
      const labelText = heading ? (heading.innerText || "").split("\n")[0].trim() : "";
      const desc = {
        tag: "DIV",
        type: "radio",
        name: group.getAttribute("aria-label") || "",
        id: group.id || "",
        ariaLabel: group.getAttribute("aria-label") || "",
        labelText
      };
      const matchedKey = matcher.matchFieldKey(desc, profile.fields);
      if (!matchedKey) continue;

      const targetVal = matcher.normalizeText(profile.fields[matchedKey]);
      const options = group.querySelectorAll('[role="radio"], [role="checkbox"]');
      for (let j = 0; j < options.length; j++) {
        const opt = options[j];
        const optLabel = matcher.normalizeText(opt.getAttribute("aria-label") || opt.getAttribute("data-value") || opt.innerText);
        if (optLabel && (optLabel === targetVal || optLabel.includes(targetVal))) {
          if (opt.getAttribute("aria-checked") !== "true") {
            opt.click();
          }
          filled++;
          break;
        }
      }
    }
    return filled;
  }

  function fillPageWithProfile(profile) {
    const matcher = globalThis.FormSnapMatcher;
    if (!matcher || !profile || !profile.fields) {
      return { filledCount: 0, totalScanned: 0 };
    }
    const elements = queryFillableElements();
    let filledCount = 0;

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const desc = buildDescriptor(el);
      const matchedKey = matcher.matchFieldKey(desc, profile.fields);
      if (!matchedKey) continue;

      const ok = matcher.setElementValueSafe(el, profile.fields[matchedKey]);
      if (ok) {
        filledCount++;
        const prevOutline = el.style.outline;
        el.style.outline = "2px solid #38bdf8";
        setTimeout(() => {
          el.style.outline = prevOutline;
        }, 900);
      }
    }

    filledCount += fillAriaChoiceGroups(profile);

    if (filledCount > 0) {
      showToast(`FormSnap Pro: Đã điền ${filledCount} trường (${profile.name})`, false);
    } else {
      showToast("FormSnap Pro: Không tìm thấy trường khớp trên trang này.", true);
    }
    return { filledCount, totalScanned: elements.length };
  }

  function capturePageFields() {
    const matcher = globalThis.FormSnapMatcher;
    const elements = queryFillableElements();
    const fields = {};
    let count = 0;

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      let val = "";
      if (el.tagName === "INPUT" && (el.type === "checkbox" || el.type === "radio")) {
        if (!el.checked) continue;
        val = el.type === "checkbox" ? "true" : el.value;
      } else {
        val = (el.value || "").trim();
      }
      if (!val) continue;

      const desc = buildDescriptor(el);
      const key = matcher ? matcher.inferCanonicalKey(desc) : (desc.name || desc.id);
      if (key && !fields[key]) {
        fields[key] = val;
        count++;
      }
    }

    if (count > 0) {
      showToast(`FormSnap Pro: Đã quét ${count} trường từ trang hiện tại.`, false);
    } else {
      showToast("FormSnap Pro: Chưa có trường nào được điền trên trang để quét.", true);
    }
    return {
      fields,
      capturedCount: count,
      pageTitle: document.title || location.hostname,
      hostname: location.hostname
    };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;
    if (msg.type === "FORMSNAP_FILL") {
      sendResponse(fillPageWithProfile(msg.profile));
      return true;
    }
    if (msg.type === "FORMSNAP_CAPTURE") {
      sendResponse(capturePageFields());
      return true;
    }
  });
})();

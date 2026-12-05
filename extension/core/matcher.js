(function (root) {
  "use strict";

  function normalizeText(str) {
    if (!str) return "";
    return String(str)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  const FIELD_SYNONYMS = {
    fullName: [
      "full name", "fullname", "your name", "name", "ho va ten", "ho ten",
      "ten day du", "nguoi nhan", "recipient", "customer name", "applicant name"
    ],
    firstName: [
      "first name", "firstname", "given name", "fname", "ten goi"
    ],
    lastName: [
      "last name", "lastname", "family name", "surname", "lname", "ho dem"
    ],
    email: [
      "email", "e mail", "mail", "dia chi email", "thu dien tu", "work email"
    ],
    phone: [
      "phone", "mobile", "tel", "telephone", "phone number", "so dien thoai",
      "dien thoai", "sdt", "zalo", "hotline", "contact number"
    ],
    company: [
      "company", "organization", "org", "business", "employer", "cong ty",
      "doanh nghiep", "don vi", "to chuc"
    ],
    jobTitle: [
      "job title", "title", "role", "position", "occupation", "chuc danh",
      "chuc vu", "vi tri", "nghe nghiep"
    ],
    address: [
      "address", "street", "street address", "address line", "dia chi",
      "so nha", "duong", "dia chi giao hang", "shipping address"
    ],
    city: [
      "city", "town", "province", "state", "thanh pho", "tinh thanh", "quan huyen"
    ],
    postalCode: [
      "zip", "zipcode", "postal", "postal code", "postcode", "ma buu dien", "ma zip"
    ],
    country: [
      "country", "nation", "quoc gia"
    ],
    website: [
      "website", "url", "homepage", "portfolio", "trang web", "lien ket"
    ],
    github: [
      "github", "git profile", "github url"
    ],
    linkedin: [
      "linkedin", "linkedin url"
    ],
    taxId: [
      "tax", "tax id", "vat", "mst", "ma so thue", "cccd", "cmnd", "id number"
    ],
    username: [
      "username", "user name", "handle", "nickname", "ten dang nhap", "tai khoan"
    ],
    notes: [
      "note", "notes", "message", "bio", "description", "ghi chu", "loi nhan", "mo ta"
    ]
  };

  const AUTOCOMPLETE_MAP = {
    name: "fullName",
    "given-name": "firstName",
    "family-name": "lastName",
    email: "email",
    tel: "phone",
    "tel-national": "phone",
    organization: "company",
    "organization-title": "jobTitle",
    "street-address": "address",
    "address-line1": "address",
    "address-level2": "city",
    "address-level1": "city",
    "postal-code": "postalCode",
    country: "country",
    "country-name": "country",
    url: "website",
    username: "username"
  };

  function scoreMatch(haystack, patterns) {
    if (!haystack) return 0;
    let best = 0;
    for (let i = 0; i < patterns.length; i++) {
      const p = patterns[i];
      if (haystack === p) {
        best = Math.max(best, 100);
      } else if (` ${haystack} `.includes(` ${p} `)) {
        best = Math.max(best, 80 + Math.min(15, p.length));
      } else if (haystack.includes(p) && p.length >= 3) {
        best = Math.max(best, 55 + Math.min(15, p.length));
      }
    }
    return best;
  }

  function matchFieldKey(descriptor, profileFields) {
    if (!descriptor || !profileFields) return null;
    const availableKeys = Object.keys(profileFields).filter((k) => {
      const val = profileFields[k];
      return val !== undefined && val !== null && String(val).trim() !== "";
    });
    if (!availableKeys.length) return null;

    const ac = (descriptor.autocomplete || "").toLowerCase().trim();
    if (ac && AUTOCOMPLETE_MAP[ac] && availableKeys.includes(AUTOCOMPLETE_MAP[ac])) {
      return AUTOCOMPLETE_MAP[ac];
    }

    const type = (descriptor.type || "").toLowerCase();
    if (type === "email" && availableKeys.includes("email")) return "email";
    if (type === "tel" && availableKeys.includes("phone")) return "phone";

    const signals = [
      normalizeText(descriptor.name),
      normalizeText(descriptor.id),
      normalizeText(descriptor.labelText),
      normalizeText(descriptor.placeholder),
      normalizeText(descriptor.ariaLabel)
    ].filter(Boolean);

    if (!signals.length) return null;

    let bestKey = null;
    let bestScore = 0;

    for (let i = 0; i < availableKeys.length; i++) {
      const key = availableKeys[i];
      const normKey = normalizeText(key);
      const synonyms = FIELD_SYNONYMS[key]
        ? [normKey, ...FIELD_SYNONYMS[key]]
        : [normKey];

      let keyScore = 0;
      for (let j = 0; j < signals.length; j++) {
        const s = scoreMatch(signals[j], synonyms);
        const weight = j < 2 ? 1.0 : 0.92;
        keyScore = Math.max(keyScore, s * weight);
      }

      // Avoid matching generic "name" into company/username when a more specific key exists
      if (key === "fullName" && signals.some((s) => s.includes("user") || s.includes("company") || s.includes("cong ty"))) {
        keyScore *= 0.4;
      }

      if (keyScore > bestScore) {
        bestScore = keyScore;
        bestKey = key;
      }
    }

    return bestScore >= 55 ? bestKey : null;
  }

  function inferCanonicalKey(descriptor) {
    const probe = {};
    const keys = Object.keys(FIELD_SYNONYMS);
    for (let i = 0; i < keys.length; i++) {
      probe[keys[i]] = "1";
    }
    const matched = matchFieldKey(descriptor, probe);
    if (matched) return matched;
    const raw = descriptor.name || descriptor.id || descriptor.labelText || descriptor.placeholder || "";
    const norm = normalizeText(raw).replace(/\s+/g, "_");
    return norm || null;
  }

  function setElementValueSafe(el, value) {
    if (!el) return false;
    const strVal = String(value);
    const tag = (el.tagName || "").toUpperCase();

    if (tag === "SELECT") {
      const normTarget = normalizeText(strVal);
      let matched = false;
      for (let i = 0; i < el.options.length; i++) {
        const opt = el.options[i];
        if (
          opt.value === strVal ||
          normalizeText(opt.value) === normTarget ||
          normalizeText(opt.text) === normTarget
        ) {
          el.selectedIndex = i;
          matched = true;
          break;
        }
      }
      if (!matched) return false;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    if (tag === "INPUT" && (el.type === "checkbox" || el.type === "radio")) {
      const truthy = ["true", "1", "yes", "on", "co"].includes(normalizeText(strVal));
      if (el.type === "checkbox") {
        el.checked = truthy;
      } else if (el.value === strVal || normalizeText(el.value) === normalizeText(strVal)) {
        el.checked = true;
      } else {
        return false;
      }
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    const proto = tag === "TEXTAREA"
      ? (root.HTMLTextAreaElement && root.HTMLTextAreaElement.prototype)
      : (root.HTMLInputElement && root.HTMLInputElement.prototype);
    const descriptor = proto ? Object.getOwnPropertyDescriptor(proto, "value") : null;
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(el, strVal);
    } else {
      el.value = strVal;
    }

    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
    return true;
  }

  const api = {
    FIELD_SYNONYMS,
    normalizeText,
    matchFieldKey,
    inferCanonicalKey,
    setElementValueSafe
  };

  root.FormSnapMatcher = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

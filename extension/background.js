"use strict";

const CONTEXT_MENU_ID = "formsnap-pro-fill";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: "Điền nhanh bằng FormSnap Pro",
      contexts: ["editable", "page"]
    });
  });
});

async function triggerFillOnTab(tabId) {
  if (!tabId) return;
  const data = await chrome.storage.local.get(["profiles", "activeProfileId", "vaultLocked"]);
  if (data.vaultLocked) {
    chrome.action.setBadgeText({ tabId, text: "LOCK" });
    chrome.action.setBadgeBackgroundColor({ tabId, color: "#ef4444" });
    setTimeout(() => chrome.action.setBadgeText({ tabId, text: "" }), 2000);
    return;
  }
  const profiles = Array.isArray(data.profiles) ? data.profiles : [];
  const active = profiles.find((p) => p.id === data.activeProfileId) || profiles[0];
  if (!active) return;

  try {
    const res = await chrome.tabs.sendMessage(tabId, {
      type: "FORMSNAP_FILL",
      profile: active
    });
    if (res && res.filledCount > 0) {
      chrome.action.setBadgeText({ tabId, text: String(res.filledCount) });
      chrome.action.setBadgeBackgroundColor({ tabId, color: "#0284c7" });
      setTimeout(() => chrome.action.setBadgeText({ tabId, text: "" }), 2000);
    }
  } catch (_err) {
    // Active tab may be a chrome:// or restricted page
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID && tab && tab.id) {
    triggerFillOnTab(tab.id);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "fill-active-profile") return;
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs[0] && tabs[0].id) {
    triggerFillOnTab(tabs[0].id);
  }
});

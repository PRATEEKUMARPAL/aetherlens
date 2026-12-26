chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "aetherlens-analyze",
    title: "Analyze with AetherLens",
    contexts: ["selection", "image"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "aetherlens-analyze" && tab && tab.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: "ANALYZE_CONTEXT",
      payload: { text: info.selectionText || "", imageUrl: info.srcUrl || "" }
    });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CAPTURE_SCREEN") {
    const windowId = sender.tab ? sender.tab.windowId : undefined;
    if (windowId === undefined) { sendResponse({ error: "No active window" }); return true; }
    chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 80 }, (dataUrl) => {
      sendResponse(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : { dataUrl });
    });
    return true;
  }
  if (message.type === "SCHEDULE_ALARM") {
    const { id, title, timestamp } = message.payload;
    chrome.alarms.create(id, { when: timestamp });
    chrome.storage.local.set({ [`alarm_${id}`]: title }, () => sendResponse({ status: "scheduled" }));
    return true;
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  chrome.storage.local.get(`alarm_${alarm.name}`, (result) => {
    chrome.notifications.create(alarm.name, {
      type: "basic",
      iconUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      title: "AetherLens Reminder",
      message: result[`alarm_${alarm.name}`] || "Scheduled Event",
      priority: 2
    });
  });
});

// Only catalogue IDs and predefined goals. Never send message text or query strings.
document.addEventListener("click", event => {
  const href = event.target.closest?.("a")?.getAttribute("href") || "";
  const goal = href.startsWith("https://wa.me/") ? "click_whatsapp"
    : href.startsWith("https://t.me/") ? "click_telegram"
    : href.startsWith("tel:") ? "click_phone" : null;
  if (goal && typeof window.ym === "function") {
    window.ym(window.__YANDEX_METRIKA_ID__, "reachGoal", goal, {
      placement: "guide", guide: document.body.dataset.guide,
    });
  }
});

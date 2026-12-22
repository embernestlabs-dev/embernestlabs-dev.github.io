/* EmberNest Labs – Firebase Analytics with consent (Google Consent Mode v2) */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAnalytics, setConsent, logEvent } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-analytics.js";

// Public web config (safe to publish; access is restricted by Firebase settings, not by secrecy)
const firebaseConfig = {
  apiKey: "AIzaSyCOdqkFkAzK-4TyRYYvcDaleQ3SkBrFXDQ",
  authDomain: "embernest-labs-web.firebaseapp.com",
  projectId: "embernest-labs-web",
  storageBucket: "embernest-labs-web.firebasestorage.app",
  messagingSenderId: "852341511794",
  appId: "1:852341511794:web:99e5b9e7639157cc59d4eb",
  measurementId: "G-D9JP3FK0T5",
};

const KEY = "en_analytics_consent"; // "granted" | "denied"
let choice = null;
try { choice = localStorage.getItem(KEY); } catch { /* storage blocked */ }

// Default: no analytics cookies until the visitor agrees. Ads signals are never used.
setConsent({
  analytics_storage: choice === "granted" ? "granted" : "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  functionality_storage: "granted",
  security_storage: "granted",
});

const analytics = getAnalytics(initializeApp(firebaseConfig));

// ---- Consent banner ----
const banner = document.getElementById("consent");
const show = () => { banner.hidden = false; requestAnimationFrame(() => banner.classList.add("is-open")); };
const hide = () => { banner.classList.remove("is-open"); setTimeout(() => { banner.hidden = true; }, 300); };
const save = (value) => {
  try { localStorage.setItem(KEY, value); } catch { /* ignore */ }
  setConsent({ analytics_storage: value });
  if (value === "granted") logEvent(analytics, "page_view", { page_location: location.href, page_title: document.title });
  hide();
};

if (banner) {
  banner.querySelector("[data-consent=accept]").addEventListener("click", () => save("granted"));
  banner.querySelector("[data-consent=decline]").addEventListener("click", () => save("denied"));
  if (choice !== "granted" && choice !== "denied") show();
}
document.querySelectorAll("[data-open-consent]").forEach((el) =>
  el.addEventListener("click", (e) => { e.preventDefault(); show(); }));

// ---- Events ----
// Google Play button clicks, tagged with the app's package name
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href*="play.google.com/store/apps/details"]');
  if (!a) return;
  const id = new URL(a.href).searchParams.get("id");
  logEvent(analytics, "play_store_click", { app_id: id, link_url: a.href });
});

// Section views (Games, Apps, EV MCP, About, Contact)
if ("IntersectionObserver" in window) {
  const seen = new Set();
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting && !seen.has(en.target.id)) {
      seen.add(en.target.id);
      logEvent(analytics, "section_view", { section: en.target.id });
    }
  }), { threshold: 0.35 });
  document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
}

// Successful contact form submissions (dispatched by main.js)
document.addEventListener("contact:sent", () => logEvent(analytics, "generate_lead", { method: "contact_form" }));

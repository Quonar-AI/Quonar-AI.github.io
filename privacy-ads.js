
/*
 * Quonar AI cookie choice + balanced AdSense loader.
 * Configure the two AdSense values below after Google provides them.
 */
(() => {
  "use strict";

  const CONSENT_COOKIE = "quonar_cookie_choice";
  const CONSENT_MAX_AGE = 60 * 60 * 24 * 180; // 6 months

  // Replace these with the real values from AdSense.
  const ADSENSE_PUBLISHER_ID = "ca-pub-3307036103308824";
  const ADSENSE_SLOT_ID = "";      // Numeric ad-unit slot ID

  function readChoice() {
    try {
      const stored = window.localStorage.getItem(CONSENT_COOKIE);
      if (stored === "accepted" || stored === "rejected") return stored;
    } catch (error) {
      // Some local preview/file:// configurations restrict localStorage.
    }
    const prefix = CONSENT_COOKIE + "=";
    const item = document.cookie.split("; ").find(row => row.startsWith(prefix));
    if (!item) return null;
    const value = decodeURIComponent(item.slice(prefix.length));
    return value === "accepted" || value === "rejected" ? value : null;
  }

  function saveChoice(choice) {
    let saved = false;
    try {
      window.localStorage.setItem(CONSENT_COOKIE, choice);
      saved = window.localStorage.getItem(CONSENT_COOKIE) === choice;
    } catch (error) {
      // Fall back to a cookie when localStorage is unavailable.
    }
    try {
      document.cookie =
        CONSENT_COOKIE + "=" + encodeURIComponent(choice) +
        "; Max-Age=" + CONSENT_MAX_AGE +
        "; Path=/; SameSite=Lax";
      if (location.protocol === "https:") {
        document.cookie =
          CONSENT_COOKIE + "=" + encodeURIComponent(choice) +
          "; Max-Age=" + CONSENT_MAX_AGE +
          "; Path=/; SameSite=Lax; Secure";
      }
    } catch (error) {
      // localStorage remains the preferred persistence mechanism.
    }
    return saved;
  }

  function loadAds() {
    if (!ADSENSE_PUBLISHER_ID || !ADSENSE_SLOT_ID) return;
    const slots = document.querySelectorAll("[data-quonar-ad-slot]");
    if (!slots.length) return;

    if (!document.querySelector('script[data-quonar-adsense="true"]')) {
      const script = document.createElement("script");
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.quonarAdsense = "true";
      script.src =
        "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
        encodeURIComponent(ADSENSE_PUBLISHER_ID);
      document.head.appendChild(script);
    }

    slots.forEach(slot => {
      slot.classList.add("is-enabled");
      if (slot.dataset.adInitialized === "true") return;
      const ad = document.createElement("ins");
      ad.className = "adsbygoogle";
      ad.style.display = "block";
      ad.dataset.adClient = ADSENSE_PUBLISHER_ID;
      ad.dataset.adSlot = ADSENSE_SLOT_ID;
      ad.dataset.adFormat = "auto";
      ad.dataset.fullWidthResponsive = "true";
      slot.appendChild(ad);
      slot.dataset.adInitialized = "true";
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (error) {
        console.warn("Quonar AdSense placement could not initialize.", error);
      }
    });
  }

  function showConsentDialog() {
    if (document.getElementById("quonar-cookie-consent")) return;

    const backdrop = document.createElement("div");
    backdrop.className = "cookie-consent-backdrop";
    backdrop.id = "quonar-cookie-consent";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "quonar-cookie-title");

    backdrop.innerHTML = `
      <div class="cookie-consent-dialog">
        <h2 id="quonar-cookie-title">Your privacy matters</h2>
        <p>
          Quonar AI uses essential browser storage to remember your privacy
          choice and keep the website working. If you agree, we may also use
          advertising cookies and similar technologies to support ads and
          measure their performance.
        </p>
        <p>
          Choose <strong>Agree</strong> to allow optional advertising
          technologies, or <strong>Disagree</strong> to reject them.
          You can still use Quonar AI either way. Read our
          <a href="privacy.html">Privacy &amp; Cookies Policy</a>.
        </p>
        <div class="cookie-consent-actions">
          <button type="button" class="cookie-consent-accept" data-choice="accepted">Agree</button>
          <button type="button" class="cookie-consent-reject" data-choice="rejected">Disagree</button>
        </div>
      </div>
    `;

    backdrop.addEventListener("click", event => {
      const button = event.target.closest("button[data-choice]");
      if (!button) return;
      const choice = button.dataset.choice;
      saveChoice(choice);
      backdrop.remove();
      if (choice === "accepted") loadAds();
    });

    document.body.appendChild(backdrop);
    const firstButton = backdrop.querySelector("button");
    if (firstButton) firstButton.focus();
  }

  function addCookieSettingsLink() {
    document.querySelectorAll(".footer-links").forEach(links => {
      if (links.querySelector("[data-cookie-settings]")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cookie-settings-link";
      button.dataset.cookieSettings = "true";
      button.textContent = "Cookie settings";
      button.addEventListener("click", () => {
        // Reopen the dialog so visitors can change their choice.
        try { window.localStorage.removeItem(CONSENT_COOKIE); } catch (error) {}
        document.cookie = CONSENT_COOKIE + "=; Max-Age=0; Path=/; SameSite=Lax";
        document.cookie = CONSENT_COOKIE + "=; Max-Age=0; Path=/; SameSite=Lax; Secure";
        showConsentDialog();
      });
      links.appendChild(button);
    });
  }

  function init() {
    addCookieSettingsLink();
    const choice = readChoice();
    if (choice === "accepted") {
      loadAds();
    } else if (choice === "rejected") {
      // No optional advertising script is loaded after a rejection.
    } else {
      showConsentDialog();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

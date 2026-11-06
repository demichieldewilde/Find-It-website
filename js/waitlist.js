/* Waitlist / newsletter signup: just an email address.
 * Posts to <meta name="api-url"> + /api/waitlist (?api=http://localhost:3000
 * overrides it for local testing, localhost / 127.0.0.1 only).
 * Contract: FindIt/backend/src/server/registerWaitlistRoutes.ts
 */
(function () {
  "use strict";

  var lang = (document.documentElement.getAttribute("lang") || "en").slice(0, 2).toLowerCase() === "de" ? "de" : "en";
  var MAIL = "info@starttofind.com";
  var EMAIL_RE = /^[^\s@"<>()[\]\\,;:]+@[^\s@"<>()[\]\\,;:]+\.[^\s@"<>()[\]\\,;:]{2,}$/;
  var T = {
    en: {
      invalid: "Please enter a valid email address.",
      sending: "Adding…",
      done: "Thanks! You're on the list. We'll email you when StartToFind launches near you.",
      rate_limited: "Too many signups from this network. Please try again later.",
      failed: "We couldn't add you right now. Please try again, or email " + MAIL + "."
    },
    de: {
      invalid: "Bitte eine gültige E-Mail-Adresse eingeben.",
      sending: "Wird eingetragen …",
      done: "Danke! Sie stehen auf der Warteliste. Wir melden uns, sobald StartToFind in Ihrer Nähe startet.",
      rate_limited: "Zu viele Anmeldungen aus diesem Netzwerk. Bitte später erneut versuchen.",
      failed: "Das hat gerade nicht geklappt. Bitte erneut versuchen oder an " + MAIL + " schreiben."
    }
  }[lang];

  function apiBase() {
    var meta = document.querySelector('meta[name="api-url"]');
    var base = meta ? meta.getAttribute("content") : "https://api.starttofind.com";
    try {
      var override = new URLSearchParams(location.search).get("api");
      if (override && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/i.test(override)) base = override;
    } catch (e) { /* keep meta value */ }
    return String(base).replace(/\/+$/, "");
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".waitlist-form").forEach(init);
  });

  function init(form) {
    var startedAt = Date.now();
    var input = form.querySelector('input[name="email"]');
    var button = form.querySelector('button[type="submit"]');
    var label = button.textContent;
    var msg = form.querySelector(".waitlist-msg");

    function say(text, isError) {
      msg.textContent = text;
      msg.hidden = !text;
      msg.classList.toggle("is-error", !!isError);
      if (isError) { input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", msg.id || ""); }
      else input.removeAttribute("aria-invalid");
    }
    if (!msg.id) msg.id = "wl-msg-" + Math.random().toString(36).slice(2, 8);
    input.addEventListener("input", function () { if (input.getAttribute("aria-invalid")) say("", false); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = input.value.trim();
      if (!EMAIL_RE.test(email) || email.length > 254) { say(T.invalid, true); input.focus(); return; }
      button.disabled = true;
      button.textContent = T.sending;
      fetch(apiBase() + "/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email,
          language: lang,
          source_page: (location.pathname.split("/").pop() || "index.html").slice(0, 80),
          website: form.elements.website ? form.elements.website.value : "",
          started_at: startedAt,
          submitted_at: Date.now()
        })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { status: res.status, ok: res.ok, body: body }; });
      }).then(function (r) {
        button.disabled = false;
        button.textContent = label;
        if (r.ok) {
          form.querySelector(".waitlist-row").hidden = true;
          say(T.done, false);
          msg.setAttribute("tabindex", "-1");
          msg.focus();
          return;
        }
        var serverMsg = r.body && r.body.errors && (r.body.errors.email || r.body.errors.form);
        if (r.status === 429) say(T.rate_limited, true);
        else say(serverMsg || (r.status === 400 ? T.invalid : T.failed), true);
      }).catch(function () {
        button.disabled = false;
        button.textContent = label;
        say(T.failed, true);
      });
    });
  }
})();

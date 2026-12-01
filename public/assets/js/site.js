/* GVN Estate Invest — the only script on the site.
   1. Mobile menu toggle.
   2. Every <form data-form="..."> posts JSON to FORM_ENDPOINT, with a
      Cloudflare Turnstile token (removed from the page once it answers).
   3. /letter: the code from a GVN letter goes to LETTER_ENDPOINT.

   Change the endpoint here and nowhere else. */
var FORM_ENDPOINT = "https://bkgjoztepcdranhbaurx.supabase.co/functions/v1/site-form";
var LETTER_ENDPOINT = "https://bkgjoztepcdranhbaurx.supabase.co/functions/v1/lead-engine-response";

(function () {
  "use strict";

  /* iPhone Safari only shows the :active press ring (site.css) on pages that
     listen for touches. The listener itself does nothing. */
  document.addEventListener("touchstart", function () {}, { passive: true });

  /* ---- 1. Menu ---- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  var header = document.querySelector(".site-header");
  if (toggle && nav) {
    /* On a phone the open menu covers the page, so it behaves like a dialog
       (30 Nov 2026 mobile pass): the page behind it does not scroll, Tab
       stays inside it, and Esc, a tap outside it, or choosing a link closes
       it. Widening the window past the phone layout closes it too. */
    var menuOpen = function () { return nav.classList.contains("is-open"); };
    var setMenu = function (open, refocus) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (header) { header.classList.toggle("is-open", open); }
      document.documentElement.classList.toggle("nav-locked", open);
      if (!open && refocus) { toggle.focus(); }
    };
    toggle.addEventListener("click", function () { setMenu(!menuOpen(), false); });
    document.addEventListener("keydown", function (e) {
      if (!menuOpen()) { return; }
      if (e.key === "Escape") { setMenu(false, true); return; }
      if (e.key !== "Tab") { return; }
      var items = [toggle].concat(Array.prototype.slice.call(nav.querySelectorAll("a[href]")));
      var at = items.indexOf(document.activeElement);
      if (e.shiftKey && at <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && (at === items.length - 1 || at < 0)) { e.preventDefault(); items[0].focus(); }
    });
    document.addEventListener("click", function (e) {
      if (menuOpen() && header && !header.contains(e.target)) { setMenu(false, false); }
    });
    nav.addEventListener("click", function (e) {
      if (menuOpen() && e.target.closest && e.target.closest("a[href]")) { setMenu(false, false); }
    });
    if (window.matchMedia) {
      var phoneMenu = window.matchMedia("(max-width: 1060px)");
      var leavePhone = function () { if (!phoneMenu.matches && menuOpen()) { setMenu(false, false); } };
      if (phoneMenu.addEventListener) { phoneMenu.addEventListener("change", leavePhone); }
      else if (phoneMenu.addListener) { phoneMenu.addListener(leavePhone); }
    }
  }

  /* ---- 1b. Header turns solid once the page scrolls past the top ---- */
  if (header && "IntersectionObserver" in window) {
    var sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:40px;pointer-events:none";
    document.body.insertBefore(sentinel, document.body.firstChild);
    new IntersectionObserver(function (entries) {
      header.classList.toggle("is-solid", !entries[0].isIntersecting);
    }).observe(sentinel);
  }

  /* ---- 1c. Sections ease in as they reach the viewport.
     Only when motion is allowed; without JS nothing is ever hidden. ---- */
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(
      "main .section .head, main .section .head-row, main .section .reveal-me, " +
      "main .section .grid > *, main .section .post-grid > *, main .section .process > li, " +
      "main .section .mosaic-tiles > *, main .section .steps > li, main .section .values > li, main .section .cta-band");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(targets, function (el) {
      var parent = el.parentNode;
      var index = Array.prototype.indexOf.call(parent.children, el);
      el.style.setProperty("--i", Math.min(index, 6));
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  /* ---- 1d. Strategy-call booking (Cal.com, connected to Valentine's Google
     Calendar). The form the visitor has just sent left their name, email and
     phone in sessionStorage, so the calendar opens already filled in and they
     only pick a time. Kept in this tab only, and cleared once read. ---- */
  var calBox = document.getElementById("cal-booking");
  if (calBox) {
    var who = {};
    try {
      who = JSON.parse(sessionStorage.getItem("gvn-booking") || "{}") || {};
      sessionStorage.removeItem("gvn-booking");
    } catch (e) { who = {}; }
    var config = { layout: "month_view", theme: "light" };
    if (who.name) { config.name = who.name; }
    if (who.email) { config.email = who.email; }
    if (who.phone) { config.attendeePhoneNumber = who.phone; }
    (function (C, A, L) {
      var p = function (a, ar) { a.q.push(ar); };
      var d = C.document;
      C.Cal = C.Cal || function () {
        var cal = C.Cal, ar = arguments;
        if (!cal.loaded) {
          cal.ns = {}; cal.q = cal.q || [];
          d.head.appendChild(d.createElement("script")).src = A;
          cal.loaded = true;
        }
        if (ar[0] === L) {
          var api = function () { p(api, arguments); };
          var namespace = ar[1];
          api.q = api.q || [];
          if (typeof namespace === "string") {
            cal.ns[namespace] = cal.ns[namespace] || api;
            p(cal.ns[namespace], ar);
            p(cal, ["initNamespace", namespace]);
          } else { p(cal, ar); }
          return;
        }
        p(cal, ar);
      };
    })(window, "https://app.cal.com/embed/embed.js", "init");
    window.Cal("init", "strategy", { origin: "https://cal.com" });
    window.Cal.ns.strategy("inline", {
      elementOrSelector: "#cal-booking",
      calLink: calBox.getAttribute("data-cal-link"),
      config: config
    });
    // Light, in the site's navy, so the calendar sits on the cream page as part of it.
    window.Cal.ns.strategy("ui", { theme: "light", hideEventTypeDetails: false, layout: "month_view",
      cssVarsPerTheme: { light: { "cal-brand": "#0B1220" } } });
  }

  function rememberForBooking(form) {
    if (!form.querySelector("[data-label='Email']") || !/optinform\/gv2/.test(form.getAttribute("data-redirect") || "")) { return; }
    var val = function (label) {
      var el = form.querySelector("[data-label='" + label + "']");
      return el ? (el.value || "").trim() : "";
    };
    var name = [val("First name"), val("Last name")].filter(Boolean).join(" ") || val("Full name");
    try {
      sessionStorage.setItem("gvn-booking", JSON.stringify({ name: name, email: val("Email"), phone: val("Phone") }));
    } catch (e) { /* private mode: the calendar simply opens empty */ }
  }

  /* ---- 2. Forms ---- */
  var forms = document.querySelectorAll("form[data-form]");
  Array.prototype.forEach.call(forms, setupForm);

  function setupForm(form) {
    var status = form.querySelector(".form-status");
    var button = form.querySelector("button[type=submit]");
    var buttonText = button ? button.textContent : "";

    form.setAttribute("novalidate", "novalidate");
    if (form.getAttribute("data-save") === "first-step") { form.draft = readDraft(form); setupWarm(form); }
    var stepper = setupSteps(form, status);
    var nextButton = form.querySelector(".form-next");
    var nextText = nextButton ? nextButton.textContent : "";

    /* Enter in a box (Valentine's sign-in rule, applied to the forms, 30 Nov
       2026): it first moves to the first required box still empty on this
       step, in page order; only when every one is filled does it do what it
       did before (Next on an earlier step, send on the last). Boxes for
       several lines keep Enter for a new line. */
    form.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) { return; }
      var t = e.target;
      if (!t || t.tagName !== "INPUT" || /^(checkbox|radio|file|submit|button|reset|hidden)$/.test(t.type) || t.name === "website") { return; }
      var gap = firstGap(form.querySelector(".form-step.is-current") || form);
      if (gap && gap !== t) { e.preventDefault(); gap.focus(); }
    });

    /* Back from the next page (the calendar) after a sent form: from the
       back-forward cache (the page exactly as it was left, thank-you and all)
       or reloaded (the browser may refill the boxes). Either way the form
       comes back clean, as for a new visitor: empty, step 1, no message,
       buttons on, no draft token, no security box. "pageshow" fires on both,
       after the browser has refilled anything. */
    function cleanAfterSent() {
      clearTimeout(form.leaveTimer);
      form.leaving = false;
      form.sending = false;
      form.draftDone = false;
      form.draftSaved = "";
      form.draftPending = "";
      form.draftChain = null;
      form.draftGen = (form.draftGen || 0) + 1;  // a save still on its way is ignored
      form.warm = null;
      form.warmCount = 0;
      form.uploadTicket = "";
      form.photoNote = "";
      dropDraft(form);
      var box = form.querySelector(".form-captcha");
      if (box) {
        if (window.turnstile && box.tsId !== undefined && box.tsId !== null) {
          try { window.turnstile.remove(box.tsId); } catch (e) { /* already gone */ }
        }
        box.tsId = null;
        box.innerHTML = "";
      }
      clearErrors(form);
      form.reset();  // the stepper's reset listener goes back to step 1
      show(status, "", "");
      Array.prototype.forEach.call(form.querySelectorAll("button"), function (b) { b.disabled = false; });
      if (button) { button.textContent = buttonText; }
      if (nextButton) { nextButton.textContent = nextText; }
    }
    window.addEventListener("pageshow", function () {
      var sent = false;
      try {
        sent = sessionStorage.getItem(sentKey(form)) === "1";
        sessionStorage.removeItem(sentKey(form));
      } catch (e) { /* bfcache case only */ }
      if (form.leaving || sent) { cleanAfterSent(); }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.leaving || form.sending) { return; }  // already sent, or sending
      // Enter in a box on an earlier step submits the form; treat it as Next,
      // so step 1 is still saved and nothing is skipped.
      if (stepper && !stepper.onLast()) { stepper.next(); return; }
      clearErrors(form);

      var firstBad = validate(form);
      if (firstBad) {
        // On a stepped form, go back to the step that holds the problem.
        if (stepper) { stepper.showStepOf(firstBad); }
        show(status, "err", "Please check the highlighted fields and try again.");
        firstBad.focus();
        return;
      }

      // Honeypot: a person never sees this field, so anything in it is a bot.
      // Pretend it worked and send nothing.
      var trap = form.querySelector("input[name=website]");
      if (trap && trap.value) {
        finish(form, status);
        return;
      }

      var payload = {
        form: form.getAttribute("data-form"),
        fields: collect(form),
        page: location.pathname
      };
      // The campaign a flyer, letter or advert link carries (?c=FLY24), so the
      // lead arrives in the CRM with it (GVN App migration 046). Only the
      // code is sent, never the rest of the address, and nothing is stored;
      // it reaches a form page on the site's own links (carryCampaign).
      var code = campaignCode();
      if (code) { payload.fields["Campaign code"] = code; }

      if (button) { button.disabled = true; button.textContent = "Sending…"; }
      form.sending = true;
      show(status, "busy", "Sending…");

      // A step-1 save still on its way is waited for (not for ever), so this
      // send knows whether it holds a draft token for the lead already saved.
      draftSettled(form).then(function () {
        return uploadPhotos(form, payload.form, status);
      }).then(function (photos) {
        if (photos.length) { payload.fields["Attachments Files"] = JSON.stringify(photos); }
        // The photo upload may have earned a ticket (site-form, Nov 2026): it
        // stands in for a second security token, which would mean a second
        // check. Without one, the token is asked for last: it lives five
        // minutes, and photos on a slow phone can take longer than that.
        // Either goes beside "fields", never in it, so it is not filed with
        // the answers.
        if (form.uploadTicket) {
          payload.ticket = form.uploadTicket;
          form.uploadTicket = "";
          return "";
        }
        // The step-1 save's draft token does the same job on the strategy
        // call forms: the visitor was checked when the save started.
        var draft = liveDraft(form);
        if (draft) {
          payload.draft = draft;
          return "";
        }
        return captchaToken(form);
      }).then(function (token) {
        if (token) { payload.turnstile = token; }
        return send(payload);
      }).then(function (res) {
        // A ticket or draft refused (it ran out, the phone changed network on
        // the way, or it was already used): once more, with a fresh token.
        if (res.status !== 403 || !(payload.ticket || payload.draft)) { return res; }
        var again = function () {
          delete payload.ticket;
          delete payload.draft;
          return captchaToken(form).then(function (token) {
            if (token) { payload.turnstile = token; }
            return send(payload);
          });
        };
        if (payload.ticket) { return again(); }
        return res.clone().json().catch(function () { return {}; }).then(function (j) {
          if (j && (j.code === "draft" || j.code === "captcha")) {
            dropDraft(form);
            return again();
          }
          return res;
        });
      }).then(function (res) {
        if (res.ok) { finish(form, status); return; }
        return res.json().catch(function () { return {}; }).then(function (j) {
          var err = new Error("HTTP " + res.status);
          err.say = refusal(form, res.status, j);
          throw err;
        });
      }).catch(function (err) {
        show(status, "err", (err && err.say) || form.getAttribute("data-error") ||
          "Sorry, that didn't go through. Please try again, or email info@gvnestateinvest.com or call 01782 938 111.");
      }).then(function () {
        form.sending = false;
        if (button) { button.textContent = buttonText; }
        if (form.leaving) { return; }  // sent: the buttons stay off until the next page
        if (button) { button.disabled = false; }
      });
    });
  }

  function send(body) {
    return fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }

  /* What to say when the endpoint refuses, by its reason (site-form sends a
     code with each). Anything else falls back to the form's own error. */
  function refusal(form, status, j) {
    var link = form.querySelector(".form-inbox a");
    var inbox = link ? link.textContent : "info@gvnestateinvest.com";
    var code = j && j.code;
    if (status === 429 && code === "limit") {
      return "We can't take another request from this connection just now. Please try again later, or email " + inbox + " or call 01782 938 111.";
    }
    if (status === 429 && code === "sender_limit") {
      return "You've already sent us 5 forms today, so we can't take another just now. We have your details and will be in touch. If it's urgent, email " + inbox + " or call 01782 938 111.";
    }
    if (status === 429) {
      return "We're receiving a lot of forms right now. Please try again in a few minutes, or email " + inbox + " or call 01782 938 111.";
    }
    if (code === "email") {
      return "That email address doesn't look right. Please check it and send again, or email " + inbox + " or call 01782 938 111.";
    }
    if (code === "captcha") {
      return "The security check didn't finish. Please try again. If it keeps happening, email " + inbox + " or call 01782 938 111.";
    }
    return "";
  }

  /* Security check: Cloudflare Turnstile, the website's own widget (since
     8 Nov 2026; it lists the live and preview hostnames, and site-form's
     TURNSTILE_SECRET is its secret). It used the GVN apps' sign-in widget
     before, which did not list the website and whose secret is not the one
     site-form holds, so no form got through. A token works once, so a fresh one is made for each send.
     "interaction-only": most visitors never see it; a tick box appears under
     the buttons only when Cloudflare wants a person to click. Once it has
     answered the box is removed (Valentine's rule: a Turnstile box never stays
     on screen after it answers). If it cannot load (blocked, offline), the form
     still goes without a token: the endpoint decides, and says so if it needs
     one. Never hangs the form: no answer in a minute and it goes without. */
  var TURNSTILE_SITEKEY = "0x4AAAAAAFs7_-3lbBBGLTd1";
  var tsLoading = null;

  function tsReady() {
    if (window.turnstile) { return Promise.resolve(true); }
    if (!tsLoading) {
      tsLoading = new Promise(function (ok) {
        var s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        s.async = true;
        s.onload = function () { ok(!!window.turnstile); };
        s.onerror = function () { tsLoading = null; ok(false); };
        document.head.appendChild(s);
      });
    }
    return tsLoading;
  }

  function captchaToken(form) {
    return tsReady().then(function (ready) {
      if (!ready) { return ""; }
      var box = form.querySelector(".form-captcha");
      if (!box) {
        box = document.createElement("div");
        box.className = "form-captcha";
        var actions = form.querySelector(".form-actions");
        if (actions) { actions.parentNode.insertBefore(box, actions.nextSibling); } else { form.appendChild(box); }
      }
      // The last check's box may still be here: its clean-up waits a second.
      // A new check drawn beside it was wiped by that clean-up and never
      // answered, so a retry hung for the whole minute below (7 Nov 2026:
      // the sell form sat on "Sending…"). Clear it first.
      if (box.tsId !== undefined && box.tsId !== null) {
        try { window.turnstile.remove(box.tsId); } catch (e) { /* already gone */ }
        box.tsId = null;
      }
      box.innerHTML = "";
      return new Promise(function (ok) {
        var id = null;
        var done = false;
        var answer = function (t) {
          if (done) { return; }
          done = true;
          ok(t || "");
          // A moment first, so a tick the visitor clicked is seen; then gone,
          // unless a newer check has taken the box over.
          setTimeout(function () {
            if (id === null || box.tsId !== id) { return; }
            try { window.turnstile.remove(id); } catch (e) { /* already gone */ }
            box.tsId = null;
            box.innerHTML = "";
          }, 1000);
        };
        setTimeout(function () { answer(""); }, 60000);
        try {
          id = window.turnstile.render(box, {
            sitekey: TURNSTILE_SITEKEY, appearance: "interaction-only", theme: "light",
            callback: function (t) { answer(t); },
            "error-callback": function () { answer(""); },
            "expired-callback": function () { answer(""); }
          });
          box.tsId = id;
        } catch (e) { answer(""); }
      });
    });
  }

  /* Photos (sell form): each file goes straight to the private photo store
     through a one-time signed URL from the form endpoint, then the form says
     which files it sent. A photo that fails is skipped, never the enquiry:
     the file names still travel in "File upload" as before.
     Since Nov 2026 the request for the upload links carries a security token,
     and site-form answers with a ticket the final send uses instead of a
     second one (see forms.md). An older site-form ignores the token and sends
     no ticket, and the final send then asks for a fresh token as before. */
  var PHOTO_TYPES = /^image\/(jpeg|png|webp|gif|heic|heif|avif)$/;
  var PHOTO_MAX = 15 * 1024 * 1024;

  function uploadPhotos(form, key, status) {
    form.photoNote = "";
    form.uploadTicket = "";
    var input = form.querySelector("input[type=file]");
    if (!input || !input.files || !input.files.length || !window.fetch) { return Promise.resolve([]); }
    var files = Array.prototype.filter.call(input.files, function (f) {
      return PHOTO_TYPES.test(f.type);
    }).slice(0, parseInt(input.getAttribute("data-max") || "10", 10));
    if (!files.length) { return Promise.resolve([]); }

    return Promise.all(files.map(shrink)).then(function (blobs) {
      blobs = blobs.filter(function (b) { return b.size <= PHOTO_MAX; });
      if (!blobs.length) { return []; }
      var inbox = function () {
        var link = form.querySelector(".form-inbox a");
        return link ? link.textContent : "info@gvnestateinvest.com";
      };
      // The links, asked for with a security token; a token refused is tried
      // once more with a fresh one.
      var ask = function (again) {
        return captchaToken(form).then(function (token) {
          var body = { form: key, upload: blobs.map(function (b) { return { type: b.type, size: b.size }; }) };
          if (token) { body.turnstile = token; }
          return send(body);
        }).then(function (res) {
          if (res.ok) { return res.json(); }
          return res.json().catch(function () { return {}; }).then(function (j) {
            if (!again && j && j.code === "captcha") { return ask(true); }
            // Too many photo uploads from this connection in the last hour
            // (site-form, 2 an hour): the enquiry still goes, without them, and
            // the thank-you says so, so the seller knows to send them another way.
            if (res.status === 429 && j && j.code === "upload_limit") {
              form.photoNote = "Your photos could not be added this time (too many uploads from here in the last hour). Please email them to " + inbox() + ".";
            } else if (j && j.code === "captcha") {
              form.photoNote = "Your photos could not be added this time (the security check did not finish). Please email them to " + inbox() + ".";
            }
            throw new Error("HTTP " + res.status);
          });
        });
      };
      return ask(false).then(function (data) {
        form.uploadTicket = data && typeof data.ticket === "string" ? data.ticket : "";
        var done = [];
        var n = 0;
        // One at a time: a phone on a weak signal does better with one
        // upload than with ten fighting each other.
        return blobs.reduce(function (chain, b, i) {
          return chain.then(function () {
            show(status, "busy", "Uploading photo " + (i + 1) + " of " + blobs.length + "…");
            var slot = data.uploads[i];
            return fetch(slot.url, { method: "PUT", headers: { "Content-Type": b.type }, body: b })
              .then(function (res) {
                if (res.ok) { n++; done.push({ path: slot.path, name: b.photoName, type: b.type }); }
              }, function () {});
          });
        }, Promise.resolve()).then(function () {
          show(status, "busy", n ? "Sending…" : "Photos could not be uploaded. Sending your details…");
          return done;
        });
      });
    }).catch(function () { return []; });
  }

  /* A phone photo is often 4-8MB. Resized to 2400px on the long side it is a
     fraction of that and still more than enough to judge a property. Any
     file the browser cannot draw (HEIC outside Safari, say) goes as it is. */
  function shrink(file) {
    var keep = function () { file.photoName = file.name; return file; };
    if (file.size < 1500000 || !/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) {
      return Promise.resolve(keep());
    }
    return createImageBitmap(file).then(function (img) {
      var scale = Math.min(1, 2400 / Math.max(img.width, img.height));
      var c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return new Promise(function (ok) {
        c.toBlob(function (b) {
          if (!b || b.size >= file.size) { ok(keep()); return; }
          b.photoName = file.name;
          ok(b);
        }, "image/jpeg", 0.85);
      });
    }).catch(keep);
  }

  /* Stepped forms (the strategy call): one short step at a time, because
     a long form puts people off. Every field stays in the form, so what is
     sent is exactly what the one-page form sent. Without this script all
     steps simply show. */
  function setupSteps(form, status) {
    var steps = form.querySelectorAll(".form-step");
    if (steps.length < 2) { return null; }
    var progress = form.querySelector(".form-progress");
    var text = form.querySelector(".form-progress-text");
    var bar = form.querySelector(".form-progress-bar span");
    var back = form.querySelector(".form-back");
    var next = form.querySelector(".form-next");
    var submit = form.querySelector("button[type=submit]");
    var current = 0;

    form.classList.add("is-stepped");
    progress.hidden = false;

    function go(i, focus) {
      current = Math.max(0, Math.min(steps.length - 1, i));
      Array.prototype.forEach.call(steps, function (s, n) { s.classList.toggle("is-current", n === current); });
      var last = current === steps.length - 1;
      back.hidden = current === 0;
      next.hidden = last;
      submit.hidden = !last;
      text.textContent = "Step " + (current + 1) + " of " + steps.length + ": " + steps[current].getAttribute("data-step-title");
      bar.style.transform = "scaleX(" + ((current + 1) / steps.length).toFixed(4) + ")";
      if (focus) {
        var first = steps[current].querySelector("input:not([type=hidden]), select, textarea");
        if (first) { first.focus({ preventScroll: true }); }
        var top = form.getBoundingClientRect().top + window.pageYOffset - 110;
        if (window.pageYOffset > top) { window.scrollTo(0, top); }
      }
    }

    next.addEventListener("click", function () {
      if (next.disabled) { return; }
      clearErrors(form);
      var bad = validate(steps[current]);
      if (bad) {
        show(status, "err", "Please check the highlighted fields to continue.");
        bad.focus();
        return;
      }
      var to = current + 1;
      var saving = current === 0 && form.getAttribute("data-save") === "first-step" ? saveFirstStep(form) : null;
      if (!saving) {
        show(status, "", "");
        go(to, true);
        return;
      }
      // Never a trap: on to step 2 when the save answers, fails, or takes
      // longer than NEXT_WAIT, whichever comes first; a slow save carries on
      // in the background. No error is shown for a save; the final send
      // carries every answer anyway.
      var label = next.textContent;
      var moved = false;
      next.disabled = true;
      next.textContent = "Saving…";
      show(status, "busy", "Saving…");
      var move = function () {
        if (moved) { return; }
        moved = true;
        next.disabled = false;
        next.textContent = label;
        show(status, "", "");
        go(to, true);
      };
      saving.then(move, move);
      setTimeout(move, NEXT_WAIT);
    });
    back.addEventListener("click", function () {
      clearErrors(form);
      show(status, "", "");
      go(current - 1, true);
    });
    form.addEventListener("reset", function () { setTimeout(function () { go(0, false); }, 0); });

    go(0, false);
    return {
      showStepOf: function (el) {
        Array.prototype.forEach.call(steps, function (s, n) { if (s.contains(el)) { go(n, false); } });
      },
      onLast: function () { return current === steps.length - 1; },
      next: function () { next.click(); }
    };
  }

  /* Save after step 1 (strategy-call forms, Valentine 30 Nov 2026): the name,
     phone and email go to the CRM as the visitor moves on to step 2, so a lead
     who wanders off is not lost; the final send fills in the rest. site-form
     answers the first save with a draft token, and every later save and the
     final send use it, so going back to change a detail (or reloading the
     page) updates the same lead instead of making a second one. The token is
     kept in this tab only, with its expiry, never the answers themselves. The
     contract is in forms.md. A save never shows an error: if it fails, the
     final send simply goes as it always has. */
  var DRAFT_WAIT = 12000;   // the final send waits this long for a save
  var NEXT_WAIT = 4000;     // Next waits this long, then moves on
  var DRAFT_LIFE = 7 * 24 * 3600 * 1000;
  var DRAFT_LABELS = ["First name", "Last name", "Phone", "Email"];

  /* Pre-warm (vance's tests, 30 Nov 2026: a real Turnstile token took 5.5 to
     12 s, so Next sat on "Saving…"). The check starts in the background as
     the visitor begins step 1, and the step-1 save uses that token if it is
     under 4 minutes old and unused (a token works once, and lives five
     minutes). At most two per page view: the first, and one more if the
     first was used, failed or went stale. The box is still removed once it
     answers (captchaToken does that). */
  var WARM_AGE = 4 * 60 * 1000;

  function setupWarm(form) {
    var first = form.querySelector(".form-step[data-step='1']");
    if (!first) { return; }
    form.warmCount = 0;
    var warm = function () {
      var w = form.warm;
      if (w && !w.used && (w.pending || (w.token && Date.now() - w.at < WARM_AGE))) { return; }
      if (form.warmCount >= 2 || form.draftDone) { return; }
      form.warmCount++;
      w = form.warm = { token: "", at: 0, used: false, pending: true };
      w.ready = captchaToken(form).then(function (t) {
        w.token = t || "";
        w.at = Date.now();
        w.pending = false;
      });
    };
    first.addEventListener("focusin", warm);
    first.addEventListener("input", warm);
  }

  // The pre-warmed token if it is fresh and unused (waiting for one still on
  // its way rather than drawing a second check over it); otherwise a new one.
  function saveToken(form) {
    // Once the final send has begun it makes its own check, and a second box
    // drawn now would wipe its one, so a save without a usable pre-warmed
    // token then goes without (site-form refuses it; the final send has it all).
    var fresh = function () { return form.sending ? "" : captchaToken(form); };
    var w = form.warm;
    if (!w || w.used) { return Promise.resolve(fresh()); }
    return w.ready.then(function () {
      if (w.used || !w.token || Date.now() - w.at >= WARM_AGE) { return fresh(); }
      w.used = true;
      return w.token;
    });
  }

  function draftKey(form) { return "gvn-draft:" + form.getAttribute("data-form"); }

  function readDraft(form) {
    try {
      var d = JSON.parse(sessionStorage.getItem(draftKey(form)) || "null");
      if (d && typeof d.draft === "string" && d.draft && typeof d.expires === "number" && d.expires > Date.now()) { return d; }
      sessionStorage.removeItem(draftKey(form));
    } catch (e) { /* storage blocked: the token lives in memory only */ }
    return null;
  }

  // draft_expires as an ISO date or a Unix time; never kept past 7 days.
  function draftExpiry(v) {
    var cap = Date.now() + DRAFT_LIFE;
    var t = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(v || "");
    return isFinite(t) && t > 0 ? Math.min(t, cap) : cap;
  }

  function holdDraft(form, draft, expires) {
    if (form.draftDone) { return; }  // a late answer after the form was sent
    form.draft = { draft: draft, expires: draftExpiry(expires) };
    try { sessionStorage.setItem(draftKey(form), JSON.stringify(form.draft)); } catch (e) { /* memory only */ }
  }

  function dropDraft(form) {
    form.draft = null;
    try { sessionStorage.removeItem(draftKey(form)); } catch (e) { /* nothing to clear */ }
  }

  function liveDraft(form) {
    if (form.draft && !(form.draft.expires > Date.now())) { dropDraft(form); }
    return form.draft ? form.draft.draft : "";
  }

  // The final send waits for a save still on its way, at most DRAFT_WAIT.
  function draftSettled(form) {
    if (!form.draftChain || !form.draftPending) { return Promise.resolve(); }
    return Promise.race([form.draftChain, new Promise(function (ok) { setTimeout(ok, DRAFT_WAIT); })]);
  }

  // Returns a promise while a save is sent, or null when there is nothing to
  // save (the same details as last time, or the honeypot is filled).
  function saveFirstStep(form) {
    var trap = form.querySelector("input[name=website]");
    if (trap && trap.value) { return null; }
    var fields = {};
    DRAFT_LABELS.forEach(function (label) {
      var el = form.querySelector("[data-label='" + label + "']");
      fields[label] = el ? (el.value || "").trim() : "";
    });
    var sig = JSON.stringify(fields);
    if (sig === form.draftSaved || sig === form.draftPending) { return null; }
    var code = campaignCode();
    if (code) { fields["Campaign code"] = code; }
    var key = form.getAttribute("data-form");
    var gen = form.draftGen || 0;  // changes when the form is cleaned after a send
    var current = function () { return gen === (form.draftGen || 0); };

    var start = function () {
      return saveToken(form).then(function (token) {
        var body = { form: key, save: "start", fields: fields, page: location.pathname };
        if (token) { body.turnstile = token; }
        return send(body);
      }).then(function (res) {
        if (!res.ok) { throw new Error("HTTP " + res.status); }
        return res.json();
      }).then(function (j) {
        if (!j || typeof j.draft !== "string" || !j.draft) { throw new Error("no draft"); }
        if (!current()) { return; }
        holdDraft(form, j.draft, j.draft_expires);
        form.draftSaved = sig;
      });
    };
    var run = function () {
      if (sig === form.draftSaved) { return; }
      var draft = liveDraft(form);
      if (!draft) { return start(); }
      return send({ form: key, save: "update", draft: draft, fields: fields }).then(function (res) {
        if (res.ok) { if (current()) { form.draftSaved = sig; } return; }
        return res.json().catch(function () { return {}; }).then(function (j) {
          // The token ran out or is not known: a new lead, from the start.
          if (res.status === 403 && j && j.code === "draft") { dropDraft(form); return start(); }
          throw new Error("HTTP " + res.status);
        });
      });
    };

    // One save at a time, in order: a second Next waits for the first, so it
    // has the token and updates rather than starting another lead.
    form.draftPending = sig;
    form.draftChain = (form.draftChain || Promise.resolve()).then(run).catch(function () { /* the final send carries it */ })
      .then(function () { if (form.draftPending === sig) { form.draftPending = ""; } });
    return form.draftChain;
  }

  function finish(form, status) {
    var note = form.photoNote || "";
    form.photoNote = "";
    show(status, "ok", (form.getAttribute("data-success") || "Thank you. We'll be in touch soon.") + (note ? " " + note : ""));
    var go = form.getAttribute("data-redirect");
    rememberForBooking(form);
    // The draft token has done its job: forget it here and in this tab.
    form.draftDone = true;
    form.draftSaved = "";
    dropDraft(form);
    if (!go) { form.reset(); return; }
    // On its way to the next page (Valentine, 30 Nov 2026: the strategy form
    // flashed back to step 1 before the calendar, because the reset here sent
    // it to the first step). So no reset and no change of step: the thank-you
    // stays where it is, with every button off so nothing is sent twice. The
    // form is cleared when the visitor comes back to it (cleanAfterSent).
    form.leaving = true;
    try { sessionStorage.setItem(sentKey(form), "1"); } catch (e) { /* the bfcache case still works */ }
    Array.prototype.forEach.call(form.querySelectorAll("button"), function (b) { b.disabled = true; });
    // Long enough to read the photo note before the thank-you page.
    form.leaveTimer = setTimeout(function () { location.assign(go); }, note ? 9000 : 1200);
  }

  function sentKey(form) { return "gvn-sent:" + form.getAttribute("data-form"); }

  function show(el, kind, text) {
    if (!el) { return; }
    el.className = "form-status" + (kind ? " is-" + kind : "");
    el.textContent = text;
  }

  /* Each control carries data-label: the exact question wording from the
     old Wix form. That wording is the key the CRM reads, so it must not be
     "tidied". Checkbox groups with the same data-label are joined. */
  // ?c=CODE, or utm_campaign=CODE, from this page's own address; the same
  // rule the CRM uses for a code (2 to 24 letters, numbers, - or _).
  function campaignCode() {
    var q = new URLSearchParams(location.search);
    var v = (q.get("c") || q.get("utm_campaign") || "").trim();
    return /^[A-Za-z0-9][A-Za-z0-9_-]{1,23}$/.test(v) ? v : "";
  }

  /* A campaign link that lands on a page with no form (the home page, say)
     lost its code at the first click (found 5 Nov 2026). The code now rides
     along on the visitor's own clicks: every link to another page of this
     site gets ?c=CODE, so the form page reads it from its own address as
     before. Nothing is stored on the device, so the privacy policy's line
     about campaign codes stays true. Never on /letter, where ?c= is one
     household's letter code, not a campaign. */
  (function carryCampaign() {
    if (document.querySelector("[data-letter]")) { return; }
    var code = campaignCode();
    if (!code) { return; }
    Array.prototype.forEach.call(document.querySelectorAll("a[href]"), function (a) {
      var u;
      try { u = new URL(a.getAttribute("href"), location.href); } catch (err) { return; }
      if (u.origin !== location.origin || u.pathname === "/letter" || u.searchParams.has("c")) { return; }
      if (u.pathname === location.pathname && u.hash) { return; }
      u.searchParams.set("c", code);
      a.setAttribute("href", u.pathname + u.search + u.hash);
    });
  })();

  function collect(form) {
    var out = {};
    var controls = form.querySelectorAll("[data-label]");
    Array.prototype.forEach.call(controls, function (el) {
      var label = el.getAttribute("data-label");
      var value;
      if (el.type === "checkbox") {
        if (el.hasAttribute("data-group")) {
          if (!el.checked) { return; }
          out[label] = out[label] ? out[label] + ", " + el.value : el.value;
          return;
        }
        value = el.checked ? "Yes" : "No";
      } else if (el.type === "file") {
        var names = [];
        for (var i = 0; i < el.files.length; i++) { names.push(el.files[i].name); }
        value = names.join(", ");
      } else {
        value = (el.value || "").trim();
      }
      if (value === "" && out[label] !== undefined) { return; }
      out[label] = value;
    });
    return out;
  }

  function validate(form) {
    var first = null;
    var controls = form.querySelectorAll("input, select, textarea");
    Array.prototype.forEach.call(controls, function (el) {
      if (el.name === "website" || el.type === "hidden") { return; }
      var msg = "";
      if (el.type === "checkbox") {
        if (el.required && !el.checked) { msg = "Please tick this box to continue."; }
      } else if (el.required && !(el.value || "").trim()) {
        msg = "This field is required.";
      } else if (el.type === "email" && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())) {
        msg = "Please enter a valid email address.";
      } else if (el.type === "tel" && el.value && el.value.replace(/[^0-9]/g, "").length < 7) {
        msg = "Please enter a valid phone number.";
      } else if (el.type === "file" && el.files && el.getAttribute("data-max")) {
        if (el.files.length > parseInt(el.getAttribute("data-max"), 10)) {
          msg = "Please choose up to " + el.getAttribute("data-max") + " photos.";
        }
      }
      if (msg) {
        markError(el, msg);
        if (!first) { first = el; }
      }
    });
    return first;
  }

  // The first required box in `scope`, in page order, that is still empty
  // (an unticked required tick box counts). Only boxes the visitor can see.
  function firstGap(scope) {
    var controls = scope.querySelectorAll("input[required], select[required], textarea[required]");
    for (var i = 0; i < controls.length; i++) {
      var el = controls[i];
      if (el.disabled || el.type === "hidden" || el.name === "website" || !el.getClientRects().length) { continue; }
      if (el.type === "checkbox" ? !el.checked : !(el.value || "").trim()) { return el; }
    }
    return null;
  }

  function markError(el, msg) {
    el.setAttribute("aria-invalid", "true");
    var box = el.closest(".field") || el.parentNode;
    var p = document.createElement("p");
    p.className = "error-text";
    p.id = (el.id || el.name) + "-error";
    p.textContent = msg;
    box.appendChild(p);
    var described = el.getAttribute("aria-describedby");
    el.setAttribute("aria-describedby", described ? described + " " + p.id : p.id);
  }

  function clearErrors(form) {
    Array.prototype.forEach.call(form.querySelectorAll(".error-text"), function (p) {
      var el = form.querySelector("[aria-describedby~='" + p.id + "']");
      if (el) {
        var rest = el.getAttribute("aria-describedby").split(" ").filter(function (x) { return x !== p.id; }).join(" ");
        if (rest) { el.setAttribute("aria-describedby", rest); } else { el.removeAttribute("aria-describedby"); }
        el.removeAttribute("aria-invalid");
      }
      p.parentNode.removeChild(p);
    });
  }

  /* ---- Your agreement (/agreement/?t=...) ----
     The client's own page for the agreement we emailed: read it, accept it, or
     cancel it. Everything goes through the client-agreement function with the
     link's token; nothing is decided here. Text is set with textContent, never
     innerHTML, because the names come from the database. */
  var agrBox = document.getElementById("agreement");
  if (agrBox) setupAgreement(agrBox);

  function setupAgreement(box) {
    var AGR = "https://bkgjoztepcdranhbaurx.supabase.co/functions/v1/client-agreement";
    var params = new URLSearchParams(location.search);
    var token = params.get("t") || "";
    function h(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }
    function clear() { while (box.firstChild) box.removeChild(box.firstChild); }
    function money(n) { return "\u00a3" + Number(n || 0).toLocaleString("en-GB"); }
    function call(action, extra) {
      var body = { action: action, token: token };
      for (var k in extra) body[k] = extra[k];
      return fetch(AGR, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok && !j.error) j.error = "Something went wrong."; return j; }); })
        .catch(function () { return { error: "We could not reach our server. Please check your connection and try again." }; });
    }
    function fail(msg) {
      clear();
      var c = h("div", "agr-card");
      c.appendChild(h("h2", null, "We could not open this agreement"));
      c.appendChild(h("p", null, msg || "This link is not valid. Please use the link in our most recent email, or contact us."));
      box.appendChild(c);
    }
    function bank(v) {
      var b = h("div", "agr-bank");
      b.appendChild(h("p", "agr-bank-t", "Pay the Reservation Fee of " + money(v.reservation) + " by bank transfer"));
      [["Account name", v.bank.name], ["Sort code", v.bank.sort], ["Account number", v.bank.account], ["Reference", v.bank.reference]]
        .forEach(function (r) {
          var row = h("div", "agr-bank-r");
          row.appendChild(h("span", null, r[0]));
          row.appendChild(h("b", null, r[1]));
          b.appendChild(row);
        });
      b.appendChild(h("p", "agr-note", "Use your first name, or your company name if you are buying through one, as the reference."));
      return b;
    }
    function render(v) {
      clear();
      var c = h("div", "agr-card");
      c.appendChild(h("p", "eyebrow", "Agreement " + v.reference));
      c.appendChild(h("h2", null, v.packageName));
      var facts = h("dl", "agr-facts");
      [["Total fee", money(v.total)], ["Reservation Fee", money(v.reservation)],
       ["Balance", money(v.balance) + ", due " + v.balanceWhen], ["Sent", v.sentOn]].forEach(function (r) {
        facts.appendChild(h("dt", null, r[0])); facts.appendChild(h("dd", null, r[1]));
      });
      c.appendChild(facts);
      if (v.pdf) {
        var a = h("a", "btn btn--ghost", "Download your agreement (PDF)");
        a.href = v.pdf; a.target = "_blank"; a.rel = "noopener";
        c.appendChild(a);
      }
      box.appendChild(c);

      if (v.status === "cancelled") {
        var x = h("div", "agr-card agr-done");
        x.appendChild(h("h2", null, "This agreement was cancelled"));
        x.appendChild(h("p", null, "Cancelled " + v.cancelledAt + ". We have emailed you to confirm it."));
        box.appendChild(x);
        return;
      }

      var act = h("div", "agr-card");
      if (v.acceptedAt) {
        act.appendChild(h("h2", null, "You accepted this agreement"));
        act.appendChild(h("p", null, "Accepted " + v.acceptedAt + ". We have emailed you to confirm it."));
        if (!v.paid) act.appendChild(bank(v));
      } else if (v.canAccept) {
        act.appendChild(h("h2", null, "Accept your agreement"));
        act.appendChild(h("p", null, "Please read the agreement first. No signature is needed: pressing I accept records your acceptance, with the date and time."));
        var lab = h("label", "agr-check");
        var cb = document.createElement("input"); cb.type = "checkbox";
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(" I have read the agreement and I accept its terms."));
        act.appendChild(lab);
        var go = h("button", "btn btn--gold", "I accept");
        go.type = "button"; go.disabled = true;
        cb.addEventListener("change", function () { go.disabled = !cb.checked; });
        var msg = h("p", "agr-note");
        go.addEventListener("click", function () {
          go.disabled = true; go.textContent = "Recording…";
          call("accept").then(function (r) {
            if (r.ok) { load(); } else { go.disabled = false; go.textContent = "I accept"; msg.textContent = r.error; }
          });
        });
        act.appendChild(go);
        act.appendChild(msg);
        if (!v.paid) {
          act.appendChild(h("p", "agr-note", "Once you have accepted, pay the Reservation Fee by bank transfer. The details will appear here and in our email."));
        }
      } else if (v.paid) {
        act.appendChild(h("h2", null, "Your agreement is in place"));
        act.appendChild(h("p", null, "We have received your Reservation Fee. Your agreement is in force."));
      }
      if (act.childNodes.length) box.appendChild(act);

      if (v.canCancel) {
        var cc = h("div", "agr-cancel");
        var open = h("button", "agr-link", "Cancel this agreement");
        open.type = "button";
        var panel = h("div", "agr-cancel-p");
        panel.hidden = true;
        panel.appendChild(h("p", null, v.cancelUntil
          ? "If you are buying as an individual, you can cancel within 14 days, until " + v.cancelUntil + ". After that, clause 7 of the agreement applies."
          : "If you are buying as an individual, you can cancel within 14 days of our confirmation email."));
        var why = document.createElement("textarea");
        why.rows = 3; why.placeholder = "Your reason (optional)"; why.maxLength = 1000;
        why.setAttribute("aria-label", "Your reason (optional)");
        panel.appendChild(why);
        var yes = h("button", "btn btn--dark", "Confirm cancellation");
        yes.type = "button";
        var cmsg = h("p", "agr-note");
        yes.addEventListener("click", function () {
          yes.disabled = true; yes.textContent = "Cancelling…";
          call("cancel", { reason: why.value.trim() }).then(function (r) {
            if (r.ok) { load(); } else { yes.disabled = false; yes.textContent = "Confirm cancellation"; cmsg.textContent = r.error; }
          });
        });
        panel.appendChild(yes);
        panel.appendChild(cmsg);
        open.addEventListener("click", function () { panel.hidden = !panel.hidden; });
        cc.appendChild(open);
        cc.appendChild(panel);
        box.appendChild(cc);
      }
    }
    function load() {
      call("view").then(function (v) { if (v && v.ok) render(v); else fail(v && v.error); });
    }
    if (!/^[0-9a-f-]{36}$/i.test(token)) { fail(); return; }
    load();
  }

  /* ---- Your deal agreement (/deal-agreement/?t=...) ----
     The single deal page: the Single Deal Sourcing Agreement or the NDA made
     in GVN Ops. Read it, and accept it where online acceptance is on. Goes
     through the single-deal function with the link's token; nothing is decided
     here. Separate from /agreement/ (the packages), which it must not touch.
     Text is set with textContent, never innerHTML: the names come from the
     database. */
  var dealBox = document.getElementById("deal-agreement");
  if (dealBox) setupDealAgreement(dealBox);

  function setupDealAgreement(box) {
    var FN = "https://bkgjoztepcdranhbaurx.supabase.co/functions/v1/single-deal";
    var EMAIL = "invest@gvnestateinvest.com";
    var token = new URLSearchParams(location.search).get("t") || "";
    var loadedAt = 0;
    function h(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }
    function clear() { while (box.firstChild) box.removeChild(box.firstChild); }
    function money(n) {
      return "£" + Math.round(Number(n) || 0).toLocaleString("en-GB", { maximumFractionDigits: 0 });
    }
    function day(iso) {
      var d = new Date(iso);
      if (!iso || isNaN(d)) return "";
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
    }
    function call(action) {
      return fetch(FN, { method: "POST", headers: { "Content-Type": "application/json" },
                         body: JSON.stringify({ action: action, token: token }) })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            j = j || {};
            j._status = r.status;
            if (!r.ok && !j.error) j.error = "Something went wrong.";
            return j;
          });
        })
        .catch(function () { return { _status: 0, error: "We could not reach our server. Please check your connection and try again." }; });
    }
    function contactLine(before) {
      var p = h("p", null, before);
      var a = h("a", null, EMAIL);
      a.href = "mailto:" + EMAIL;
      p.appendChild(a);
      p.appendChild(document.createTextNode("."));
      return p;
    }
    function notValid() {
      clear();
      var c = h("div", "agr-card");
      c.appendChild(h("h2", null, "This link is not valid"));
      c.appendChild(contactLine("Please use the link in our most recent email, or contact us at "));
      box.appendChild(c);
    }
    function failed(msg) {
      clear();
      var c = h("div", "agr-card");
      c.appendChild(h("h2", null, "We could not open this agreement"));
      c.appendChild(h("p", null, msg || "Something went wrong."));
      c.appendChild(contactLine("If this keeps happening, contact us at "));
      box.appendChild(c);
    }
    function pdfLink(v) {
      var a = h("a", "btn btn--ghost", "Read the agreement (PDF)");
      a.href = v.pdf_url; a.target = "_blank"; a.rel = "noopener";
      /* The PDF link is short-lived: if the page has been open a while, get a
         fresh one first. The tab is opened during the click so it is not
         blocked as a pop-up. */
      a.addEventListener("click", function (e) {
        if (Date.now() - loadedAt < 5 * 60 * 1000) return;
        e.preventDefault();
        var w = window.open("about:blank", "_blank");
        call("view").then(function (n) {
          if (n && n.pdf_url) {
            v.pdf_url = a.href = n.pdf_url; loadedAt = Date.now();
            if (w) { w.opener = null; w.location.href = n.pdf_url; } else { location.href = n.pdf_url; }
          } else if (w) { w.close(); }
        });
      });
      return a;
    }
    function render(v, justAccepted) {
      clear();
      var deal = v.kind === "single_deal";
      var name = v.company_name || "Your company";
      var c = h("div", "agr-card");
      c.appendChild(h("p", "eyebrow", "Agreement " + (v.reference || "")));
      c.appendChild(h("h2", null, v.title || (deal ? "Single Deal Sourcing Agreement" : "Non-Disclosure Agreement")));
      if (v.draft && v.stamp) c.appendChild(h("p", "agr-stamp", v.stamp));
      var facts = h("dl", "agr-facts");
      var rows = [["Company", v.company_name]];
      if (deal) {
        rows.push(["Property", v.property]);
        if (v.agreed_price != null) rows.push(["Agreed price", money(v.agreed_price)]);
        if (v.fee != null) rows.push(["Fixed fee", money(v.fee)]);
      }
      if (v.sent_at) rows.push(["Sent", day(v.sent_at)]);
      rows.forEach(function (r) {
        if (!r[1]) return;
        facts.appendChild(h("dt", null, r[0])); facts.appendChild(h("dd", null, r[1]));
      });
      c.appendChild(facts);
      if (v.pdf_url) c.appendChild(pdfLink(v));
      box.appendChild(c);

      var act = h("div", "agr-card");
      if (v.status === "cancelled") {
        act.className = "agr-card agr-done";
        act.appendChild(h("h2", null, "This agreement was cancelled"));
        act.appendChild(contactLine("It can no longer be accepted. If you have a question about it, contact us at "));
      } else if (v.status === "accepted" || v.accepted_at) {
        act.className = "agr-card agr-done";
        act.appendChild(h("h2", null, justAccepted ? "Thank you, your acceptance is recorded" : "This agreement has been accepted"));
        act.appendChild(h("p", null, name + " accepted this agreement on " + day(v.accepted_at) + "."));
        if (justAccepted) act.appendChild(h("p", null, "We will be in touch about the next steps. Keep the link in our email if you want to read the agreement again."));
      } else if (v.status === "sent" && v.online_accept) {
        act.appendChild(h("h2", null, "Accept the agreement"));
        act.appendChild(h("p", null, "Please read the agreement first. No signature is needed: pressing I accept records the acceptance, with the date and time."));
        act.appendChild(h("p", null, "By pressing I accept, " + name + " agrees to the " + (v.title || "agreement") + " (reference " + (v.reference || "") + ")."));
        var lab = h("label", "agr-check");
        var cb = document.createElement("input"); cb.type = "checkbox";
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(" I have read the agreement and I accept its terms."));
        act.appendChild(lab);
        var go = h("button", "btn btn--gold", "I accept");
        go.type = "button"; go.disabled = true;
        cb.addEventListener("change", function () { go.disabled = !cb.checked; });
        var msg = h("p", "agr-note");
        go.addEventListener("click", function () {
          go.disabled = true; cb.disabled = true; go.textContent = "Recording…";
          call("accept").then(function (r) {
            if (r && r.ok) {
              v.status = "accepted"; v.accepted_at = r.accepted_at || new Date().toISOString();
              render(v, true);
            } else if (r && r._status === 409) {
              load();
            } else {
              go.disabled = false; cb.disabled = false; go.textContent = "I accept";
              msg.textContent = (r && r.error) || "Something went wrong. Please try again.";
            }
          });
        });
        act.appendChild(go);
        act.appendChild(msg);
      } else if (v.status === "sent") {
        act.appendChild(h("h2", null, "How to accept"));
        act.appendChild(h("p", null, "To accept, reply to our email confirming you accept, or sign and return it."));
      } else {
        act.appendChild(contactLine("This agreement is not ready to accept yet. If you have a question, contact us at "));
      }
      box.appendChild(act);
      if (justAccepted) { try { act.scrollIntoView({ block: "nearest" }); } catch (e) {} }
    }
    function load() {
      call("view").then(function (v) {
        if (v && v._status === 200 && v.kind) { loadedAt = Date.now(); render(v, false); }
        else if (v && (v._status === 404 || v._status === 400)) notValid();
        else failed(v && v.error);
      });
    }
    if (!/^[0-9a-f-]{36}$/i.test(token)) { notValid(); return; }
    load();
  }

  /* ------------------------------------------------ 3. a reply to a letter
     The QR code opens /letter?c=CODE&s=q; the printed link is /letter, where
     the code is typed. The code is sent once, then taken out of the address
     bar so it isn't bookmarked or shared. "Stop the letters" sends opt_out,
     which puts the address on GVN's do-not-contact list. */
  var letter = document.querySelector("[data-letter]");
  if (letter) {
    var lform = letter.querySelector("[data-letter-form]");
    var lknown = letter.querySelector("[data-letter-known]");
    var lstatus = lform.querySelector(".form-status");
    var kstatus = letter.querySelector("[data-letter-status]");
    var stop = letter.querySelector("[data-letter-stop]");
    var code = "";
    var send = function (c, via) {
      return fetch(LETTER_ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: c, via: via })
      }).then(function (r) { return r.json(); }).catch(function () { return { ok: false }; });
    };
    var say = function (el, cls, text) { el.className = "form-status " + cls; el.textContent = text; };
    var tryCode = function (c, via) {
      c = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (c.length !== 6) { lform.hidden = false; say(lstatus, "is-err", "The code is six letters and numbers. Please check it and try again."); return; }
      say(lstatus, "is-busy", "Checking…");
      send(c, via).then(function (r) {
        if (r && r.ok && r.known) {
          code = c; lform.hidden = true; lknown.hidden = false;
          var hd = lknown.querySelector("h2"); if (hd) { hd.setAttribute("tabindex", "-1"); hd.focus(); }
        } else if (r && r.ok) {
          lform.hidden = false;
          say(lstatus, "is-err", "We couldn't find that code. Please check it, or call or email us and we'll help.");
        } else {
          lform.hidden = false;
          say(lstatus, "is-err", "Sorry, something went wrong. Please try again, or call or email us.");
        }
      });
    };
    lform.addEventListener("submit", function (e) { e.preventDefault(); tryCode(lform.code.value, "link"); });
    stop.addEventListener("click", function () {
      stop.disabled = true; say(kstatus, "is-busy", "Saving…");
      send(code, "opt_out").then(function (r) {
        if (r && r.ok && r.known) {
          say(kstatus, "is-ok", "Done. This address is on our do-not-contact list, and you won't receive any more letters from us.");
          stop.textContent = "Letters stopped";
        } else {
          stop.disabled = false;
          say(kstatus, "is-err", "Sorry, that didn't save. Please try again, or call or email us and we'll stop the letters.");
        }
      });
    });
    var q = new URLSearchParams(location.search);
    var given = q.get("c");
    if (given) {
      try { history.replaceState(null, "", location.pathname); } catch (err) { /* keep the address as it is */ }
      tryCode(given, q.get("s") === "q" ? "qr" : "link");
    } else {
      lform.hidden = false;
    }
  }
})();

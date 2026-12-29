/* EmberNest Labs – interactions */
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Year
  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  // Sticky nav background
  const nav = document.querySelector(".nav");
  const toTop = document.querySelector(".to-top");
  const onScroll = () => {
    nav.classList.toggle("is-scrolled", window.scrollY > 20);
    if (toTop) toTop.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.8);
  };
  if (toTop) toTop.addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    history.replaceState(null, "", location.pathname + location.search);
    document.querySelector(".brand").focus({ preventScroll: true });
  });

  // Keep the button above the cookie banner while the banner is open
  const consent = document.getElementById("consent");
  if (toTop && consent) {
    const place = () => {
      const open = !consent.hidden && window.innerWidth < 980;
      toTop.style.bottom = open ? `${consent.offsetHeight + 36}px` : "";
    };
    new MutationObserver(place).observe(consent, { attributes: true, attributeFilter: ["hidden"] });
    if ("ResizeObserver" in window) new ResizeObserver(place).observe(consent);
    window.addEventListener("resize", place);
    place();
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mobile menu
  const toggle = document.querySelector(".nav__toggle");
  const menu = document.getElementById("nav-menu");
  const setMenu = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("is-open", open);
  };
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));

  // Reveal on scroll
  const items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("is-visible"));
  }

  // Ember particles in hero
  const canvas = document.querySelector(".hero__embers");
  if (canvas && !reduce) {
    const ctx = canvas.getContext("2d");
    let w, h, dpr, parts = [], running = true;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, w / 18));
      parts = Array.from({ length: n }, () => spawn(true));
    };
    const spawn = (anywhere) => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: Math.random() * 1.8 + 0.6,
      vy: Math.random() * 0.5 + 0.2,
      vx: (Math.random() - 0.5) * 0.25,
      a: Math.random() * 0.6 + 0.25,
      hue: Math.random() < 0.8 ? 28 + Math.random() * 14 : 208,
      t: Math.random() * Math.PI * 2,
    });
    const tick = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.t += 0.02; p.y -= p.vy; p.x += p.vx + Math.sin(p.t) * 0.2;
        if (p.y < -10) Object.assign(p, spawn(false));
        const fade = Math.min(1, p.y / (h * 0.4));
        ctx.beginPath();
        ctx.fillStyle = `hsla(${p.hue}, 100%, 62%, ${p.a * fade})`;
        ctx.shadowColor = `hsla(${p.hue}, 100%, 60%, 0.9)`;
        ctx.shadowBlur = 8;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(tick);
    };
    resize();
    window.addEventListener("resize", resize);
    new IntersectionObserver(([e]) => {
      const was = running; running = e.isIntersecting;
      if (running && !was) tick();
    }).observe(canvas);
    tick();
  }

  // Contact form (Web3Forms + hCaptcha + honeypot)
  const form = document.getElementById("contact-form");
  if (form) {
    const status = form.querySelector(".form__status");
    const btn = form.querySelector('button[type="submit"]');
    const say = (msg, cls) => { status.textContent = msg; status.className = "form__status " + (cls || ""); };
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      let ok = true;
      form.querySelectorAll(".field").forEach((f) => {
        const input = f.querySelector("input, textarea");
        const v = input.value.trim();
        const bad = !v || (input.minLength > 0 && v.length < input.minLength) || (input.type === "email" && !emailRe.test(v));
        f.classList.toggle("is-invalid", bad);
        if (bad) ok = false;
      });
      if (!ok) { say("Please fill in a valid email, a subject and a description.", "err"); return; }

      const data = Object.fromEntries(new FormData(form));
      if (data.botcheck) return; // honeypot tripped: silently drop
      if (!data["h-captcha-response"]) { say("Please complete the captcha.", "err"); return; }
      if (!data.access_key || data.access_key.startsWith("YOUR_")) {
        say("The contact form is not configured yet. Please try again later.", "err"); return;
      }

      btn.disabled = true; say("Sending…");
      try {
        const res = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ ...data, replyto: data.email }),
        });
        const json = await res.json();
        if (json.success) {
          form.reset();
          if (window.hcaptcha) window.hcaptcha.reset();
          say("Thanks! Your message has been sent. We'll get back to you by email.", "ok");
          document.dispatchEvent(new CustomEvent("contact:sent"));
        } else {
          say(json.message || "Something went wrong. Please try again.", "err");
        }
      } catch {
        say("Network error. Please check your connection and try again.", "err");
      } finally {
        btn.disabled = false;
      }
    });
  }
})();

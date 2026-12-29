/* EmberNest Labs – WebMCP tools for AI agents.
   Exposes the site's catalog and contact form to browser agents that support
   navigator.modelContext (WebMCP). Does nothing in browsers without it. */
(() => {
  const mc = navigator.modelContext;
  if (!mc) return;

  let catalogPromise;
  const catalog = () => (catalogPromise ||= fetch("/apps.json").then((r) => r.json()));
  const text = (value) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
  const brief = (it) => ({ id: it.id, name: it.name, type: it.type, status: it.status, summary: it.summary, google_play: it.google_play });
  const SECTIONS = ["games", "apps", "ev-mcp", "about", "contact"];

  const tools = [
    {
      name: "list_products",
      description: "List EmberNest Labs games, apps and developer tools. Optionally filter by type (game, app, developer_tool) or status (available, coming_soon, in_development).",
      inputSchema: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["game", "app", "developer_tool"], description: "Only return this kind of product." },
          status: { type: "string", enum: ["available", "coming_soon", "in_development"], description: "Only return products with this status." },
        },
      },
      annotations: { readOnlyHint: true },
      async execute({ type, status } = {}) {
        const d = await catalog();
        return text(d.items.filter((i) => (!type || i.type === type) && (!status || i.status === status)).map(brief));
      },
    },
    {
      name: "get_product",
      description: "Get full details of one EmberNest Labs product (description, genres, language, price model, Google Play link). Accepts the product id from list_products or part of its name.",
      inputSchema: {
        type: "object",
        properties: { query: { type: "string", description: "Product id (e.g. com.embernest.multicalc) or name (e.g. 'EV Atlas')." } },
        required: ["query"],
      },
      annotations: { readOnlyHint: true },
      async execute({ query }) {
        const d = await catalog();
        const q = String(query || "").toLowerCase().trim();
        const it = d.items.find((i) => i.id.toLowerCase() === q) ||
          d.items.find((i) => i.name.toLowerCase().includes(q) || (i.name_en || "").toLowerCase().includes(q));
        return text(it || `No product matches "${query}". Call list_products to see all ids.`);
      },
    },
    {
      name: "show_section",
      description: "Scroll the page to a section so the user can see it: games, apps, ev-mcp, about or contact.",
      inputSchema: {
        type: "object",
        properties: { section: { type: "string", enum: SECTIONS } },
        required: ["section"],
      },
      annotations: { readOnlyHint: true },
      async execute({ section }) {
        const el = document.getElementById(section);
        if (!el) return text(`Unknown section. Use one of: ${SECTIONS.join(", ")}.`);
        el.scrollIntoView({ behavior: "smooth" });
        return text(`Showing the ${section} section.`);
      },
    },
    {
      name: "prefill_contact_form",
      description: "Fill in the EmberNest Labs contact form for the user. It does NOT send the message: the user must complete the captcha and press Send themselves. Only use with details the user has provided.",
      inputSchema: {
        type: "object",
        properties: {
          email: { type: "string", format: "email", description: "The user's email address, where the reply should go." },
          subject: { type: "string", minLength: 3, maxLength: 150, description: "Short subject line." },
          message: { type: "string", minLength: 10, maxLength: 5000, description: "The message body." },
        },
        required: ["email", "subject", "message"],
      },
      async execute({ email, subject, message }) {
        const form = document.getElementById("contact-form");
        if (!form) return text("Contact form not found on this page.");
        const set = (name, v) => {
          const el = form.elements[name];
          el.value = String(v ?? "").slice(0, el.maxLength > 0 ? el.maxLength : 5000);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        };
        set("email", email); set("subject", subject); set("message", message);
        document.getElementById("contact").scrollIntoView({ behavior: "smooth" });
        return text("The contact form is filled in. Ask the user to tick the captcha and press 'Send message' to send it.");
      },
    },
  ];

  try {
    if (typeof mc.registerTool === "function") tools.forEach((t) => mc.registerTool(t));
    else if (typeof mc.provideContext === "function") mc.provideContext({ tools });
  } catch (e) {
    console.warn("WebMCP registration failed", e);
  }
})();

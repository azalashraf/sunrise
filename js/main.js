(() => {
  "use strict";
  const config = window.SITE_CONFIG;
  const data = window.PRODUCTS_DATA;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const contact = config.contact;
  const phone = /^\+?[0-9]{7,15}$/.test(contact.phoneDial) ? "tel:" + contact.phoneDial : "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email) ? "mailto:" + contact.email : "";
  function safeHttps(value) {
    try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; }
    catch { return ""; }
  }
  function whatsapp(category) {
    if (!/^[1-9]\d{7,14}$/.test(contact.whatsappNumber)) return "";
    const message = "Hello " + config.companyName + ", I would like to inquire about " +
      (category || "your institutional products") + ". Please share the details and quotation.";
    return "https://wa.me/" + contact.whatsappNumber + "?text=" + encodeURIComponent(message);
  }
  function setLink(el, url) {
    el.href = url || "#contact";
    if (url.startsWith("https:")) { el.target = "_blank"; el.rel = "noopener noreferrer"; }
    else { el.removeAttribute("target"); el.removeAttribute("rel"); }
  }
  $$("[data-company]").forEach(el => el.textContent = config.companyName);
  $("[data-business]").textContent = config.businessType;
  $("#hero-heading").textContent = config.heroHeading;
  $("#hero-description").textContent = config.heroDescription;
  $("#year").textContent = new Date().getFullYear();
  $$("[data-contact]").forEach(el => {
    const value = contact[el.dataset.contact];
    el.textContent = value && !value.startsWith("[") ? value : "To be updated";
  });
  const links = { phone, whatsapp: whatsapp(), email, maps: safeHttps(contact.mapsUrl) };
  $$("[data-link]").forEach(el => {
    const url = links[el.dataset.link];
    if (!url) el.hidden = true;
    else setLink(el, url);
  });
  $$("[data-inquiry]").forEach(el => setLink(el, whatsapp() || email || phone));
  if (!phone && !email && !whatsapp()) {
    $("#contact-status").textContent = "Contact information will be available once confirmed.";
  }
  const mapUrl = safeHttps(contact.mapsEmbedSrc);
  if (mapUrl) {
    const parsed = new URL(mapUrl);
    if (["www.google.com","maps.google.com"].includes(parsed.hostname) && parsed.pathname.startsWith("/maps/embed")) {
      $("#map").src = mapUrl;
      $("#map").hidden = false;
    }
  }
  const menu = $("#menu"), nav = $("#nav-links");
  function closeMenu() {
    nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Open navigation");
  }
  menu.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
  $$("#nav-links a").forEach(a => a.addEventListener("click", closeMenu));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("open")) { closeMenu(); menu.focus(); }
  });
  const gallery = $("#gallery");
  $("#gallery-close").addEventListener("click", () => gallery.close());
  $("#gallery-inquiry").addEventListener("click", () => gallery.close());
  gallery.addEventListener("click", event => { if (event.target === gallery) gallery.close(); });

  const states = [];
  const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const imageCache = new Map();
  function checkImage(src) {
    if (!imageCache.has(src)) imageCache.set(src, new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(src);
      image.onerror = () => resolve(null);
      image.src = src;
    }));
    return imageCache.get(src);
  }
  function photoPaths(category) {
    const files = Array.isArray(category.images) ? category.images :
      Array.from({length: Math.max(0, Math.min(30, Number(category.totalImages) || 0))},
        (_, i) => (i + 1) + "." + config.carousel.imageExtension);
    return files.map(file => config.carousel.baseImagePath + "/" + category.slug + "/" + encodeURIComponent(file));
  }
  function renderSlide(state) {
    const hasPhoto = state.photos.length > 0;
    state.image.hidden = !hasPhoto;
    state.placeholder.hidden = hasPhoto;
    state.placeholder.textContent = "Product photographs coming soon";
    if (hasPhoto) {
      state.image.src = state.photos[state.index];
      state.image.alt = state.category.title + " — photo " + (state.index + 1);
    }
    state.controls.hidden = state.photos.length < 2;
    state.galleryButton.disabled = !hasPhoto;
    state.count.textContent = (state.index + 1) + " / " + state.photos.length;
    state.pause.textContent = state.paused ? "▶" : "Ⅱ";
    state.pause.setAttribute("aria-label", state.paused ? "Play slideshow" : "Pause slideshow");
    state.pause.setAttribute("aria-pressed", String(state.paused));
  }
  function step(state, direction) {
    if (state.photos.length < 2) return;
    state.index = (state.index + direction + state.photos.length) % state.photos.length;
    renderSlide(state);
  }
  async function loadPhotos(state) {
    if (state.loaded) return;
    state.loaded = true;
    const photos = await Promise.all(photoPaths(state.category).map(checkImage));
    state.photos = photos.filter(Boolean);
    renderSlide(state);
    const hero = $("#hero-image");
    if (hero.hidden && state.photos.length) {
      hero.src = state.photos[0];
      hero.alt = state.category.title + " catalogue photograph";
      hero.hidden = false;
    }
  }
  function galleryFor(state) {
    $("#gallery-title").textContent = state.category.title;
    const images = $("#gallery-images");
    images.replaceChildren();
    state.photos.forEach((src, i) => {
      const img = make("img");
      img.src = src; img.alt = state.category.title + " — photo " + (i + 1);
      img.loading = "lazy"; images.append(img);
    });
    setLink($("#gallery-inquiry"), whatsapp(state.category.title) || email || phone);
    gallery.showModal();
  }
  function control(text, label, handler) {
    const button = make("button", "icon-button", text);
    button.type = "button"; button.setAttribute("aria-label", label);
    button.addEventListener("click", handler);
    return button;
  }
  function createCard(category) {
    const card = make("article", "product-card");
    card.id = "card-" + category.slug;
    const media = make("div", "product-media");
    const image = make("img"); image.hidden = true;
    const placeholder = make("div", "photo-empty", "Loading product photographs…");
    const controls = make("div", "slide-controls"); controls.hidden = true;
    const body = make("div", "product-body");
    const actions = make("div", "product-actions");
    const galleryButton = make("button", "button secondary", "View photos"); galleryButton.disabled = true;
    const inquiry = make("a", "button primary", "Inquire");
    setLink(inquiry, whatsapp(category.title) || email || phone);
    const state = { category, card, image, placeholder, controls, galleryButton,
      photos: [], index: 0, visible: false, loaded: false, hovered: false,
      paused: prefersReducedMotion.matches };
    state.count = make("span", "slide-count", "");
    state.pause = control("Ⅱ", "Pause slideshow", () => {
      state.paused = !state.paused; renderSlide(state);
    });
    controls.append(control("‹", "Previous photo", () => step(state,-1)), state.count,
      control("›", "Next photo", () => step(state,1)), state.pause);
    galleryButton.type = "button";
    galleryButton.addEventListener("click", () => galleryFor(state));
    card.addEventListener("mouseenter", () => state.hovered = true);
    card.addEventListener("mouseleave", () => state.hovered = false);
    media.append(image, placeholder, controls);
    actions.append(galleryButton,inquiry);
    body.append(make("h3","",category.title),make("p","",category.description),actions);
    card.append(media,body);
    $("#catalogue-grid").append(card);
    states.push(state);
    return state;
  }
  data.categories.forEach(createCard);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const state = states.find(s => s.card === entry.target);
        state.visible = entry.isIntersecting && entry.intersectionRatio >= .15;
        if (state.visible) loadPhotos(state);
      });
    }, { threshold: [.15] });
    states.forEach(state => observer.observe(state.card));
  } else {
    states.forEach(state => { state.visible = true; loadPhotos(state); });
  }
  setInterval(() => {
    if (document.hidden || gallery.open) return;
    states.forEach(state => {
      if (state.visible && !state.card.hidden && !state.hovered && !state.paused &&
          !state.card.contains(document.activeElement)) step(state,1);
    });
  }, Math.max(2000, Number(config.carousel.autoSlideMs) || 4000));
  prefersReducedMotion.addEventListener?.("change", event => {
    states.forEach(state => { state.paused = event.matches; if(state.loaded) renderSlide(state); });
  });
  let filter = "all";
  function updateFilters() {
    const search = $("#search").value.trim().toLowerCase();
    let count = 0;
    states.forEach(state => {
      const cat = state.category;
      const matches = (filter === "all" || filter === cat.group) &&
        (cat.title + " " + cat.description).toLowerCase().includes(search);
      state.card.hidden = !matches;
      if (matches) count++;
    });
    $("#result-count").textContent = count + " of " + states.length + " categories";
    $("#no-results").hidden = count > 0;
  }
  $$(".filter").forEach(button => button.addEventListener("click", () => {
    filter = button.dataset.filter;
    $$(".filter").forEach(btn => btn.setAttribute("aria-pressed", String(btn === button)));
    updateFilters();
  }));
  $("#search").addEventListener("input", updateFilters);
  updateFilters();
  // Choose one approved catalogue photo for the hero, even before cards enter view.
  if (states[0]) loadPhotos(states[0]);

  data.services.forEach(service => {
    const article = make("article");
    article.append(make("h3","",service.title),make("p","",service.description));
    $("#services-grid").append(article);
  });
  if (data.projects.length) {
    $("#projects").hidden = false;
    $("#projects-nav").hidden = false;
    data.projects.forEach(project => {
      const article = make("article");
      if (project.image) {
        const image = make("img"); image.src = project.image; image.alt = project.title;
        image.loading = "lazy"; image.addEventListener("error", () => image.remove());
        article.append(image);
      }
      article.append(make("h3","",project.title));
      if (project.client || project.location) article.append(make("p","",[project.client,project.location].filter(Boolean).join(" · ")));
      article.append(make("p","",project.description));
      $("#projects-grid").append(article);
    });
  }
})();

// Stránka cesty na širokém monitoru (style.css, sekce 13):
// - v obsahu zvýrazní den, který čtenář právě čte,
// - v levém panelu ukáže mapu čteného dne, jinak mapu celé trasy (je-li obrázek),
//   jinak úvodní fotku; u cesty s galeriemi pod mapou náhledy fotek čteného dne
//   (v úvodu všech fotek), dvě tlačítka v rohu obsahu mapu a galerii zapínají a vypínají,
// - na ultrawide monitoru (sekce 14) je cesta pás sloupců: kolečko myši a klávesy
//   ho posouvají do strany.
// Bez skriptu je obsah jen seznam odkazů, mapy a galerie zůstanou v textu
// a pás jde posouvat vodorovně (touchpad, Shift + kolečko, posuvník).
(() => {
  const article = document.querySelector(".trip");
  const prose = article?.querySelector(".trip-content > .prose");
  if (!prose) return;
  const ultra = matchMedia("(min-width: 140rem) and (min-aspect-ratio: 21/10)");
  // Od širokého monitoru (style.css, sekce 13) je vlevo panel s mapou, galerií nebo úvodní fotkou.
  const side = matchMedia("(min-width: 90rem)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const days = [...prose.querySelectorAll(":scope > h2[id]")];
  // Oddíly obsahu v pořadí na stránce: úvod, dny, mapa trasy (je-li).
  const route = article.querySelector(".route h2[id]");
  const allSections = [article, ...days, ...(route ? [route] : [])];
  // Skrytý oddíl (Trasa, když je její mapa v panelu) se nepočítá.
  const shown = (element) => element === article || element.getClientRects().length > 0;
  const visibleSections = () => allSections.filter(shown);
  const links = new Map([...article.querySelectorAll(".toc a")]
    .map((link) => [link.getAttribute("href").slice(1), link]));

  // Mapy dnů: kopie mapy (obrázek nebo vložená mapa) do levého panelu.
  // Zvětšení zůstává v textu, tlačítko v panelu otevírá stejný dialog.
  const maps = new Map();
  const panel = article.querySelector(".trip-panel");
  const holder = document.createElement("div");
  holder.className = "panel-maps";
  const copyMap = (figure) => {
    const copy = document.createElement("figure");
    copy.className = "panel-map";
    // Poměr stran obrázku mapy: style.css podle něj zmenší rámeček i s mapou.
    const img = figure.querySelector(".map img");
    if (img?.width && img?.height) copy.style.setProperty("--r", img.width / img.height);
    for (const part of figure.querySelectorAll(":scope > .map, :scope > figcaption")) {
      copy.append(part.cloneNode(true));
    }
    // Skrytá mapa v panelu by se s loading="lazy" začala načítat až při zobrazení a s
    // decoding="async" by se ukázala o snímek později než rámeček (obojí probliká).
    // Načte se předem, ale jen na širokém monitoru (loadPanel níže).
    for (const image of copy.querySelectorAll(".map img")) image.dataset.predem = "sync";
    // Panel nemá nadpis (čtený den je vidět v obsahu i v textu); pod mapou zůstane jen zdroj (OpenStreetMap).
    copy.querySelector("figcaption > .map-name")?.remove();
    holder.append(copy);
    return copy;
  };
  // Mapa pod nadpisem dne (## i podnadpisem ### nebo ####) patří ke dni, ve kterém je.
  // Do panelu jde první mapa dne a v textu se schová (třída v-panelu, style.css);
  // ostatní mapy dne (a mapy v úvodu) zůstanou v textu.
  let day = null;
  for (const part of prose.children) {
    if (days.includes(part)) day = part;
    else if (day && !maps.has(day.id) && part.classList.contains("map-figure")) {
      maps.set(day.id, copyMap(part));
      part.classList.add("v-panelu");
    }
  }
  // Mapa celé trasy (jen obrázek, vložená mapa by se načítala dvakrát): na širokém monitoru
  // v panelu všude, kde není mapa dne, místo úvodní fotky.
  const routeFigure = article.querySelector(".route > .map-figure:has(.map img)");
  const overall = routeFigure ? copyMap(routeFigure) : null;
  // Pak je mapa na konci zbytečná: style.css ji skryje (dialog zvětšení
  // zůstává, otevírá ho tlačítko v panelu), a když v Trase nic jiného není, i celý oddíl.
  routeFigure?.classList.add("v-panelu");
  if (routeFigure && !routeFigure.parentElement.querySelector(".route-maps")) {
    routeFigure.parentElement.classList.add("jen-celkova");
  }

  // Galerie v panelu (od širokého monitoru): náhledy fotek čteného dne, nebo všech fotek cesty.
  // Galerie z textu se pak schovají (style.css), jejich zvětšení otevírají náhledy v panelu.
  // Nabízí se jen u cesty, která nějakou galerii má; úvodní fotka patří do všech fotek.
  const galleries = new Map();
  const copyPhotos = (buttons) => {
    const copy = document.createElement("figure");
    copy.className = "panel-map panel-gallery";
    const grid = document.createElement("ul");
    grid.className = "panel-grid";
    for (const button of buttons) {
      const item = document.createElement("li");
      const thumb = button.cloneNode(true);
      const img = thumb.querySelector("img");
      img.sizes = "12rem";
      img.loading = "lazy";
      item.append(thumb);
      grid.append(item);
    }
    copy.append(grid);
    holder.append(copy);
    return copy;
  };
  const photoParts = [...(article.querySelector(".trip-intro")?.children ?? []), ...prose.children];
  const photosOf = (part) => part.querySelectorAll(":scope.figure > .zoom, :scope.gallery > li > .zoom");
  let overallGallery = null;
  if (photoParts.some((part) => part.classList.contains("gallery"))) {
    // Denní galerie: všechny fotky dne (z galerií i samostatné, ty ale zůstanou i v textu).
    const byDay = new Map();
    const all = [...article.querySelectorAll(".trip-panel .hero .zoom")];
    let day = article;
    for (const part of photoParts) {
      if (days.includes(part)) day = part;
      const photos = [...photosOf(part)];
      if (!photos.length) continue;
      if (part.classList.contains("gallery")) part.classList.add("v-panelu");
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(...photos);
      all.push(...photos);
    }
    for (const [section, buttons] of byDay) galleries.set(section.id, copyPhotos(buttons));
    overallGallery = copyPhotos(all);
  }
  if (panel && holder.children.length) panel.prepend(holder);

  // Co panel ukazuje (od širokého monitoru): v úvodu mapu celé trasy a všechny fotky,
  // u dne jeho mapu (jinak mapu celé trasy) a jeho fotky; mapa nahoře, náhledy pod ní
  // (posouvají se). Dvě tlačítka v rohu obsahu zapínají a vypínají mapu a galerii;
  // když jsou vypnuté obě, panel zmizí a text se rozšíří. Volba platí i na dalších stránkách.
  const hasMap = Boolean(overall) || maps.size > 0;
  const hasGallery = Boolean(overallGallery);
  const toc = article.querySelector(".toc");
  // Tlačítka jsou v rohu obsahu dnů. Cesta bez obsahu (bez nadpisů dnů) je nemá, a proto
  // ani nepřebírá volbu z jiné stránky: ukáže mapu i galerii (jinak by je nešlo vrátit).
  const show = { mapa: true, galerie: true };
  if (toc) {
    try {
      Object.assign(show, JSON.parse(localStorage.getItem("cestopisy-panel")) ?? {});
    } catch { /* bez uložené volby */ }
  }
  const mapFor = (section) => (section === article ? overall : maps.get(section.id) ?? overall);
  const galleryFor = (section) => (section === article ? overallGallery : galleries.get(section.id));

  // Mapa a galerie spolu: pro každý den (a úvod) vlastní skládaná položka panelu s kopií
  // mapy a náhledů, připravená hned při načtení. Přepnutí dne je pak stejné prolnutí jako
  // u ostatních položek; přestavění jedné položky za běhu (nové kopie obrázků) v Safari
  // na chvíli ukázalo prázdný rámeček.
  const combined = new Map();
  const combine = (map, gallery, key) => {
    if (!map || !gallery) return map ?? gallery ?? null;
    if (!combined.has(key)) {
      const both = document.createElement("figure");
      both.className = "panel-map oboji";
      both.style.setProperty("--r", map.style.getPropertyValue("--r"));
      both.append(...[...map.querySelectorAll(":scope > .map, :scope > figcaption")].map((part) => part.cloneNode(true)),
        gallery.querySelector(".panel-grid").cloneNode(true));
      for (const image of both.querySelectorAll("img")) image.dataset.predem ||= "ano";
      holder.append(both);
      combined.set(key, both);
    }
    return combined.get(key);
  };
  if (panel) for (const section of allSections) combine(mapFor(section), galleryFor(section), section.id);

  // Obrázky panelu (mapy, náhledy u mapy) se načtou předem, aby přepnutí dne neproblikávalo.
  // Pod širokým monitorem je panel skrytý, tam se nenačítají vůbec (zbytečná data na mobilu).
  const loadPanel = () => {
    if (!side.matches) return;
    for (const image of holder.querySelectorAll("img[data-predem]")) {
      image.loading = "eager";
      if (image.dataset.predem === "sync") {
        image.decoding = "sync";
        image.decode?.().catch(() => {});
      }
      delete image.dataset.predem;
    }
  };
  loadPanel();
  const buttons = document.createElement("div");
  buttons.className = "panel-buttons";
  buttons.setAttribute("role", "group");
  buttons.setAttribute("aria-label", "Co ukázat v panelu vedle textu");
  const icons = {
    mapa: '<path d="M7 4 2.5 5.8v14L7 18l6 2 4.5-1.8v-14L13 6 7 4Z"/><path d="M7 4v14M13 6v14"/>',
    galerie: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m3.5 17.5 5-5 4 4 3-3 5 5"/>',
  };
  const svgNS = "http://www.w3.org/2000/svg";
  for (const [key, label, offered] of [["mapa", "Mapa", hasMap], ["galerie", "Galerie", hasGallery]]) {
    if (!offered || !panel || !toc) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.key = key;
    button.title = label;
    button.setAttribute("aria-label", label);
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = icons[key];
    button.append(svg);
    // Fokus tlačítka by na ultrawide posunul pás na začátek (obsah je v něm přilepený vlevo).
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => {
      show[key] = !show[key];
      try { localStorage.setItem("cestopisy-panel", JSON.stringify(show)); } catch { /* jen pro tuto stránku */ }
      // Když panel zmizí nebo se vrátí, text se přeskládá: čtený den zůstane na svém místě
      // (na ultrawide se posune k levému okraji pásu).
      const anchor = current && current !== article ? current : null;
      const before = anchor?.getBoundingClientRect();
      current = null;
      update();
      fit();
      if (anchor && anchor.getClientRects().length) {
        const after = anchor.getBoundingClientRect();
        if (ultra.matches) reveal(anchor.id, false); // den začne hned vedle panelu (nebo obsahu)
        else scrollBy(0, after.top - before.top);
      }
      current = null;
      update();
    });
    buttons.append(button);
  }
  if (buttons.children.length) toc.prepend(buttons);
  // Šířka pásu, kterou nezakrývá obsah a panel vlevo.
  const stripStart = () => (panel ? panel.getBoundingClientRect().right : article.getBoundingClientRect().left);
  const stripWidth = () => article.getBoundingClientRect().right - stripStart();

  let current = null;
  const update = () => {
    // Aktuální je poslední oddíl, jehož nadpis je v horní třetině okna (jinak úvod);
    // v pásu ultrawide ten, jehož nadpis je v levé pětině viditelného textu.
    const wide = ultra.matches;
    const limit = wide ? stripStart() + stripWidth() * 0.2 : innerHeight * 0.33;
    let active = article;
    for (const section of visibleSections().slice(1)) {
      const box = section.getBoundingClientRect();
      if ((wide ? box.left : box.top) < limit) active = section;
      else break;
    }
    if (active === current) return;
    current = active;
    for (const [id, link] of links) {
      if (id === active.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    // Bez širokého monitoru jen mapa čteného dne (jinak úvodní fotka). Na širokém mapa
    // a fotky čteného oddílu podle tlačítek; když není co ukázat, úvodní fotka.
    for (const button of buttons.children) button.setAttribute("aria-pressed", String(show[button.dataset.key]));
    const off = side.matches && panel && !(show.mapa && hasMap) && !(show.galerie && hasGallery) && buttons.children.length > 0;
    article.classList.toggle("bez-panelu", Boolean(off));
    // Panel je vidět jen na širokém monitoru, pod ním nic neukazuje.
    const visible = side.matches && !off
      ? combine(show.mapa ? mapFor(active) : null, show.galerie ? galleryFor(active) : null, active.id)
      : null;
    for (const map of holder.children) map.classList.toggle("zobrazena", map === visible);
    panel?.classList.toggle("s-mapou", Boolean(visible));
  };

  // Ultrawide: za posledním oddílem nechá tolik místa, aby šel i ten posunout
  // až k panelu (pás se jinak zastaví, jakmile je vidět konec textu).
  const content = article.querySelector(".trip-content");
  // Mezera mezi panelem a začátkem oddílu: půlka mezery mezi sloupci, takže čára
  // před oddílem (oddělovač sloupců) se schová právě za okraj panelu.
  const gap = () => (content ? parseFloat(getComputedStyle(content).columnGap) / 2 - 1 : 0) || 0;
  // Svisle (široký monitor) stejně: pod posledním oddílem tolik místa, aby dojel nahoru.
  // Výška patičky pro poslední řádek mřížky (style.css, sekce 13): panel zůstane nahoře,
  // patička se vysune přes něj.
  const footer = document.querySelector(".site-footer");
  const pata = () => {
    if (footer && side.matches && !ultra.matches) article.style.setProperty("--pata", `${footer.getBoundingClientRect().height}px`);
    else article.style.removeProperty("--pata");
  };
  if (footer) new ResizeObserver(pata).observe(footer);
  // Šířka posuvníku: 0, když se jen překrývá přes obsah, jinak asi 15 px podle nastavení systému.
  // O ni se zmenší pravé odsazení náhledů v panelu, aby fotky lícovaly s mapou.
  const scrollbar = () => {
    const probe = document.createElement("div");
    probe.style.cssText = "position: absolute; visibility: hidden; width: 100px; height: 0; overflow-y: auto; scrollbar-gutter: stable";
    document.body.append(probe);
    article.style.setProperty("--posuvnik", `${probe.offsetWidth - probe.clientWidth}px`);
    probe.remove();
  };
  const fit = () => {
    pata();
    scrollbar();
    if (!content) return;
    content.style.marginRight = "";
    content.style.marginBottom = "";
    if (side.matches && !ultra.matches) {
      const last = visibleSections().at(-1);
      if (last === article) return;
      const need = last.getBoundingClientRect().top + scrollY + innerHeight - document.documentElement.scrollHeight;
      content.style.marginBottom = `${Math.max(0, need)}px`;
      return;
    }
    if (!ultra.matches) return;
    const box = content.getBoundingClientRect();
    let right = box.right;
    for (const part of content.querySelectorAll(":scope > :not(.prose, .route), :scope > .prose > *, :scope > .route > *")) {
      if (part.getClientRects().length) right = Math.max(right, part.getBoundingClientRect().right);
    }
    const last = visibleSections().at(-1);
    const shift = last === article ? 0 : last.getBoundingClientRect().left - stripStart() - gap();
    const end = Math.max(right + gap(), article.getBoundingClientRect().right + shift);
    content.style.marginRight = `${Math.max(0, end - box.right)}px`;
  };

  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; update(); });
  };
  addEventListener("scroll", schedule, { passive: true });
  article.addEventListener("scroll", schedule, { passive: true });
  // Ultrawide: hlavička, km/dny a úvod jdou na začátek pásu, aby úvod pokračoval
  // do dalšího sloupce jako text dnů (bez skriptu je úvod pod hlavičkou a posouvá se).
  const lead = [".trip-head", ".trip-stats", ".trip-intro"]
    .map((selector) => article.querySelector(`:scope > ${selector}`)).filter(Boolean);
  const placeLead = () => {
    if (!content || !panel) return;
    const inStrip = ultra.matches;
    if (inStrip === article.classList.contains("uvod-v-pasu")) return;
    article.classList.toggle("uvod-v-pasu", inStrip);
    if (inStrip) content.prepend(...lead);
    else {
      const [head, ...rest] = lead[0]?.classList.contains("trip-head") ? lead : [null, ...lead];
      if (head) panel.before(head);
      article.querySelector(":scope > .trip-text").before(...rest);
    }
  };
  placeLead();
  addEventListener("resize", () => { fit(); update(); });
  ultra.addEventListener("change", () => { placeLead(); current = null; fit(); update(); });
  side.addEventListener("change", () => { loadPanel(); current = null; fit(); update(); });

  // Ultrawide: odkaz z obsahu posune pás tak, aby oddíl začínal hned vedle panelu
  // (prohlížeč by ho jen nejkratší cestou dostal někam do okna).
  const reveal = (id, smooth) => {
    const target = id === article.id ? null : document.getElementById(id);
    if (id !== article.id && !(target && shown(target))) return false;
    const left = target ? article.scrollLeft + target.getBoundingClientRect().left - stripStart() - gap() : 0;
    article.scrollTo({ left, behavior: smooth && !calm.matches ? "smooth" : "auto" });
    return true;
  };
  article.addEventListener("click", (event) => {
    const link = event.target.closest(".toc a");
    if (!link || !ultra.matches) return;
    const id = link.getAttribute("href").slice(1);
    if (!reveal(id, true)) return;
    event.preventDefault();
    history.replaceState(null, "", `#${id}`);
  });

  // Ultrawide: svislé kolečko myši posouvá pás do strany.
  article.addEventListener("wheel", (event) => {
    if (!ultra.matches || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    // Svisle posouvatelné části (náhledy v panelu, dlouhý úvod) se posouvají samy.
    for (let box = event.target; box && box !== article; box = box.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
      const room = event.deltaY > 0 ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop;
      if (room > 1) return;
    }
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? stripWidth() : 1;
    article.scrollLeft += event.deltaY * unit;
    event.preventDefault();
  }, { passive: false });

  // Ultrawide: klávesy pro posun o kus nebo o celou šířku textu.
  addEventListener("keydown", (event) => {
    if (!ultra.matches || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (document.querySelector(".lightbox:popover-open, .viewer:popover-open")) return;
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (event.key === " " && event.target.closest?.("button, a, summary")) return; // mezerník stiskne tlačítko
    const page = stripWidth() * 0.9;
    const steps = {
      ArrowDown: 100, ArrowRight: 100, ArrowUp: -100, ArrowLeft: -100,
      PageDown: page, PageUp: -page, " ": event.shiftKey ? -page : page,
      Home: -article.scrollWidth, End: article.scrollWidth,
    };
    if (!(event.key in steps)) return;
    article.scrollBy({ left: steps[event.key], behavior: calm.matches ? "auto" : "smooth" });
    event.preventDefault();
  });

  // Odkaz s kotvou (#den-3): po načtení písem se sloupce přeskládají, proto znovu.
  fit();
  const id = location.hash ? decodeURIComponent(location.hash.slice(1)) : "";
  if (ultra.matches && id) reveal(id, false);
  document.fonts?.ready.then(() => {
    fit();
    if (ultra.matches && id) reveal(id, false);
    current = null;
    update();
  });
  update();
})();

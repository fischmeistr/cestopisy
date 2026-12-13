// Stránka cesty na širokém monitoru (style.css, sekce 13):
// - v obsahu zvýrazní den, který čtenář právě čte,
// - v levém panelu ukáže mapu čteného dne, jinak mapu celé trasy (je-li obrázek),
//   jinak úvodní fotku; u cesty s galeriemi přepínače v panelu volí mapu nebo
//   galerii, celé cesty nebo čteného dne,
// - na ultrawide monitoru (sekce 14) je cesta pás sloupců: kolečko myši a klávesy
//   ho posouvají do strany a panel ukazuje, kolik je přečteno.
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
  const copyMap = (figure, text) => {
    const copy = document.createElement("figure");
    copy.className = "panel-map";
    // Poměr stran obrázku mapy: style.css podle něj zmenší rámeček i s mapou.
    const img = figure.querySelector(".map img");
    if (img?.width && img?.height) copy.style.setProperty("--r", img.width / img.height);
    for (const part of figure.querySelectorAll(":scope > .map, :scope > figcaption")) {
      copy.append(part.cloneNode(true));
    }
    // Název mapy je v panelu nadpisem nad ní; pod mapou zůstane jen zdroj (OpenStreetMap).
    const name = copy.querySelector("figcaption > .map-name");
    if (name?.nextSibling?.nodeType === Node.TEXT_NODE) name.nextSibling.textContent = name.nextSibling.textContent.replace(/^\s*·\s*/, "");
    name?.remove();
    const label = document.createElement("p");
    label.className = "panel-day";
    label.textContent = text;
    copy.prepend(label);
    holder.append(copy);
    return copy;
  };
  if (article.classList.contains("rozvrzeni-mapy")) {
    for (const day of days) {
      const figure = day.nextElementSibling;
      if (figure?.classList.contains("map-figure")) maps.set(day.id, copyMap(figure, day.textContent));
    }
    document.documentElement.classList.add("denni-mapy");
  }
  // Mapa celé trasy (jen obrázek, vložená mapa by se načítala dvakrát): na širokém monitoru
  // v panelu všude, kde není mapa dne, místo úvodní fotky.
  const routeFigure = article.querySelector(".route > .map-figure:has(.map img)");
  const overall = routeFigure ? copyMap(routeFigure, "Celá trasa") : null;
  overall?.classList.add("celkova");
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
  const copyPhotos = (buttons, text) => {
    const copy = document.createElement("figure");
    copy.className = "panel-map panel-gallery";
    const label = document.createElement("p");
    label.className = "panel-day";
    label.textContent = text;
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
    copy.append(label, grid);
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
    for (const [section, buttons] of byDay) {
      galleries.set(section.id, copyPhotos(buttons, section === article ? "Úvod" : section.textContent));
    }
    overallGallery = copyPhotos(all, "Všechny fotky");
  }
  if (panel && holder.children.length) panel.prepend(holder);

  // Přepínače nahoře v panelu (od širokého monitoru): Mapa / Galerie / Obojí a Celá cesta / Den.
  // Nabídne se jen to, co cesta má; volba platí i při čtení dalších dnů.
  // Obojí (mapa nahoře, náhledy fotek pod ní) jen v dost vysokém panelu.
  const offer = {
    mapa: { cela: Boolean(overall), den: maps.size > 0 },
    galerie: { cela: Boolean(overallGallery), den: galleries.size > 0 },
  };
  offer.oboji = {
    cela: offer.mapa.cela && offer.galerie.cela,
    den: offer.galerie.den && (offer.mapa.den || offer.mapa.cela),
  };
  const roomy = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // Výška celého panelu (ne jen jeho obsahu, ten závisí na umístění přepínačů).
    return panel.clientHeight >= 60 * rem && holder.clientWidth >= 25 * rem;
  };
  const hasMode = (m) => (offer[m].cela || offer[m].den) && (m !== "oboji" || roomy());
  // Volba čtenáře (dokud žádnou neudělal, začne se na Obojí, když je, jinak na mapě);
  // když Obojí přestane být k dispozici (menší okno), platí poslední Mapa nebo Galerie.
  const choice = { mode: null, single: offer.mapa.cela || offer.mapa.den ? "mapa" : "galerie", scope: "den" };
  const switches = document.createElement("div");
  switches.className = "panel-switch";
  const makeGroup = (key, options, label) => {
    const group = document.createElement("div");
    group.className = "panel-switch-group";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    for (const [value, text] of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.key = key;
      button.dataset.value = value;
      button.textContent = text;
      button.addEventListener("click", () => {
        choice[key] = value;
        if (key === "mode" && value !== "oboji") choice.single = value;
        current = null;
        update();
      });
      group.append(button);
    }
    switches.append(group);
    return group;
  };
  // Mapa / Galerie je vpravo, aby nepřeskakovala, když se Celá cesta / Den skryje.
  const scopeGroup = makeGroup("scope", [["cela", "Celá cesta"], ["den", "Den"]], "Pro jakou část cesty");
  const modeGroup = makeGroup("mode", [["mapa", "Mapa"], ["galerie", "Galerie"], ["oboji", "Obojí"]], "Co ukázat v panelu");
  const useSwitch = panel && (offer.galerie.cela || offer.galerie.den || (offer.mapa.cela && offer.mapa.den));
  if (useSwitch) {
    panel.prepend(switches);
    panel.classList.add("s-prepinacem");
  }
  const refreshSwitch = () => {
    const modes = ["mapa", "galerie", "oboji"].filter(hasMode);
    let mode = choice.mode ?? (modes.includes("oboji") ? "oboji" : choice.single);
    if (!modes.includes(mode)) mode = modes.includes(choice.single) ? choice.single : modes[0];
    const scopes = offer[mode];
    const scope = scopes[choice.scope] ? choice.scope : choice.scope === "den" ? "cela" : "den";
    for (const button of switches.querySelectorAll("button")) {
      const { key, value } = button.dataset;
      button.hidden = key === "mode" ? !modes.includes(value) : !scopes[value];
      button.setAttribute("aria-pressed", String(key === "mode" ? value === mode : value === scope));
    }
    modeGroup.hidden = modes.length < 2;
    scopeGroup.hidden = !(scopes.cela && scopes.den);
    // Nadpis dne vedle přepínačů; když by se mu nevešel, jde obsah panelu pod ně.
    const width = switches.offsetWidth;
    panel.style.setProperty("--switch-w", `${width}px`);
    panel.classList.toggle("prepinace-nad", holder.clientWidth - width < 160);
    return { mode, scope };
  };
  // Obojí: jedna skládaná položka panelu, do které se zkopíruje mapa a náhledy.
  const both = document.createElement("figure");
  both.className = "panel-map oboji";
  if (useSwitch) holder.append(both);
  const combine = (map, gallery, text) => {
    if (!map || !gallery) return map ?? gallery;
    if (both.dataset.key !== `${text}|${[...holder.children].indexOf(map)}`) {
      both.dataset.key = `${text}|${[...holder.children].indexOf(map)}`;
      const label = document.createElement("p");
      label.className = "panel-day";
      label.textContent = text;
      both.style.setProperty("--r", map.style.getPropertyValue("--r"));
      both.replaceChildren(label, ...[...map.querySelectorAll(":scope > .map, :scope > figcaption")].map((part) => part.cloneNode(true)),
        gallery.querySelector(".panel-grid").cloneNode(true));
    }
    return both;
  };
  if (useSwitch) {
    new ResizeObserver(() => { if (side.matches) { current = null; update(); } }).observe(holder);
  }

  // Ukazatel, kolik z pásu je přečteno (vidět jen na ultrawide).
  const progress = document.createElement("div");
  progress.className = "trip-progress";
  progress.setAttribute("aria-hidden", "true");
  progress.append(document.createElement("span"));
  panel?.append(progress);

  // Šířka pásu, kterou nezakrývá obsah a panel vlevo.
  const stripStart = () => (panel ? panel.getBoundingClientRect().right : article.getBoundingClientRect().left);
  const stripWidth = () => article.getBoundingClientRect().right - stripStart();

  let current = null;
  const update = () => {
    // Aktuální je poslední oddíl, jehož nadpis je v horní třetině okna (jinak úvod);
    // v pásu ultrawide ten, jehož nadpis je v levé pětině viditelného textu.
    const wide = ultra.matches;
    const range = article.scrollWidth - article.clientWidth;
    const limit = wide ? stripStart() + stripWidth() * 0.2 : innerHeight * 0.33;
    let active = article;
    for (const section of visibleSections().slice(1)) {
      const box = section.getBoundingClientRect();
      if ((wide ? box.left : box.top) < limit) active = section;
      else break;
    }
    progress.firstChild.style.width = wide && range > 0 ? `${(100 * article.scrollLeft) / range}%` : "0";
    if (active === current) return;
    current = active;
    for (const [id, link] of links) {
      if (id === active.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    // Mapa čteného dne; v úvodu, u dne bez mapy a u oddílu Trasa úvodní fotka,
    // od širokého monitoru mapa celé trasy, je-li.
    let visible = maps.get(active.id) ?? (side.matches ? overall : null);
    if (side.matches && useSwitch) {
      const { mode, scope } = refreshSwitch();
      const dayName = active === article ? "Úvod" : active.textContent;
      if (mode === "galerie") {
        visible = scope === "cela" ? overallGallery : galleries.get(active.id) ?? null;
      } else if (mode === "oboji") {
        visible = scope === "cela"
          ? combine(overall, overallGallery, "Celá cesta")
          : combine(maps.get(active.id) ?? overall, galleries.get(active.id), dayName);
      } else if (scope === "cela") visible = overall;
    }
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
  const fit = () => {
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
  side.addEventListener("change", () => { current = null; fit(); update(); });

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
    if (document.querySelector(".lightbox:popover-open")) return;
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

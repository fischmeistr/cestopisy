// Prohlížeč fotek přes celou obrazovku: všechny fotky cesty v jednom pásu.
// Na dotykovém displeji se listuje tažením prstu, jinde klávesami ← → a tlačítky ‹ ›.
// Posun a zastavení na fotce dělá prohlížeč sám (scroll-snap ve style.css).
// Bez tohoto skriptu se fotky otevírají jednotlivě v dialozích .lightbox.
{
  const boxes = [...document.querySelectorAll('.lightbox[id^="foto-"]')];
  const touch = matchMedia("(pointer: coarse)");
  let viewer, strip, counter, prev, next;
  let index = 0;
  let width = 0; // šířka pásu, pro kterou platí jeho posun

  const element = (tag, className, parent) => {
    const node = document.createElement(tag);
    node.className = className;
    parent?.append(node);
    return node;
  };

  const button = (className, label, symbol, action) => {
    const node = element("button", className, viewer);
    node.type = "button";
    node.ariaLabel = label;
    node.textContent = symbol;
    node.addEventListener("click", action);
    return node;
  };

  // Přepne počítadlo, šipky a předem načte sousední fotky.
  const select = (number) => {
    index = number;
    counter.textContent = `${index + 1} / ${boxes.length}`;
    prev.hidden = index === 0;
    next.hidden = index === boxes.length - 1;
    for (const slide of [...strip.children].slice(Math.max(0, index - 1), index + 2)) {
      slide.querySelector("img").loading = "eager";
    }
  };

  const show = (number) => {
    if (number < 0 || number >= boxes.length) return;
    select(number);
    width = strip.clientWidth;
    strip.scrollTo({ left: index * width, behavior: "instant" });
  };

  // Tažení dolů fotku zavře. Vodorovný pohyb si prohlížeč bere sám (touch-action).
  const closeByDrag = () => {
    let start = null;
    const move = (distance) => {
      strip.style.translate = distance ? `0 ${distance}px` : "";
      strip.style.opacity = distance ? Math.max(0.3, 1 - distance / 500) : "";
    };
    const distance = (event) => {
      const down = event.clientY - start.y;
      return down > Math.abs(event.clientX - start.x) ? down : 0;
    };
    strip.addEventListener("pointerdown", (event) => {
      const usable = event.pointerType === "touch" && event.isPrimary && !viewer.classList.contains("priblizeno");
      start = usable ? { x: event.clientX, y: event.clientY } : null; // druhý prst = přiblížení
      move(0);
    });
    strip.addEventListener("pointermove", (event) => { if (start) move(distance(event)); });
    strip.addEventListener("pointerup", (event) => {
      if (start && distance(event) > 90) viewer.hidePopover();
      start = null;
      move(0);
    });
    strip.addEventListener("pointercancel", () => { start = null; move(0); });
  };

  const build = () => {
    viewer = element("div", "viewer", document.body);
    viewer.popover = "auto";
    viewer.role = "dialog";
    viewer.ariaLabel = "Fotky z cesty";
    strip = element("div", "viewer-strip", viewer);
    strip.tabIndex = -1;
    for (const box of boxes) {
      const slide = element("figure", "viewer-slide", strip);
      const image = box.querySelector("img").cloneNode();
      image.sizes = `min(100vw, calc(100vh * ${image.getAttribute("width") / image.getAttribute("height")}))`;
      image.draggable = false;
      slide.append(image);
      const text = box.querySelector("span").textContent;
      // Ne <figcaption>: ten má v každém vzhledu vlastní barvu pro světlou stránku.
      if (text) element("p", "viewer-caption", slide).textContent = text;
    }
    counter = element("p", "viewer-count", viewer);
    prev = button("viewer-prev", "Předchozí fotka", "‹", () => show(index - 1));
    next = button("viewer-next", "Další fotka", "›", () => show(index + 1));
    button("viewer-close", "Zavřít fotky", "×", () => viewer.hidePopover());

    strip.addEventListener("scroll", () => {
      // Při otočení displeje se pás posune sám, tehdy se fotka nemění.
      if (!width || strip.clientWidth !== width) return;
      const number = Math.min(boxes.length - 1, Math.max(0, Math.round(strip.scrollLeft / width)));
      if (number !== index) select(number);
    }, { passive: true });
    // Po otočení displeje nebo změně okna zůstat na stejné fotce.
    new ResizeObserver(() => {
      if (strip.clientWidth && strip.clientWidth !== width) show(index);
    }).observe(strip);
    // Přiblíženou fotku (dvěma prsty) tažení posouvá, nepřepíná ani nezavírá.
    window.visualViewport?.addEventListener("resize", () => {
      viewer.classList.toggle("priblizeno", window.visualViewport.scale > 1.01);
    });
    // Klepnutí na dotykovém displeji schová popisek a ovládání, kliknutí myší fotku zavře.
    strip.addEventListener("click", () => {
      if (touch.matches) viewer.classList.toggle("jen-fotka");
      else viewer.hidePopover();
    });
    closeByDrag();

    viewer.addEventListener("toggle", (event) => {
      if (event.newState === "open") return;
      width = 0;
      // Po zavření se vrátit na náhled naposledy zobrazené fotky.
      // (Náhled může být i v panelu, když je galerie z textu schovaná; bere se viditelný.)
      const thumb = [...document.querySelectorAll(`.zoom[popovertarget="${boxes[index].id}"]`)]
        .find((node) => node.getClientRects().length);
      thumb?.focus({ preventScroll: true });
      thumb?.scrollIntoView({ block: "nearest" });
    });
  };

  document.addEventListener("click", (event) => {
    const id = event.target.closest(".zoom")?.getAttribute("popovertarget");
    const number = boxes.findIndex((box) => box.id === id);
    if (number < 0) return; // mapy se otevírají dál samostatně
    event.preventDefault(); // místo dialogu jedné fotky otevřít celý pás
    if (!viewer) build();
    viewer.classList.remove("jen-fotka");
    viewer.showPopover();
    strip.focus({ preventScroll: true });
    show(number);
  });

  document.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || !viewer?.matches(":popover-open") || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    show(index + step);
  });
}

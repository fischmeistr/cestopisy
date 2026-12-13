// Zvětšené fotky: přepínání šipkami na klávesnici a tlačítky ‹ ›.
// Bez tohoto skriptu dialogy fungují dál, jen bez šipek na klávesnici.
document.addEventListener("keydown", (event) => {
  const kind = { ArrowLeft: "prev", ArrowRight: "next" }[event.key];
  const open = document.querySelector(".lightbox:popover-open");
  if (!kind || !open || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  open.querySelector(`.${kind}`)?.click();
});

document.addEventListener("click", (event) => {
  const button = event.target.closest(".lightbox .prev, .lightbox .next");
  if (!button) return;
  // Místo vnoření dialogů jeden zavřít a druhý otevřít, aby Esc zavřel fotku celou.
  event.preventDefault();
  const target = document.getElementById(button.getAttribute("popovertarget"));
  // Bez úvodního prolnutí, jinak by na okamžik prosvítala stránka pod fotkou.
  target.style.animation = "none";
  button.closest(".lightbox").hidePopover();
  target.showPopover();
  const kind = button.classList.contains("prev") ? ".prev" : ".next";
  (target.querySelector(kind) || target.querySelector(".close")).focus({ preventScroll: true });
});

for (const box of document.querySelectorAll(".lightbox")) {
  box.addEventListener("toggle", (event) => {
    if (event.newState === "open") {
      // Sousední fotky načíst předem, ať se po šipce neukáže prázdno.
      for (const sibling of box.querySelectorAll(".prev, .next")) {
        const img = document.getElementById(sibling.getAttribute("popovertarget"))?.querySelector("img");
        if (img) img.loading = "eager";
      }
      return;
    }
    box.style.animation = ""; // příští otevření z náhledu zase s prolnutím
    if (!document.querySelector(".lightbox:popover-open")) {
      // Po zavření se vrátit na náhled naposledy zobrazené fotky.
      // (Náhled může být i v panelu, když je galerie z textu schovaná; bere se viditelný.)
      const thumb = [...document.querySelectorAll(`.zoom[popovertarget="${box.id}"]`)]
        .find((button) => button.getClientRects().length);
      thumb?.focus({ preventScroll: true });
      thumb?.scrollIntoView({ block: "nearest" });
    }
  });
}

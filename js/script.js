// EDIT: adjust scroll thresholds and card timing here.
const SCROLL_CONFIG = {
  revealThreshold: 0.1,
  backToTopOffset: 600,
};

document.documentElement.classList.add("js");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const revealElements = new Set([
  ...document.querySelectorAll("main > section:not(#home) .section-title"),
  ...document.querySelectorAll(
    ".about-card, .stat-card, .skill-card, .project-card, .training-card, .certificate-card, .education-card, .experience-card, .contact-card, .contact-form",
  ),
]);

const revealGroups = [
  ".about-stats .stat-card",
  ".skills-grid .skill-card",
  ".projects-grid .project-card",
  ".training-grid .training-card",
  ".certificate-grid .certificate-card",
  ".contact-info .contact-card",
];

revealGroups.forEach((selector) => {
  document.querySelectorAll(selector).forEach((element, index) => {
    element.style.setProperty("--delay", `calc(${index} * var(--reveal-stagger))`);
  });
});

revealElements.forEach((element) => element.classList.add("reveal"));

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: SCROLL_CONFIG.revealThreshold,
  });

  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add("is-visible"));
}

const progressFill = document.querySelector(".scroll-progress-fill");
const backToTopButton = document.querySelector(".back-to-top");
const hero = document.querySelector("#home.hero");
let heroIsVisible = false;
let scrollUpdatePending = false;

function updateScrollEffects() {
  scrollUpdatePending = false;

  const scrollableDistance = document.documentElement.scrollHeight - window.innerHeight;
  const scrollProgress = scrollableDistance > 0 ? window.scrollY / scrollableDistance : 0;
  progressFill?.style.setProperty("transform", `scaleX(${Math.min(1, Math.max(0, scrollProgress))})`);
  backToTopButton?.classList.toggle("is-visible", window.scrollY > SCROLL_CONFIG.backToTopOffset);

  if (heroIsVisible && hero && !reducedMotion.matches && typeof window.setScrollProgress === "function") {
    const heroProgress = Math.min(
      1,
      Math.max(0, -hero.getBoundingClientRect().top / Math.max(hero.offsetHeight, 1)),
    );
    window.setScrollProgress(heroProgress);
  }
}

function queueScrollUpdate() {
  if (scrollUpdatePending) {
    return;
  }

  scrollUpdatePending = true;
  window.requestAnimationFrame(updateScrollEffects);
}

window.addEventListener("scroll", queueScrollUpdate, { passive: true });
window.addEventListener("resize", queueScrollUpdate, { passive: true });

if (hero && "IntersectionObserver" in window) {
  const heroObserver = new IntersectionObserver(([entry]) => {
    heroIsVisible = entry.isIntersecting;
    if (heroIsVisible) {
      queueScrollUpdate();
    }
  });
  heroObserver.observe(hero);
}

backToTopButton?.addEventListener("click", () => {
  window.scrollTo({
    top: 0,
    behavior: reducedMotion.matches ? "auto" : "smooth",
  });
});

const sectionLinks = [...document.querySelectorAll(".nav-links a[href^=\"#\"]")];
const sections = sectionLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver((entries) => {
    const activeEntry = entries
      .filter((entry) => entry.isIntersecting)
      .sort((first, second) => Math.abs(first.boundingClientRect.top) - Math.abs(second.boundingClientRect.top))[0];

    if (!activeEntry) {
      return;
    }

    sectionLinks.forEach((link) => {
      if (link.getAttribute("href") === `#${activeEntry.target.id}`) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }, {
    rootMargin: "-25% 0px -65% 0px",
    threshold: 0,
  });

  sections.forEach((section) => sectionObserver.observe(section));
}

queueScrollUpdate();

const header = document.getElementById("siteHeader");
const menuButton = document.querySelector(".menu-button");
const mobileMenu = document.querySelector(".mobile-menu");
const revealItems = document.querySelectorAll(".reveal");

function onScroll(){
  header?.classList.toggle("scrolled", window.scrollY > 24);
}
onScroll();
window.addEventListener("scroll", onScroll, { passive:true });

// Accessible, shared KR/EN mobile menu. The WITH US children stay hidden
// until their disclosure button is activated.
const withUsButton = mobileMenu?.querySelector(".mobile-submenu-toggle");
const withUsPanel = mobileMenu?.querySelector(".mobile-submenu-panel");
const isEnglishPage = document.documentElement.lang.toLowerCase().startsWith("en");

function setWithUsOpen(open) {
  if (!withUsButton || !withUsPanel) return;
  withUsButton.setAttribute("aria-expanded", String(open));
  withUsButton.closest(".mobile-submenu")?.classList.toggle("is-open", open);
  withUsPanel.hidden = !open;
}

function setMobileMenuOpen(open, restoreFocus = true) {
  if (!mobileMenu || !menuButton) return;
  mobileMenu.classList.toggle("open", open);
  header?.classList.toggle("mobile-nav-open", open);
  document.body.classList.toggle("myv-mobile-nav-open", open);
  menuButton.classList.toggle("is-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  if (!open && restoreFocus) menuButton.focus({preventScroll:true});
  mobileMenu.inert = !open;
  mobileMenu.setAttribute("aria-hidden", String(!open));
  menuButton.setAttribute("aria-label", open
    ? (isEnglishPage ? "Close menu" : "메뉴 닫기")
    : (isEnglishPage ? "Open menu" : "메뉴 열기"));
  if (!open) setWithUsOpen(false);
}

if (mobileMenu) mobileMenu.inert = !mobileMenu.classList.contains("open");
menuButton?.addEventListener("click", () => {
  setMobileMenuOpen(!mobileMenu?.classList.contains("open"));
});
withUsButton?.addEventListener("click", () => {
  setWithUsOpen(withUsButton.getAttribute("aria-expanded") !== "true");
});
mobileMenu?.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => setMobileMenuOpen(false, false));
});

document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !mobileMenu?.classList.contains("open")) return;
  if (withUsButton?.getAttribute("aria-expanded") === "true") {
    setWithUsOpen(false);
    withUsButton.focus();
  } else {
    setMobileMenuOpen(false);
    menuButton?.focus();
  }
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 1100 && mobileMenu?.classList.contains("open")) {
    setMobileMenuOpen(false, false);
  }
}, {passive:true});

const observer = ("IntersectionObserver" in window) ? new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if(entry.isIntersecting){
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  });
},{ threshold:0.12 }) : null;

revealItems.forEach(item => { if (observer) observer.observe(item); else item.classList.add("visible"); });


// NEWS FILTER
const newsFilterButtons = document.querySelectorAll(".news-filter [data-filter]");
const newsCards = document.querySelectorAll(".news-data-card[data-category]");
if (!document.querySelector('[data-news-archive]')) newsFilterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    newsFilterButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    newsCards.forEach((card) => {
      const visible = filter === "ALL" || card.dataset.category === filter;
      card.classList.toggle("is-hidden", !visible);
    });
  });
});


// Staggered reveal polish
document.querySelectorAll(".reveal").forEach((group) => {
  const children = group.querySelectorAll(
    ".page-card, .home-business-grid article, .home-together-card, .news-data-card, .vpoint-rate-card, .vpoint-total-card, .vpoint-result-card, .vpoint-example article, .vpoint-monthly"
  );
  children.forEach((child, index) => {
    child.style.setProperty("--stagger", index);
  });
});


// MYV bilingual draft: route KR / EN controls to matching English pages.
// The Korean site remains the default and the English pages live under /en/.
(() => {
  if (isEnglishPage) return;
  const pageName = window.location.pathname.split("/").pop() || "index.html";
  const supported = new Set([
    "index.html", "about.html", "business.html", "prosumer.html",
    "partner.html", "news.html", "vpoint.html", "contact.html", "privacy.html", "contact-thanks.html"
  ]);
  const requested = supported.has(pageName) ? pageName : "news.html";
  const script = document.querySelector('script[src*="script.js"]');
  const root = script ? new URL(".", script.src) : new URL("./", location.href);
  const enHref = new URL("en/" + requested, root);
  const goEnglish = () => { const target = new URL(enHref); target.search = location.search; target.hash = location.hash; location.href = target.href; };
  enHref.search = location.search;
  if (requested === "news.html" && pageName === "news.html") {
    const original = new URLSearchParams(location.search);
    if (original.has("article")) enHref.searchParams.set("article", original.get("article"));
    else if (original.has("category")) enHref.searchParams.set("category", original.get("category"));
  }
  document.querySelectorAll(".language-switch .lang-button, .mobile-language .lang-button").forEach(button => {
    const text = button.textContent.trim().toUpperCase();
    if (text === "EN") {
      button.title = "View English website";
      button.setAttribute("aria-label", "View English website");
      button.addEventListener("click", () => { goEnglish(); });
    }
  });
  document.querySelectorAll(".footer-language").forEach(group => {
    const en = Array.from(group.querySelectorAll("span")).find(el => el.textContent.trim() === "EN");
    if (!en) return;
    en.style.cursor = "pointer";
    en.setAttribute("role", "link");
    en.setAttribute("tabindex", "0");
    en.setAttribute("aria-label", "View English website");
    en.addEventListener("click", () => { goEnglish(); });
    en.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        goEnglish();
      }
    });
  });
})();


// MYV brand entry + quiet scroll typography: shared by Korean and English pages.
// Intro is opt-in from homepage <head> and appears only once per browsing session.
(() => {
  const root = document.documentElement;
  const overlay = document.getElementById("myvIntro");
  if (overlay && root.classList.contains("myv-intro-ready")) {
    try { sessionStorage.setItem("myv-intro-viewed-v1", "yes"); } catch (_) {}
    let closing = false;
    let autoClose;
    const removeIntro = () => {
      if (closing) return;
      closing = true;
      window.clearTimeout(autoClose);
      overlay.classList.add("is-leaving");
      window.setTimeout(() => {
        root.classList.remove("myv-intro-ready");
        overlay.remove();
      }, 510);
      document.removeEventListener("keydown", onEscape);
    };
    function onEscape(event) {
      if (event.key === "Escape") removeIntro();
    }
    overlay.querySelector(".myv-intro-skip")?.addEventListener("click", removeIntro);
    document.addEventListener("keydown", onEscape);
    autoClose = window.setTimeout(removeIntro, 1450);
  } else if (overlay) {
    overlay.remove();
  }

  // Progressive enhancement: never hide content if observer is unsupported
  // or the visitor prefers reduced motion.
  if (!("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const selector = [
    "main .home-section-head h2", "main .page-section-heading h2",
    "main .prosumer-heading h2", "main .definition-top h2",
    "main .section-head h2", "main .section-top h2",
    "main .home-section-copy h2", "main .page-copy h2",
    "main .hero-copy h1", "main .centered-hero-copy h1",
    "main .page-hero-inner h1", "main .hero .container > h1",
    "main .split h2", "main .panel h3",
    "main .home-business-link-card h3", "main .en-home-entry-card h3",
    "main .banner-cta h2", "main .home-final-cta h2"
  ].join(", ");
  const textTargets = [...document.querySelectorAll(selector)];
  const textObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-inview");
        textObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -22px 0px" });
  textTargets.forEach((el, i) => {
    el.classList.add("myv-scroll-motion");
    el.style.setProperty("--myv-motion-delay", String((i % 3) * 55) + "ms");
    textObserver.observe(el);
  });
})();



// Keep homepage news in sync with the same published JSON used by the editor.
(() => {
  const list = document.querySelector('.home-news-list');
  if (!list) return;
  const english = document.documentElement.lang.startsWith('en');
  const prefix = english ? '../' : './';
  Promise.all([
    fetch(prefix + 'news-posts.json', {cache:'no-store'}).then(r => { if (!r.ok) throw Error('News unavailable'); return r.json(); }),
    english ? fetch('./news-titles.json').then(r => r.ok ? r.json() : {}).catch(() => ({})) : Promise.resolve({})
  ]).then(([posts, titles]) => {
    const fragment = document.createDocumentFragment();
    posts.sort((a,b) => b.date.localeCompare(a.date)).slice(0,3).forEach(post => {
      const link = document.createElement('a');
      link.href = './news.html?article=' + encodeURIComponent(post.id);
      const date = document.createElement('span'); date.textContent = post.date;
      const title = document.createElement('strong'); title.textContent = english ? (post.titleEn || titles[post.id] || post.title) : post.title;
      const arrow = document.createElement('em'); arrow.textContent = '→';
      link.append(date, title, arrow); fragment.appendChild(link);
    });
    list.replaceChildren(fragment);
  }).catch(() => { /* Retain server-rendered links if the connection fails. */ });
})();

// Load MYV privacy-safe page view collector when enabled by analytics-config.json.
(() => {
  const current=document.currentScript;
  if (!current) return;
  const script=document.createElement('script');
  script.type='module';
  script.src=new URL('firebase-visits.js?v=20261117-analyticsdiag02',current.src).href;
  script.defer=true;
  document.head.append(script);
})();

// QA07: preserve meaningful alt text and the existing layout if a remote image fails.
(() => {
 const root = new URL('.', document.currentScript?.src || location.href);
 const fallback = new URL('assets/myv-logo.svg', root).href;
 const handle = img => {
   if (!img.matches('img') || img.dataset.myvImageFailed || !/^https?:/i.test(img.src) || new URL(img.src).origin === location.origin) return;
   img.dataset.myvImageFailed = 'true';
   if (img.closest('.myv-icon-wrap') || img.getAttribute('aria-hidden') === 'true') { img.style.visibility='hidden'; return; }
   if (img.closest('.news-data-thumb')) { img.src=fallback; return; }
   img.style.objectFit='contain'; img.src=fallback;
 };
 document.addEventListener('error', e=>{if(e.target instanceof HTMLImageElement) handle(e.target);},true);
 document.querySelectorAll('img').forEach(img=>{if(img.complete && img.naturalWidth===0 && img.getAttribute('src'))handle(img);});
 document.querySelectorAll('a[target="_blank"]').forEach(a=>{a.relList.add('noopener','noreferrer');});
})();

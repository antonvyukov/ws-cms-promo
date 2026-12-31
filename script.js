"use strict";
const examples = {
  page: {
    prompt: "Создай страницу «О нас» и сохрани её как черновик",
    intro: "Поняла! Сначала изучу структуру твоего сайта",
    tools: ["Найдена модель «Страницы»", "Выбран шаблон страницы", "Черновик создан"],
    result: "Готово! Страница «О нас» ждёт твоей проверки"
  },
  seo: {
    prompt: "Проверь SEO опубликованных страниц и найди, что улучшить",
    intro: "Запускаю SEO‑аудит в рамках доступных инструментов",
    tools: ["Проверены Title и Description", "Проверены canonical и sitemap", "Найдены страницы без описания"],
    result: "Нашла рекомендации по метаописаниям. Могу помочь их подготовить"
  },
  form: {
    prompt: "Настрой форму .contact-form, чтобы заявки попадали в CRM",
    intro: "Изучу настройки форм и подготовлю новое правило",
    tools: ["Найден CSS‑селектор .contact-form", "Настроено сохранение в CRM", "Отправка на почту включена"],
    result: "Правило готово. После настройки проверь отправку тестовой заявки"
  }
};
const messages = document.getElementById("demoMessages");
const updateDemo = (key) => {
  const item = examples[key];
  if (!item) return;
  for (const button of document.querySelectorAll(".prompt-option")) {
    const active = button.dataset.demo === key;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-pressed", String(active));
  }
  document.getElementById("demoPrompt").textContent = item.prompt;
  document.getElementById("demoIntro").textContent = item.intro;
  document.getElementById("demoResult").textContent = item.result;
  const tools = document.getElementById("demoTools");
  tools.replaceChildren(...item.tools.map(text => {
    const row = document.createElement("div");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-check");
    svg.append(use);
    svg.setAttribute("aria-hidden", "true");
    const span = document.createElement("span");
    span.textContent = text;
    row.append(svg, span);
    return row;
  }));
  messages.classList.remove("is-switching");
  requestAnimationFrame(() => messages.classList.add("is-switching"));
};
document.querySelectorAll(".prompt-option").forEach(button => button.addEventListener("click", () => updateDemo(button.dataset.demo)));
const toggle = document.querySelector(".menu-toggle");
const nav = document.getElementById("nav");
function closeMenu() { toggle.setAttribute("aria-expanded", "false"); nav.classList.remove("open"); }
toggle.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", String(!open));
  nav.classList.toggle("open", !open);
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", event => { if (event.key === "Escape") closeMenu(); });

// Progressive enhancement: modest reveal and parallax, with a global motion toggle.
(()=>{
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const swing = document.querySelector(".hero-swing");
  const visual = document.querySelector(".demo-visual");
  const motionToggle = document.querySelector(".motion-toggle");
  const demoShell = document.querySelector(".demo-shell");
  const howArt = document.querySelector(".how-art");
  const howHeading = document.querySelector(".how-heading");
  if (!swing || !visual || !motionToggle || !demoShell) return;
  let userPaused = false;
  let frame = 0;
  let revealObserver;
  // Animate individual typographic elements rather than the surrounding section.
  const targets = [...document.querySelectorAll([
    ".demo-copy .eyebrow", ".demo-copy h2", ".demo-copy > p", ".demo-options", ".demo-visual",
    ".section-title .eyebrow", ".section-title h2", ".section-title p",
    ".how-art", ".way-head", ".way h3", ".way > p", ".admin-mock", ".agent-flow > div",
    ".feature-icon", ".feature h3", ".feature > p", ".structure-list > div",
    ".mcp-copy .eyebrow", ".mcp-copy h2", ".mcp-copy p", ".mcp-copy .text-link",
    ".mcp-clients h3", ".mcp-clients ul", ".mcp-clients p",
    ".faq-list details", ".final-card > div:first-child h2", ".final-card > div:first-child p"
  ].join(","))];
  const reveal = element => {
    element.classList.add("is-visible");
    revealObserver?.unobserve(element);
  };
  const revealAll = () => targets.forEach(element=>{
    revealObserver?.unobserve(element);
    element.classList.remove("scroll-reveal");
    element.classList.add("is-visible");
  });
  const paused = () => userPaused || reduce.matches;
  function updateParallax() {
    frame = 0;
    if (paused()) {
      swing.style.removeProperty("--parallax-y");
      visual.style.removeProperty("--parallax-y");
      howArt?.style.removeProperty("--parallax-y");
      return;
    }
    const narrow = window.innerWidth <= 640;
    // Move the complete ring + mascot together; never toward the greeting.
    const travel = Math.max(0,Math.min(narrow ? 10 : 22,window.scrollY*.055));
    swing.style.setProperty("--parallax-y",travel.toFixed(2)+"px");
    const rect = demoShell.getBoundingClientRect();
    const limit = narrow ? 5 : 9;
    const depth = Math.max(-limit,Math.min(limit,(window.innerHeight*.52 - rect.top)*.028));
    visual.style.setProperty("--parallax-y",depth.toFixed(2)+"px");
    if(howArt && howHeading){
      const howRect=howHeading.getBoundingClientRect();
      const howLimit=narrow?4:7;
      const howDepth=Math.max(-howLimit,Math.min(howLimit,(window.innerHeight*.52-howRect.top)*.020));
      howArt.style.setProperty("--parallax-y",howDepth.toFixed(2)+"px");
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(updateParallax); }
  function applyMotionPreference() {
    const stopped = paused();
    root.classList.toggle("motion-paused",stopped);
    motionToggle.hidden = reduce.matches;
    motionToggle.setAttribute("aria-pressed",String(userPaused));
    const label = userPaused ? "Включить анимацию" : "Приостановить анимацию";
    motionToggle.setAttribute("aria-label",label);
    motionToggle.title=label;
    if (stopped) revealAll();
    schedule();
  }
  if (!reduce.matches && "IntersectionObserver" in window) {
    revealObserver = new IntersectionObserver(entries=>{
      for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
    },{threshold:.10,rootMargin:"0px 0px -10% 0px"});
    for (const target of targets) {
      if (target.getBoundingClientRect().top > window.innerHeight*.78) {
        target.classList.add("scroll-reveal");
        let delay = 0;
        if (target.matches("h2,h3")) delay=65;
        else if (target.matches("p,.demo-options,.admin-mock,.demo-visual,.text-link,.button")) delay=145;
        else if (target.matches(".agent-flow > div,.structure-list > div,.faq-list details")) {
          delay=Math.min(135,Array.from(target.parentElement.children).indexOf(target)*45);
        }
        target.style.setProperty("--reveal-delay",delay+"ms");
        revealObserver.observe(target);
      }
    }
    document.addEventListener("focusin",event=>{
      const target = event.target.closest(".scroll-reveal");
      if (target) reveal(target);
    });
    const swingObserver = new IntersectionObserver(entries=>{
      for (const entry of entries) swing.classList.toggle("is-offscreen",!entry.isIntersecting);
    },{threshold:0});
    swingObserver.observe(swing);
  }
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule,{passive:true});
  reduce.addEventListener?.("change",applyMotionPreference);
  motionToggle.addEventListener("click",()=>{
    userPaused = !userPaused;
    applyMotionPreference();
  });
  applyMotionPreference();
})();

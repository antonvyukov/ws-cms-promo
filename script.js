"use strict";
const examples = {
  page: {
    prompt: "Создай страницу «О нас» и сохрани её как черновик.",
    intro: "Поняла! Сначала изучу структуру твоего сайта.",
    tools: ["Найдена модель «Страницы»", "Выбран шаблон страницы", "Черновик создан"],
    result: "Готово! Страница «О нас» ждёт твоей проверки."
  },
  seo: {
    prompt: "Проверь SEO опубликованных страниц и найди, что улучшить.",
    intro: "Запускаю SEO-аудит в рамках доступных инструментов.",
    tools: ["Проверены Title и Description", "Проверены canonical и sitemap", "Найдены страницы без описания"],
    result: "Нашла рекомендации по метаописаниям. Могу помочь их подготовить."
  },
  form: {
    prompt: "Настрой форму .contact-form, чтобы заявки попадали в CRM.",
    intro: "Изучу настройки форм и подготовлю новое правило.",
    tools: ["Найден CSS-селектор .contact-form", "Настроено сохранение в CRM", "Отправка на почту включена"],
    result: "Правило готово. После настройки проверь отправку тестовой заявки."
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

// Runs before anything is drawn, so the page never flashes in the wrong colours. A file of its own, because the site
// refuses scripts written inside a page (see vercel.json).
document.documentElement.dataset.theme = localStorage.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
for (const meta of document.querySelectorAll("meta[name=theme-color]")) meta.content = document.documentElement.dataset.theme === "dark" ? "#131314" : "#f3f4f6"; // --base in style.css

import { Icon } from "./icon";

function switchTheme() {
  const { dataset } = document.documentElement;
  dataset.theme = localStorage.theme = dataset.theme === "dark" ? "light" : "dark";
  const page = getComputedStyle(document.documentElement).getPropertyValue("--base");
  for (const meta of document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")) meta.content = page; // the browser's own bars
}

export function ThemeButton({ className, text }: { className: string; text?: string }) {
  return (
    <button className={className} onClick={switchTheme} aria-label={text ? undefined : "Switch between light and dark"}>
      <Icon name="moon" className="size-6 dark:hidden" />
      <Icon name="sun" className="hidden size-6 dark:block" />
      {text}
    </button>
  );
}

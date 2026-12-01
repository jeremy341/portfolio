export {};

const german = document.documentElement.lang === "de";
const copy = german ? "Kopieren" : "Copy";
const copied = german ? "Kopiert" : "Copied";
const manualCopy = german ? "Code zum Kopieren markieren." : "Select the code to copy it.";

if (navigator.clipboard?.writeText) {
  for (const panel of document.querySelectorAll(".side-prose .code-panel")) {
    const title = panel.querySelector(".code-panel-title");
    const code = panel.querySelector("pre > code")?.textContent;
    const file = title?.querySelector(".code-file")?.textContent;
    if (!title || !code || !file) continue;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = copy;
    button.setAttribute("aria-label", german ? `${copy}: ${file}` : `Copy code from ${file}`);
    const feedback = document.createElement("span");
    feedback.className = "code-feedback";
    feedback.setAttribute("role", "status");
    title.append(button);
    panel.append(feedback);

    let reset = 0;
    button.addEventListener("click", async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(code);
        button.textContent = copied;
        feedback.textContent = german ? `${file} kopiert.` : `Copied ${file}.`;
        feedback.classList.remove("is-visible");
      } catch {
        button.textContent = copy;
        feedback.textContent = manualCopy;
        feedback.classList.add("is-visible");
      }
      reset = window.setTimeout(() => {
        button.textContent = copy;
        feedback.textContent = "";
        feedback.classList.remove("is-visible");
      }, 3500);
    });
  }
}

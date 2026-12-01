// The sparkle when you click, next to the pixel arrow and hand (the cursor itself is CSS, pixel-cursor.css).
// Nothing here runs for touch screens or when motion is turned down.
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

if (mouse.matches) {
  document.addEventListener("pointerdown", (event) => {
    if (calm.matches || event.pointerType !== "mouse" || event.button !== 0) return;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const spark = document.createElement("i");
      spark.className = "px-spark";
      spark.setAttribute("aria-hidden", "true");
      spark.style.setProperty("--x", `${Math.round(event.clientX - 2)}px`);
      spark.style.setProperty("--y", `${Math.round(event.clientY - 2)}px`);
      spark.style.setProperty("--dx", `${sx * 14}px`);
      spark.style.setProperty("--dy", `${sy * 14}px`);
      document.body.append(spark);
      spark.addEventListener("animationend", () => spark.remove(), { once: true });
    }
  });
}

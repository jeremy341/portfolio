// The publisher cannot redistribute the original game art. Only a local development
// server with a separately supplied atlas may opt into these decorative sprites.
if (import.meta.env.DEV) {
  void fetch("/jerrys-world/smw/atlas.json", { method: "HEAD" })
    .then((reply) => {
      if (!reply.ok) return;
      const root = document.documentElement;
      root.style.setProperty("--smw-qblock-art", 'url("/jerrys-world/smw/qblock.png")');
      root.style.setProperty("--smw-emptyblock-art", 'url("/jerrys-world/smw/emptyblock.png")');
      root.style.setProperty("--smw-popcoin-art", 'url("/jerrys-world/smw/popcoin.png")');
      root.setAttribute("data-smw", "");
    })
    .catch(() => { /* Keep the original site sprites. */ });
}

// The styled 404 is the public version. Local development may try the optional game;
// if its assets aren't available the styled page remains usable.
if (import.meta.env.DEV && /^\/(?:de\/)?jerrys-world(?:\/|$)/.test(location.pathname) && Math.random() < 0.3) {
  void import("./yoshi-game").then((game) => game.start()).catch(() => {});
}

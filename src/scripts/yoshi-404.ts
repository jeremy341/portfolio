// Keep the static 404 if the lazy game or its art cannot load.
if (/^\/(?:de\/)?jerrys-world(?:\/|$)/.test(location.pathname)) {
  void import("./yoshi-game").then((game) => game.start()).catch(() => {});
}

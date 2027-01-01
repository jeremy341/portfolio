// Tells the grid scripts when something on the page may have moved. It has to be picky: they lay
// everything out again each time, and a change that moves nothing, answered on every scroll, is a
// page that keeps scrolling by itself.
export function onLayoutChange(change: () => void) {
  new MutationObserver((records) => {
    if (records.some(moves)) change();
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["hidden", "open"],
    attributeOldValue: true,
  });
}

function moves({ type, target, attributeName, oldValue }: MutationRecord) {
  const element = target instanceof Element ? target : target.parentElement;
  // the hover card floats over the page
  if (element?.closest(".link-preview")) return false;
  // "hidden" set on what was hidden already
  return type !== "attributes" || element?.getAttribute(attributeName!) !== oldValue;
}

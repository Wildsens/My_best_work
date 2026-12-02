export const embeddedRoot = document.querySelector("[data-wildsen-ads-embed]");
const apiOrigin = embeddedRoot?.dataset.apiOrigin ?? location.origin;

export function runtimeUrl(path) {
  return new URL(path, apiOrigin).href;
}

export function miniHref(query = "") {
  return (embeddedRoot ? location.pathname : "/mini") + query;
}

/**
 * The display serif is stretched with transform: scaleY(), which does not
 * change layout height. CSS alone can't know how many lines a heading wraps
 * to, so this measures every `.display` element and stores its unscaled
 * height in --h. The stylesheet then adds the missing space below it:
 *   margin-bottom: calc(var(--h) * (var(--stretch) - 1))
 */
export function installStretchFix() {
  if (!('ResizeObserver' in window)) return;
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      el.style.setProperty('--h', `${el.offsetHeight}px`);
    }
  });
  const seen = new WeakSet<Element>();
  const scan = (root: ParentNode) => {
    root.querySelectorAll('.display').forEach((el) => {
      if (!seen.has(el)) {
        seen.add(el);
        ro.observe(el);
      }
    });
  };
  scan(document);
  new MutationObserver(() => scan(document)).observe(document.body, { childList: true, subtree: true });
}

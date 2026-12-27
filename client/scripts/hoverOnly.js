// A phone keeps :hover on the last thing somebody touched: a card stays lifted, a button stays lit. This PostCSS plugin
// (vite.config.js) moves every selector with :hover into @media (hover: hover), so those styles exist for a mouse only.
// The other selectors of the same rule, like :focus-visible, stay outside.
const HOVER = /:hover\b/;

function isInHoverQuery(rule) {
  for (let parent = rule.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name === 'media' && /\(hover: hover\)/.test(parent.params)) return true;
  }
  return false;
}

export function hoverOnly() {
  return {
    postcssPlugin: 'hover-only',
    Once(root, { AtRule }) {
      const rules = [];
      root.walkRules(HOVER, (rule) => {
        if (!isInHoverQuery(rule)) rules.push(rule);
      });

      for (const rule of rules) {
        const others = rule.selectors.filter((selector) => !HOVER.test(selector));
        const query = new AtRule({ name: 'media', params: '(hover: hover)', source: rule.source });
        query.append(rule.clone({ selectors: rule.selectors.filter((selector) => HOVER.test(selector)) }));
        rule.after(query);
        if (others.length > 0) rule.selectors = others;
        else rule.remove();
      }
    },
  };
}

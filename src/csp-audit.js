import '@aceshooting/lyra-ui/all.js';

const violations = [];
document.addEventListener('securitypolicyviolation', ev => {
  violations.push({
    directive: ev.violatedDirective,
    effectiveDirective: ev.effectiveDirective,
    blockedURI: ev.blockedURI,
    sample: ev.sample,
    tag: ev.target instanceof Element ? ev.target.tagName.toLowerCase() : null,
  });
});

window.__LYRA_CSP_AUDIT__ = {
  async run(tags) {
    const stage = document.getElementById('stage');
    stage.textContent = '';
    violations.length = 0;
    const perTag = [];
    for (const tag of tags) {
      const before = violations.length;
      const el = document.createElement(tag);
      stage.appendChild(el);
      if (el.updateComplete) {
        try {
          await el.updateComplete;
        } catch {
          // Recorded separately by pageerror if any
        }
      }
      if (violations.length > before) {
        perTag.push({ tag, violations: violations.slice(before) });
      }
      el.remove();
    }
    return {
      totalTags: tags.length,
      totalViolations: violations.length,
      offendingTags: perTag,
    };
  },
};

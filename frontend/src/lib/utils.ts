import { createCn } from 'cn/config'

// Hippocampe text sizes (styles/hippocampe.css) are font sizes: without this, `text-hc-<size>` and
// `text-hc-<color>` in one call would be merged as the same group and the size dropped.
export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [
        { text: ['hc-meta', 'hc-body', 'hc-lead', 'hc-step', 'hc-title', 'hc-desktop-title', 'hc-session-body', 'hc-question', 'hc-greeting'] },
      ],
    },
  },
})

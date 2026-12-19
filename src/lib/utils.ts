import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The theme's named type sizes (tailwind.config.js fontSize) must be known to
// tailwind-merge, or it reads `text-title` as a colour and drops it when a
// `text-foreground` follows.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display', 'title', 'heading', 'headline', 'body', 'callout', 'caption', 'micro',
            // legacy sizes still used by screens not yet redesigned
            'section', 'lede', 'label', 'small', 'tiny', 'stat',
          ],
        },
      ],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

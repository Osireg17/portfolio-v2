import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Served at /notes on the portfolio domain. The portfolio's CRA build empties
// build/ first, so this app must build AFTER it (see root package.json).
export default defineConfig({
  base: '/notes',
  outDir: '../build/notes',
  trailingSlash: 'always',
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
  },
  integrations: [
    starlight({
      title: 'Interview Notes',
      description: 'System design, data structures, algorithms and LeetCode patterns.',
      // Auto-size interactive visualisation iframes from the height they report.
      head: [
        {
          tag: 'script',
          content:
            "window.addEventListener('message',function(e){var d=e.data;if(!d||d.type!=='viz-height')return;" +
            "var f=document.querySelectorAll('iframe.viz');for(var i=0;i<f.length;i++){" +
            "if(f[i].contentWindow===e.source){f[i].style.height=(d.h+2)+'px';}}});",
        },
      ],
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/Osireg17' },
      ],
      customCss: [
        '@fontsource/inter/400.css',
        '@fontsource/inter/600.css',
        'katex/dist/katex.min.css',
        './src/styles/theme.css',
      ],
      sidebar: [
        {
          label: 'System Design',
          items: [
            { label: 'Start here', slug: 'system-design' },
            { label: '1. Foundations', autogenerate: { directory: 'system-design/foundations' } },
            { label: '2. Networking and APIs', autogenerate: { directory: 'system-design/networking-and-apis' } },
            { label: '3. Microservices', autogenerate: { directory: 'system-design/microservices' } },
            { label: '4. Data and storage', autogenerate: { directory: 'system-design/data-and-storage' } },
            { label: '5. Messaging and async', autogenerate: { directory: 'system-design/messaging' } },
            { label: '6. Reliability and resilience', autogenerate: { directory: 'system-design/reliability' } },
            { label: '7. Operating in production', autogenerate: { directory: 'system-design/operations' } },
            { label: '8. Design trade-offs', autogenerate: { directory: 'system-design/trade-offs' } },
          ],
        },
        { label: 'Data Structures & Algorithms', autogenerate: { directory: 'dsa' } },
      ],
    }),
  ],
});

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
        { tag: 'script', attrs: { src: '/notes/lang-tabs.js', defer: true } },
        {
          tag: 'script',
          content:
            "window.addEventListener('message',function(e){var d=e.data;if(!d||d.type!=='viz-height')return;" +
            "var f=document.querySelectorAll('iframe.viz');for(var i=0;i<f.length;i++){" +
            "if(f[i].contentWindow===e.source){f[i].style.height=(d.h+2)+'px';}}});",
        },
        // Desktop hide/show toggles for the left sidebar and the right "On this page" panel
        // (state remembered in localStorage).
        {
          tag: 'script',
          content:
            "document.addEventListener('DOMContentLoaded',function(){var h=document.documentElement;" +
            "function mk(attr,key,cls,what,openCh,shutCh){try{if(localStorage.getItem(key)==='1')h.setAttribute(attr,'');}catch(e){}" +
            "var b=document.createElement('button');b.type='button';b.className='panel-toggle '+cls;" +
            "function sync(){var x=h.hasAttribute(attr);b.setAttribute('aria-label',(x?'Show ':'Hide ')+what);b.setAttribute('aria-expanded',String(!x));b.textContent=x?shutCh:openCh;}" +
            "b.addEventListener('click',function(){var x=h.toggleAttribute(attr);try{localStorage.setItem(key,x?'1':'0');}catch(e){}sync();});" +
            "sync();document.body.appendChild(b);}" +
            "mk('data-sidebar-hidden','notes-sidebar-hidden','panel-toggle-left','sidebar','\\u2039','\\u203A');" +
            "if(document.querySelector('.right-sidebar'))mk('data-toc-hidden','notes-toc-hidden','panel-toggle-right','table of contents','\\u203A','\\u2039');});",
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
          collapsed: true,
          items: [
            { label: 'Start here', slug: 'system-design' },
            { label: '1. Foundations', collapsed: true, autogenerate: { directory: 'system-design/foundations' } },
            { label: '2. Networking and APIs', collapsed: true, autogenerate: { directory: 'system-design/networking-and-apis' } },
            { label: '3. Microservices', collapsed: true, autogenerate: { directory: 'system-design/microservices' } },
            { label: '4. Data and storage', collapsed: true, autogenerate: { directory: 'system-design/data-and-storage' } },
            { label: '5. Messaging and async', collapsed: true, autogenerate: { directory: 'system-design/messaging' } },
            { label: '6. Reliability and resilience', collapsed: true, autogenerate: { directory: 'system-design/reliability' } },
            { label: '7. Operating in production', collapsed: true, autogenerate: { directory: 'system-design/operations' } },
            { label: '8. Design trade-offs', collapsed: true, autogenerate: { directory: 'system-design/trade-offs' } },
          ],
        },
        {
          label: 'Data Structures & Algorithms',
          collapsed: true,
          items: [
            { label: 'Start here', slug: 'dsa' },
            { label: '1. Foundations', collapsed: true, autogenerate: { directory: 'dsa/foundations' } },
            {
              label: '2. Data structures',
              collapsed: true,
              items: [
                { label: 'Arrays and strings', collapsed: true, autogenerate: { directory: 'dsa/data-structures/arrays-and-strings' } },
                { label: 'Linked lists', collapsed: true, autogenerate: { directory: 'dsa/data-structures/linked-lists' } },
                { label: 'Stacks and queues', collapsed: true, autogenerate: { directory: 'dsa/data-structures/stacks-and-queues' } },
                { label: 'Hashing', collapsed: true, autogenerate: { directory: 'dsa/data-structures/hashing' } },
                { label: 'Trees', collapsed: true, autogenerate: { directory: 'dsa/data-structures/trees' } },
                { label: 'Heaps', collapsed: true, autogenerate: { directory: 'dsa/data-structures/heaps' } },
                { label: 'Tries', collapsed: true, autogenerate: { directory: 'dsa/data-structures/tries' } },
                { label: 'Graphs', collapsed: true, autogenerate: { directory: 'dsa/data-structures/graphs' } },
                { label: 'Advanced structures', collapsed: true, autogenerate: { directory: 'dsa/data-structures/advanced' } },
              ],
            },
            {
              label: '3. Algorithms',
              collapsed: true,
              items: [
                { label: 'Searching', collapsed: true, autogenerate: { directory: 'dsa/algorithms/searching' } },
                { label: 'Sorting', collapsed: true, autogenerate: { directory: 'dsa/algorithms/sorting' } },
              ],
            },
          ],
        },
        { label: 'LeetCode Patterns', collapsed: true, autogenerate: { directory: 'leetcode-patterns' } },
      ],
    }),
  ],
});

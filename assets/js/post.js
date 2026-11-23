// Blog post enhancements: heading links, table of contents, copy buttons on code blocks.
// Everything here is progressive: posts read fine without it.
(function () {
  'use strict';

  onDomReady(() => {
    const content = document.querySelector('.post-content');
    if (!content) return;

    // Kramdown gives Markdown headings ids; raw-HTML headings don't, so add one.
    const used = new Set(Array.from(content.querySelectorAll('[id]')).map((el) => el.id));
    content.querySelectorAll('h2:not([id]), h3:not([id])').forEach((heading) => {
      const base = heading.textContent.trim().toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-') || 'section';
      let id = base;
      for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
      used.add(id);
      heading.id = id;
    });

    const headings = Array.from(content.querySelectorAll('h2[id], h3[id]'));

    // 1. Link to each section (Kramdown gives headings ids automatically).
    headings.forEach((heading) => {
      const link = document.createElement('a');
      link.className = 'heading-anchor';
      link.href = `#${heading.id}`;
      link.setAttribute('aria-label', `Link to section: ${heading.textContent.trim()}`);
      link.textContent = '#';
      heading.appendChild(link);
    });

    // 2. Table of contents for longer posts (3 or more sections).
    const sections = headings.filter((h) => h.tagName === 'H2');
    if (sections.length >= 3) {
      const nav = document.createElement('nav');
      nav.className = 'post-toc';
      nav.setAttribute('aria-label', 'On this page');

      const details = document.createElement('details');
      details.open = window.matchMedia('(width > 768px)').matches;
      const summary = document.createElement('summary');
      summary.textContent = 'On this page';
      details.appendChild(summary);

      // Posts whose headings (at either level) carry their own numbers ("1. ...") would be
      // numbered twice, so every list in the contents drops its automatic numbers.
      const ownNumbers = headings.some((h) => /^\s*\d+[.)]\s/.test(h.textContent));
      const newList = () => {
        const ol = document.createElement('ol');
        if (ownNumbers) ol.className = 'post-toc-unnumbered';
        ol.setAttribute('role', 'list'); // list-style: none (always in the wide sidebar) drops list semantics in Safari
        return ol;
      };
      const linkFor = new Map();
      const list = newList();
      let sublist = null;
      headings.forEach((heading) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `#${heading.id}`;
        // Heading text without the "#" anchor we just appended
        link.textContent = heading.firstChild ? Array.from(heading.childNodes)
          .filter((n) => !(n.classList && n.classList.contains('heading-anchor')))
          .map((n) => n.textContent).join('').trim() : heading.textContent.trim();
        item.appendChild(link);
        linkFor.set(heading, link);
        if (heading.tagName === 'H2') {
          list.appendChild(item);
          sublist = null;
        } else if (list.lastElementChild) {
          if (!sublist) {
            sublist = newList();
            list.lastElementChild.appendChild(sublist);
          }
          sublist.appendChild(item);
        }
      });

      details.appendChild(list);
      nav.appendChild(details);
      const sidebar = document.querySelector('.post-sidebar');
      if (sidebar) sidebar.appendChild(nav);
      else content.parentNode.insertBefore(nav, content);
      const scroller = nav; // on wide screens the list scrolls inside the sidebar card

      // Fade the bottom of a long list while there is more below (see post.css).
      const updateFade = () => {
        const scrollable = nav.scrollHeight > nav.clientHeight + 1;
        nav.classList.toggle('is-scrollable', scrollable);
        nav.classList.toggle('at-end', !scrollable || nav.scrollTop + nav.clientHeight >= nav.scrollHeight - 2);
      };
      nav.addEventListener('scroll', updateFade, { passive: true });
      if ('ResizeObserver' in window) new ResizeObserver(updateFade).observe(nav);
      updateFade();

      // On wide screens the list is a sidebar: always open, and the summary is a label.
      const wide = window.matchMedia('(width >= 1200px)');
      const keepOpen = () => { if (wide.matches) details.open = true; };
      keepOpen();
      wide.addEventListener('change', keepOpen);
      summary.addEventListener('click', (e) => { if (wide.matches) e.preventDefault(); });

      // Mark the section being read: the last heading that has scrolled past the navbar.
      let current = null;
      const markCurrent = () => {
        let active = null;
        for (const heading of headings) {
          if (heading.getBoundingClientRect().top > 140) break;
          active = heading;
        }
        const link = active ? linkFor.get(active) : null;
        if (link === current) return;
        if (current) current.removeAttribute('aria-current');
        if (link) link.setAttribute('aria-current', 'location');
        current = link;
        // Keep the highlighted entry visible when the sidebar itself has to scroll.
        if (link && wide.matches && scroller.scrollHeight > scroller.clientHeight) {
          const r = link.getBoundingClientRect();
          const box = scroller.getBoundingClientRect();
          if (r.top < box.top || r.bottom > box.bottom) scroller.scrollTop += r.top - box.top - box.height / 3;
        }
      };
      let queued = false;
      window.addEventListener('scroll', () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; markCurrent(); });
      }, { passive: true });
      markCurrent();
    }

    // 3. A code block that scrolls sideways must be focusable, or keyboard users cannot reach
    //    the clipped part. Only overflowing blocks get a tab stop, and it follows resizes.
    const blocks = Array.from(content.querySelectorAll('pre'));
    // Tables scroll the same way. Each gets a wrapper to do the scrolling, so the table itself
    // keeps its table semantics for screen readers.
    const tableWrappers = Array.from(content.querySelectorAll('table')).map((table) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'table-scroll';
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
      return wrapper;
    });
    const markScrollable = (el) => {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.setAttribute('tabindex', '0');
        el.setAttribute('role', 'region');
        el.setAttribute('aria-label', el.tagName === 'PRE' ? 'Code example' : 'Table');
      } else {
        el.removeAttribute('tabindex');
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
      }
    };
    const scrollables = blocks.concat(tableWrappers);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver((entries) => entries.forEach((entry) => markScrollable(entry.target)));
      scrollables.forEach((el) => observer.observe(el));
    } else {
      scrollables.forEach(markScrollable);
    }
    // The code font can load after first layout and change the line widths.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => scrollables.forEach(markScrollable));

    // 4. Copy button on every code block.
    if (navigator.clipboard && window.isSecureContext) {
      content.querySelectorAll('pre').forEach((pre) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'code-block';
        pre.parentNode.insertBefore(wrapper, pre);
        wrapper.appendChild(pre);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'copy-button';
        button.textContent = 'Copy';
        wrapper.appendChild(button);

        const status = document.createElement('span');
        status.className = 'sr-only';
        status.setAttribute('aria-live', 'polite');
        wrapper.appendChild(status);

        let reset;
        button.addEventListener('click', async () => {
          const code = pre.querySelector('code') || pre;
          try {
            await navigator.clipboard.writeText(code.innerText.replace(/\n$/, ''));
            button.textContent = 'Copied';
            status.textContent = 'Code copied to clipboard';
          } catch (e) {
            button.textContent = 'Copy failed';
            status.textContent = 'Could not copy the code';
          }
          button.classList.add('copied');
          clearTimeout(reset);
          reset = setTimeout(() => {
            button.textContent = 'Copy';
            button.classList.remove('copied');
            status.textContent = '';
          }, 2000);
        });
      });
    }

    // 5. Text width on wide screens: Narrow, Medium (the default) or Wide. Saved like the colour
    //    palette and applied before first paint by theme-init.js.
    const widthButtons = Array.from(document.querySelectorAll('.width-option'));
    if (widthButtons.length) {
      const root = document.documentElement;
      const KEY = 'post-width-preference';
      const currentWidth = () => root.getAttribute('data-post-width') || 'medium';
      const render = () => widthButtons.forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.width === currentWidth()));
      });
      render();
      widthButtons.forEach((button) => button.addEventListener('click', () => {
        const width = button.dataset.width;
        if (width === currentWidth()) return;
        // Keep the reader's place: note what's at the top of the screen, then put it back there.
        const anchor = Array.from(content.children).find((el) => el.getBoundingClientRect().bottom > 120);
        const before = anchor ? anchor.getBoundingClientRect().top : 0;
        if (width === 'medium') root.removeAttribute('data-post-width');
        else root.setAttribute('data-post-width', width);
        try {
          if (width === 'medium') localStorage.removeItem(KEY);
          else localStorage.setItem(KEY, width);
        } catch (e) { /* storage blocked: the choice lasts for this page only */ }
        render();
        // Correct after the new layout has applied (with reduced motion on, every property gets a
        // 0.01ms transition, so the width only settles on a later frame).
        if (anchor) {
          requestAnimationFrame(() => requestAnimationFrame(() => {
            window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
          }));
        }
      }));
    }
  });
})();

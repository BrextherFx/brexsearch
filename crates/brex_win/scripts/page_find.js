(() => {
  window.__search = window.__search || {};
  let marks = [];
  let activeIdx = -1;

  const ensureStyle = () => {
    if (document.getElementById('__search_find_style')) return;
    const st = document.createElement('style');
    st.id = '__search_find_style';
    st.textContent = `mark.__search_match{background:#fde047;color:#111;border-radius:2px;padding:0 1px;}mark.__search_match.__active{background:#fb923c;color:#000;outline:2px solid #f97316;}`;
    document.head.appendChild(st);
  };

  const clearMarks = () => {
    for (const m of marks) {
      const parent = m.parentNode;
      if (!parent) continue;
      parent.replaceChild(document.createTextNode(m.textContent || ''), m);
      parent.normalize();
    }
    marks = [];
    activeIdx = -1;
  };

  window.__search.findClear = () => { clearMarks(); return { count: 0, activeIndex: 0 }; };

  window.__search.find = (query, stepDelta = 0) => {
    ensureStyle();
    if (!query) { clearMarks(); return { count: 0, activeIndex: 0 }; }

    if (stepDelta !== 0 && marks.length > 0 && window.__search._lastQuery === query) {
      marks[activeIdx]?.classList.remove('__active');
      activeIdx = (activeIdx + stepDelta + marks.length) % marks.length;
      marks[activeIdx].classList.add('__active');
      marks[activeIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { count: marks.length, activeIndex: activeIdx + 1 };
    }

    clearMarks();
    window.__search._lastQuery = query;
    const needle = query.toLowerCase();
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || /^(SCRIPT|STYLE|NOSCRIPT|MARK)$/i.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    for (const textNode of nodes) {
      const text = textNode.nodeValue;
      const lower = text.toLowerCase();
      let idx = lower.indexOf(needle);
      if (idx === -1) continue;

      const frag = document.createDocumentFragment();
      let last = 0;
      while (idx !== -1 && marks.length < 1500) {
        if (idx > last) frag.appendChild(document.createTextNode(text.slice(last, idx)));
        const mk = document.createElement('mark');
        mk.className = '__search_match';
        mk.textContent = text.slice(idx, idx + query.length);
        frag.appendChild(mk);
        marks.push(mk);
        last = idx + query.length;
        idx = lower.indexOf(needle, last);
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      textNode.parentNode?.replaceChild(frag, textNode);
    }

    if (marks.length > 0) {
      activeIdx = 0;
      marks[0].classList.add('__active');
      marks[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return { count: marks.length, activeIndex: marks.length > 0 ? 1 : 0 };
  };
})();

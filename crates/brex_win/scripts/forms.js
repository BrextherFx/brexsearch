(() => {
  window.__search = window.__search || {};
  const post = (obj) => { try { window.chrome?.webview?.postMessage(JSON.stringify(obj)); } catch {} };

  const setNativeValue = (el, value) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc?.set) desc.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement)) return;
    const type = (el.type || 'text').toLowerCase();
    const ac = (el.autocomplete || '').toLowerCase();
    if (type === 'password' || ac === 'username' || ac === 'current-password') {
      const r = el.getBoundingClientRect();
      post({ type: 'form_focus', kind: 'login', host: location.hostname, x: r.left, y: r.bottom });
    } else if (/^(email|tel|name|given-name|family-name|street-address|postal-code)/.test(ac) || type === 'email' || type === 'tel') {
      const r = el.getBoundingClientRect();
      post({ type: 'form_focus', kind: 'contact', host: location.hostname, x: r.left, y: r.bottom });
    }
  }, true);

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    const pw = form.querySelector('input[type="password"]');
    if (!pw || !pw.value) return;
    const userInput = form.querySelector('input[type="email"], input[autocomplete="username"], input[name*="user" i], input[name*="email" i], input[type="text"]');
    post({
      type: 'credentials_submit',
      host: location.hostname,
      username: userInput?.value || '',
      password: pw.value
    });
  }, true);

  window.__search.fillLogin = (username, password) => {
    const form = document.activeElement?.closest?.('form') || document;
    const userInput = form.querySelector('input[type="email"], input[autocomplete="username"], input[name*="user" i], input[name*="email" i], input[type="text"]');
    const pwInput = form.querySelector('input[type="password"]');
    if (userInput && username) setNativeValue(userInput, username);
    if (pwInput && password) setNativeValue(pwInput, password);
    return !!(userInput || pwInput);
  };

  window.__search.fillContact = (contact) => {
    const map = [
      ['given-name', contact.GivenName], ['family-name', contact.FamilyName], ['name', contact.FullName],
      ['email', contact.Email], ['tel', contact.Phone], ['organization', contact.Organization],
      ['street-address', contact.StreetAddress], ['address-level2', contact.City],
      ['address-level1', contact.State], ['postal-code', contact.PostalCode], ['country', contact.Country]
    ];
    let count = 0;
    for (const [token, val] of map) {
      if (!val) continue;
      document.querySelectorAll(`input[autocomplete*="${token}"], input[name*="${token}" i]`).forEach(el => {
        setNativeValue(el, val);
        count++;
      });
    }
    return count;
  };
})();

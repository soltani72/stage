/*
 * support.js — رندر سبک صفحه‌های *.dc.html برای نمایش روی GitHub Pages.
 * فقط همان بخشی را پیاده می‌کند که این پروژه استفاده می‌کند:
 * <x-dc>، <helmet>، <sc-for list as>، <sc-if value>، اتصال {{…}} در متن و ویژگی‌ها،
 * رویدادهای onClick/onChange و کلاس DCLogic با state و setState.
 */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      Object.assign(this.state, typeof patch === 'function' ? patch(this.state) : patch);
      if (this._render) this._render();
    }
    renderVals() { return {}; }
  }
  window.DCLogic = DCLogic;

  const cache = new Map();
  function evaluate(expr, scope) {
    let fn = cache.get(expr);
    if (!fn) {
      fn = new Function('__s', 'with (__s) { return (' + expr + '); }');
      cache.set(expr, fn);
    }
    try { return fn(scope); } catch (e) { console.warn('[support.js]', expr, e); return undefined; }
  }

  const SINGLE = /^\s*\{\{([\s\S]+?)\}\}\s*$/;
  const ANY = /\{\{([\s\S]+?)\}\}/g;
  const interpolate = (str, scope) =>
    str.replace(ANY, (_, e) => { const v = evaluate(e, scope); return v == null ? '' : String(v); });
  const BOOL_PROPS = new Set(['checked', 'disabled', 'selected', 'hidden', 'readonly', 'required']);

  function renderNode(node, scope, out) {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.nodeValue;
      out.appendChild(document.createTextNode(t.includes('{{') ? interpolate(t, scope) : t));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.localName;

    if (tag === 'sc-for') {
      const list = evaluate(SINGLE.exec(node.getAttribute('list'))[1], scope) || [];
      const as = node.getAttribute('as') || 'item';
      list.forEach((item, index) => {
        const inner = Object.create(scope);
        inner[as] = item;
        inner.$index = index;
        node.childNodes.forEach(c => renderNode(c, inner, out));
      });
      return;
    }
    if (tag === 'sc-if') {
      if (evaluate(SINGLE.exec(node.getAttribute('value'))[1], scope)) {
        node.childNodes.forEach(c => renderNode(c, scope, out));
      }
      return;
    }

    const el = node.cloneNode(false);
    for (const attr of Array.from(node.attributes)) {
      if (!attr.value.includes('{{')) continue;
      const name = attr.name;
      const single = SINGLE.exec(attr.value);
      if (name.startsWith('on')) {
        el.removeAttribute(name);
        const fn = single && evaluate(single[1], scope);
        if (typeof fn === 'function') el.addEventListener(name.slice(2).toLowerCase(), fn);
      } else if (single) {
        const v = evaluate(single[1], scope);
        if (BOOL_PROPS.has(name)) {
          el.removeAttribute(name);
          if (v) el.setAttribute(name, '');
          if (name in el) el[name] = !!v;
        } else if (v == null || v === false) {
          el.removeAttribute(name);
        } else {
          el.setAttribute(name, String(v));
        }
      } else {
        el.setAttribute(name, interpolate(attr.value, scope));
      }
    }
    node.childNodes.forEach(c => renderNode(c, scope, el));
    out.appendChild(el);
  }

  function boot() {
    const host = document.querySelector('x-dc');
    if (!host) return;

    const helmet = host.querySelector('helmet');
    if (helmet) {
      Array.from(helmet.childNodes).forEach(n => document.head.appendChild(n));
      helmet.remove();
    }

    const template = document.createDocumentFragment();
    while (host.firstChild) template.appendChild(host.firstChild);
    host.style.display = 'block';

    let Component = DCLogic;
    const script = document.querySelector('script[data-dc-script]');
    if (script) {
      try { Component = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic); }
      catch (e) { console.error('[support.js] script error', e); }
    }
    let props = {};
    try { props = JSON.parse(script && script.dataset.props || '{}'); } catch (e) { /* ignore */ }

    const instance = new Component(props);
    instance._render = function () {
      const vals = Object.assign(Object.create(null), instance.renderVals() || {});
      const frag = document.createDocumentFragment();
      template.childNodes.forEach(c => renderNode(c, vals, frag));
      host.replaceChildren(frag);
    };
    instance._render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* حالت تمام‌صفحه روی گوشی: صفحه به اندازه صفحه‌نمایش کش می‌آید و محتوای وسط اسکرول می‌خورد */
(function () {
  var st = document.createElement('style');
  st.textContent = 'html.fill,html.fill body{height:100%;overflow:hidden}' +
    'html.fill [style*="height: 844px"]{width:100%!important;height:100dvh!important}' +
    'html.fill [style*="height: 844px"]>main{overflow-y:auto;min-height:0}';
  document.head.appendChild(st);
})();

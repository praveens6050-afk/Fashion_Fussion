const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(__dirname + '/customer-app.js', 'utf8');

function render(pathname) {
  const nodes = [];
  const handlers = {};
  const element = tag => ({ tag, dataset: {}, children: [], attributes: {},
    setAttribute(key, value) { this.attributes[key] = value; },
    appendChild(child) { this.children.push(child); },
    addEventListener(key, fn) { this[key] = fn; }
  });
  const window = { addEventListener(key, fn) { handlers[key] = fn; } };
  window.top = window.self = window;
  vm.runInNewContext(source, { window, location: { pathname }, document: {
    querySelector() { return null; }, createElement: element,
    body: { appendChild(node) { nodes.push(node); } }
  }});
  return { nodes, handlers };
}
test('product navigation highlights Browse', () => {
  const { nodes } = render('/product.html');
  assert.equal(nodes[0].children.length, 5);
  assert.equal(nodes[0].children[1].attributes['aria-current'], 'page');
});
test('clean account URLs highlight Account', () => {
  assert.equal(render('/account').nodes[0].children[4].attributes['aria-current'], 'page');
});
test('checkout remains focused', () => assert.equal(render('/checkout.html').nodes.length, 0));
test('install prompt exposes the button', () => {
  const { nodes, handlers } = render('/');
  assert.equal(nodes[1].hidden, true);
  let prevented = false;
  handlers.beforeinstallprompt({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(nodes[1].hidden, false);
  handlers.appinstalled();
  assert.equal(nodes[1].hidden, true);
});


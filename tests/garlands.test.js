import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { transformWithEsbuild } from 'vite';
import { JSDOM } from 'jsdom';

test('row garlands mount after parent refs attach and follow responsive rows', { timeout: 30000 }, async () => {
  const project = fileURLToPath(new URL('../', import.meta.url));
  const data = resolve(project, 'data');
  await mkdir(data, { recursive: true });
  const directory = await mkdtemp(resolve(data, 'garland-test-'));
  const dom = new JSDOM('<!doctype html><html style="font-size:16px"><body><div id="test-root"></div></body></html>', { url: 'http://localhost/' });
  const prior = new Map();
  function install(key, value) {
    prior.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  let viewport = 1600, columns = 4;
  const callbacks = new Set();
  install('window', dom.window);
  install('document', dom.window.document);
  install('navigator', dom.window.navigator);
  install('getComputedStyle', dom.window.getComputedStyle.bind(dom.window));
  install('requestAnimationFrame', callback => setTimeout(callback, 0));
  install('cancelAnimationFrame', clearTimeout);
  install('IS_REACT_ACT_ENVIRONMENT', true);
  install('ResizeObserver', class {
    constructor(callback) { this.callback = callback; callbacks.add(callback); }
    observe() {}
    disconnect() { callbacks.delete(this.callback); }
  });
  Object.defineProperty(dom.window.document.documentElement, 'clientWidth', { configurable: true, get: () => viewport });
  dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    if (this.dataset.ticket !== undefined) {
      const index = Number(this.dataset.ticket), width = 220, gap = 24;
      const rowWidth = columns * width + (columns - 1) * gap;
      const left = (viewport - rowWidth) / 2 + (index % columns) * (width + gap);
      const top = 140 + Math.floor(index / columns) * 300;
      return { x: left, y: top, left, right: left + width, top, bottom: top + 240, width, height: 240 };
    }
    return { x: 0, y: 100, left: 0, right: viewport, top: 100, bottom: 900, width: viewport, height: 800 };
  };

  let root;
  try {
    await writeFile(resolve(directory, 'photos.mjs'), `import React from 'react';
export const FestiveGarland=()=>React.createElement('span',{'data-garland':'true'});
export const GarlandPhoto=props=>React.createElement('figure',{'data-photo':'true',className:props.className});`);
    const source = (await readFile(resolve(project, 'src/RowGarlands.jsx'), 'utf8'))
      .replace(/from\s+['"]\.\/PhotoMemories\.jsx['"]/, "from './photos.mjs'");
    const { code } = await transformWithEsbuild(source, 'RowGarlands.jsx', { loader: 'jsx', jsx: 'transform' });
    const modulePath = resolve(directory, 'rows.mjs');
    await writeFile(modulePath, code);
    const React = await import('react');
    const { createRoot } = await import('react-dom/client');
    const { RowGarlands } = await import(pathToFileURL(modulePath).href);
    function Harness() {
      const sectionRef = React.useRef(null), gridRef = React.useRef(null);
      return React.createElement('section', { ref: sectionRef },
        // Preserve the production ordering: decoration before the grid sibling.
        React.createElement(RowGarlands, { sectionRef, gridRef, memories: { step: 0 } }),
        React.createElement('div', { ref: gridRef }, Array.from({ length: 8 }, (_, i) =>
          React.createElement('div', { key: i, 'data-ticket': i }, 'Номинация'))));
    }
    root = createRoot(document.getElementById('test-root'));
    await React.act(async () => { root.render(React.createElement(Harness)); });
    assert.equal(document.querySelectorAll('[data-garland]').length, 2, 'first visit must render both row wires');
    assert.equal(document.querySelectorAll('[data-photo]').length, 2, 'wide layout keeps one photo per nomination row');

    await React.act(async () => {
      columns = 2; viewport = 900;
      for (const callback of callbacks) callback();
      await new Promise(resolve => setTimeout(resolve, 20));
    });
    assert.equal(document.querySelectorAll('[data-garland]').length, 4);

    await React.act(async () => {
      columns = 1; viewport = 390;
      window.dispatchEvent(new window.Event('resize'));
      await new Promise(resolve => setTimeout(resolve, 20));
    });
    assert.equal(document.querySelectorAll('[data-garland]').length, 8);
    assert.equal(document.querySelectorAll('[data-photo]').length, 0, 'photos must not overlap a narrow ticket column');
    await React.act(async () => root.unmount());
    root = null;
    assert.equal(callbacks.size, 0, 'observers must be removed after leaving the voting page');
  } finally {
    if (root) { const React = await import('react'); await React.act(async () => root.unmount()); }
    dom.window.close();
    for (const [key, descriptor] of prior) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    if (dirname(directory) === data) await rm(directory, { recursive: true, force: true });
  }
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";

const scrollSource = await readFile(new URL("../js/interactions/result-scroll.js", import.meta.url), "utf8");

test("结果页底部只有重测入口", async () => {
  const html = await readFile(new URL("../html/result.html", import.meta.url), "utf8");
  const actions = html.match(/<div class="result-actions">([\s\S]*?)<\/div>/u)?.[1];
  assert.match(actions, /^\s*<a class="info-action result-action" href="\/(?:quiz|html\/text\.html)\?restart=1">重测一次<\/a>\s*$/u);
});

function element() {
  const events = new Map();
  return { hidden: false, style: {}, attributes: {},
    scrollTop: 0, scrollHeight: 900, clientHeight: 400, clientLeft: 0, clientTop: 0,
    rect: { top: 24, left: 0, right: 390, height: 600, width: 390 },
    addEventListener(type, fn) { events.set(type, fn); },
    fire(type) { return events.get(type)?.(); },
    setAttribute(key, value) { this.attributes[key] = value; },
    getBoundingClientRect() { return this.rect; },
  };
}

test("结果正文变化后滚动范围同步，滚动条控制整个解读区", () => {
  const nodes = Object.fromEntries([".result-frame", ".result-content", "#result-scrollbar", "#result-copy", "#result-layout"]
    .map((key) => [key, element()]));
  const observed = [];
  let onResize;
  const context = { document: { querySelector: (key) => nodes[key] }, window: { addEventListener() {} },
    ResizeObserver: class { constructor(fn) { onResize = fn; } observe(node) { observed.push(node); } } };
  vm.runInNewContext(scrollSource, context);
  const content = nodes[".result-content"];
  const scrollbar = nodes["#result-scrollbar"];
  assert.equal(scrollbar.max, "500");
  assert.equal(scrollbar.hidden, false);
  assert.ok(observed.includes(nodes["#result-copy"]));
  assert.ok(observed.includes(nodes["#result-layout"]));
  scrollbar.value = "200";
  scrollbar.fire("input");
  assert.equal(content.scrollTop, 200);
  assert.equal(scrollbar.attributes["aria-valuetext"], "40%");
  content.scrollHeight = 2200;
  onResize();
  assert.equal(scrollbar.max, "1800");
  content.scrollHeight = 400;
  onResize();
  assert.equal(scrollbar.hidden, true);
  content.hidden = true;
  content.scrollHeight = 900;
  onResize();
  assert.equal(scrollbar.hidden, true);
});

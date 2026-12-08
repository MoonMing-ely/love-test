import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";

const root = new URL("../", import.meta.url);
const pageFiles = new Map([
  ["/", "index.html"], ["/about", "html/about.html"], ["/quiz", "html/text.html"], ["/result", "html/result.html"],
]);

test("页面使用存在的网站根路径，首页备案号链接工信部", async () => {
  for (const page of pageFiles.values()) {
    const source = await readFile(new URL(page, root), "utf8");
    if (page === "index.html") {
      assert.match(source, /<footer class="icp-footer">\s*<a href="https:\/\/beian\.miit\.gov\.cn\/"[^>]*>苏ICP备2026090245号-1<\/a>/u);
    }
    for (const match of source.matchAll(/\b(?:href|src|data-result-page)="([^"]+)"/gu)) {
      const value = match[1].replaceAll("&amp;", "&");
      if (page === "index.html" && match[0].startsWith('href="') && value === "https://beian.miit.gov.cn/") continue;
      assert.ok(value.startsWith("/") && !value.startsWith("//"), `${page}: ${value}`);
      const url = new URL(value, "http://localhost/");
      assert.ok(!url.pathname.endsWith(".html"), `${page}: 导航链接应使用短地址 ${value}`);
      await access(new URL(pageFiles.get(url.pathname) ?? `.${url.pathname}`, root));
    }
  }
});

test("CSS 字体和图片从网站根目录加载", async () => {
  for (const name of ["css/style.css", "css/content.css"]) {
    const source = await readFile(new URL(name, root), "utf8");
    for (const match of source.matchAll(/url\(["']?([^"')]+)["']?\)/gu)) {
      assert.ok(match[1].startsWith("/assets/"), `${name}: ${match[1]}`);
      await access(new URL(`.${match[1]}`, root));
    }
  }
});

test("关于页直达返回及切换使用根路径并限制来源", async () => {
  const source = await readFile(new URL("js/interactions/about-view.js", root), "utf8");
  const context = { URL, URLSearchParams };
  vm.runInNewContext(source, context);
  const api = context.AboutView;
  for (const [from, routeName, expected] of [
    ["index.html", "home", "/"], ["home", "home", "/"],
    ["text.html", "quiz", "/quiz"], ["quiz", "quiz", "/quiz"],
    ["result.html", "result", "/result"], ["result", "result", "/result"],
    ["invalid.html", "home", "/"],
  ]) {
    assert.equal(api.fallback(`?from=${from}`), expected);
    for (const view of ["project", "result"]) {
      assert.equal(api.route(view, expected), `/about?view=${view}&from=${routeName}`);
    }
  }
});

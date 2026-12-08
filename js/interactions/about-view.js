(function (global) {
  "use strict";
  const views = new Set(["project", "result"]);
  const sourcePaths = new Map([
    ["/", "/"], ["/quiz", "/quiz"], ["/result", "/result"],
    ["/index.html", "/"], ["/html/text.html", "/quiz"], ["/html/result.html", "/result"],
  ]);
  const sourceNames = new Map([["/", "home"], ["/quiz", "quiz"], ["/result", "result"]]);
  const returnPaths = new Map([
    ["quiz", "/quiz"], ["result", "/result"], ["text.html", "/quiz"], ["result.html", "/result"],
  ]);
  const viewName = value => views.has(value) ? value : "project";

  function sourceRoute(value, base) {
    try {
      const url = new URL(value, base);
      if (url.origin !== new URL(base).origin) return null;
      const path = sourcePaths.get(url.pathname);
      if (!path) return null;
      if (url.searchParams.get("restart") === "1") url.searchParams.delete("restart");
      return path + url.search + url.hash;
    } catch { return null; }
  }

  function route(view, source) {
    const name = sourceNames.get(source.split(/[?#]/)[0]) ?? "home";
    return `/about?view=${viewName(view)}&from=${name}`;
  }

  function fallback(search) {
    const name = new URLSearchParams(search).get("from");
    return returnPaths.get(name) ?? "/";
  }

  function create() {
    const root = document.createElement("main");
    root.className = "home about-page";
    root.dataset.page = "about";
    root.innerHTML = `<nav class="top-actions" aria-label="关于页导航">
      <a class="image-slot" href="/" data-about-view="project"><span class="circle-icon circle-icon-feather" aria-hidden="true"></span></a>
      <a class="image-slot" href="/" data-about-view="result"><span class="circle-icon circle-icon-dots" aria-hidden="true"></span></a>
    </nav><section class="content-frame about-frame" aria-label="关于页面内容区域">
      <div class="frame-side-glow" aria-hidden="true"></div>
      <div class="about-reading">
        <article class="about-copy about-author-copy" aria-labelledby="about-author-title" tabindex="0" hidden>
          <h1 id="about-author-title">作者想说</h1>
          <p><span class="about-author-accent">当我们谈论爱的时候，我们在谈论什么。</span></p>
          <p>在当下，我们似乎越来越习惯于用一种功利而轻巧的态度看待感情，衡量彼此的价值，计算付出与回报，用各种标签将复杂而鲜活的人简化为可以被评估、被选择的对象。爱情被赋予了太多原本不属于它的东西，而人与人之间朴素的情感与联结，反倒显得微不足道。关于爱情的讨论越来越丰富，关于人本身的讨论却越来越少。</p>
          <p>抛开恋人、伴侣等关系所赋予的身份，人与人之间原本就存在着许多美好的东西。相互理解、尊重、关心，以及对彼此生活的好奇，并非爱情所独有，也不必依附于某种关系而存在。爱一个人与尊重一个人，本不该是两件相互分离的事情。</p>
          <p>关于情感被骗的讨论，似乎也是如此。人们常常将被骗归因于单纯、缺爱或不够聪明，却很少去思考那些情感本身。渴望被理解、被需要，愿意相信他人、为一段关系付出，这些本是再自然不过的情感。它们可能被利用，却不应因此被嘲弄。若有着彼此的经历，身处彼此的境遇，我们或许也会做出同样的选择。</p>
          <p>这个测试只是一个有些趣味的小作品，题目与结果难免带有主观性。相比于结果本身，由此产生的思考与讨论或许更有意思，这也是制作这个测试的初衷。</p>
          <p><span class="about-author-accent">我与你并没有很多不同。我们行走在同一片大地上，同样渴望爱与理解。</span></p>
        </article>
        <article class="about-copy about-test-copy" aria-labelledby="about-test-title" tabindex="0" hidden>
          <h1 id="about-test-title">关于测试</h1>
          <p>这是一个供娱乐和自我观察的小测试。分数仅供参考，不能说明你有多大可能被骗，也不能判断某个人有没有骗你。怎么处理一段关系，请结合实际发生的事和自己的感受来决定。本测试结果不能代替心理诊断或专业建议。</p>
          <p>这里的分数和解读都来自本轮作答。题目只能覆盖部分相处情境，评分规则也可能遗漏影响判断的因素。如果测试结果与实际经历不符，请以实际发生的事和相处中的观察为准。</p>
          <p>在设计评分规则时，我们希望减少刻板印象的影响，尽量避免把对某类人的固有印象直接换算成分数。评分算法更关注你在具体情境中的行为选择，并按固定维度汇总整理多道题的回答，得出最终结果。</p>
          <p class="about-project-link">查看项目：<a href="https://github.com/MoonMing-ely/love-test" aria-haspopup="dialog">https://github.com/MoonMing-ely/love-test</a> 欢迎讨论与建议</p>
        </article>
      </div>
      <footer class="icp-footer" hidden>
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">苏ICP备2026090245号-1</a>
      </footer>
    </section>
    <dialog class="about-project-dialog" aria-labelledby="about-project-warning">
      <p id="about-project-warning">即将跳转网页，答题进度不会保留</p>
      <form method="dialog">
        <button type="submit" value="cancel" autofocus>取消</button>
        <button type="submit" value="confirm">确认</button>
      </form>
    </dialog>`;
    const frame = root.querySelector(".about-frame");
    const authorCopy = root.querySelector(".about-author-copy");
    const testCopy = root.querySelector(".about-test-copy");
    const testFooter = root.querySelector(".icp-footer");
    const controls = [...root.querySelectorAll("[data-about-view]")];
    const projectLink = testCopy.querySelector(".about-project-link a");
    const projectDialog = root.querySelector(".about-project-dialog");
    let listening = false;
    let scheduled = false;

    function leaveForProject() {
      try { global.sessionStorage.removeItem("deceptionIndexQuizStateV3"); }
      catch { /* 会话存储不可访问时仍可离开页面。 */ }
      global.location.assign(projectLink.href);
    }

    function confirmProjectLink(event) {
      event.preventDefault();
      if (projectDialog.open) return;
      if (typeof projectDialog.showModal === "function") projectDialog.showModal();
      else if (global.confirm(projectDialog.querySelector("p").textContent)) leaveForProject();
    }
    projectLink.addEventListener("click", confirmProjectLink);
    projectLink.addEventListener("auxclick", event => {
      if (event.button === 1) confirmProjectLink(event);
    });
    projectDialog.querySelector("form").addEventListener("submit", event => {
      if (event.submitter?.value === "confirm") leaveForProject();
    });

    function dismissProjectPrompt() {
      if (projectDialog.open) projectDialog.close();
    }

    function setView(active, base) {
      dismissProjectPrompt();
      authorCopy.hidden = active !== "project";
      testCopy.hidden = active !== "result";
      testFooter.hidden = testCopy.hidden;
      controls.forEach(control => {
        const current = control.dataset.aboutView === active;
        control.classList.toggle("is-active", current);
        control.href = current ? base : route(control.dataset.aboutView, base);
        control.setAttribute("aria-current", current ? "page" : "false");
        const label = current ? "返回原页面" : control.dataset.aboutView === "project" ? "作者想说" : "关于测试";
        control.setAttribute("aria-label", label);
        control.dataset.tooltip = label;
      });
    }

    function resize() {
      // 与原独立 About 页共用同一套最终尺寸规则。
      const style = getComputedStyle(root);
      const top = parseFloat(style.paddingTop);
      const bottom = parseFloat(style.paddingBottom);
      const probe = frame.cloneNode(false);
      probe.removeAttribute("style");
      Object.assign(probe.style, { position: "absolute", top: `${top}px`, left: "0", visibility: "hidden", pointerEvents: "none" });
      root.append(probe);
      const pageRect = root.getBoundingClientRect();
      const rect = probe.getBoundingClientRect();
      const offset = rect.top - pageRect.top - top;
      const height = Math.max(parseFloat(style.minHeight), top + rect.height + bottom);
      const gap = Math.max(0, height - top - offset - rect.height);
      const scale = parseFloat(style.getPropertyValue("--about-bottom-gap-scale"));
      probe.remove();
      frame.style.height = `${rect.height + gap * (1 - scale)}px`;
      frame.style.maxHeight = "none";
      frame.style.transform = `translateY(${offset}px)`;
      frame.style.setProperty("--about-frame-top", `${top + offset}px`);
    }

    function schedule() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        scheduled = false;
        if (listening && root.isConnected) resize();
      }));
    }
    function resume() {
      if (!listening) { window.addEventListener("resize", schedule); listening = true; }
      resize();
    }
    function pause() { window.removeEventListener("resize", schedule); listening = false; }
    return { root, frame, controls, setView, resize, resume, pause, dismissProjectPrompt };
  }

  global.AboutView = { create, viewName, sourceRoute, route, fallback };
})(typeof window === "undefined" ? globalThis : window);

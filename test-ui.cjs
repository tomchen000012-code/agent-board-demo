"use strict";
// 用页面元素替身执行发布页中的两个脚本，不依赖浏览器驱动或第三方包。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync(require.resolve("./index.html"), "utf8");
const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), m=>m[1]);
assert.equal(scripts.length, 2);
assert.equal(scripts[0].trim(), fs.readFileSync(require.resolve("./model.js"), "utf8").trim());
assert.ok(html.includes("connect-src 'none'"));
assert.ok(html.includes("虚构任务 · 离线演示"));

function element() {
  return {
    style:{}, textContent:"", innerHTML:"",
    querySelector(){ return null; },
    focus(){ this.focused=true; },
    scrollIntoView(){ this.scrolled=true; },
    showModal(){ this.open=true; },
    close(){ this.open=false; }
  };
}
const page = {};
for (const m of html.matchAll(/\bid="([^"]+)"/g)) page[m[1]]=element();
const ctx = vm.createContext({window:{innerWidth:1200},document:{getElementById:id=>page[id]}});
for (const s of scripts) vm.runInContext(s,ctx);
const fire = (id,key,value) => {
  const dataset = {[key]:value};
  page[id].onclick({target:{closest:()=>({dataset})}});
};
const action = key => fire("info","action",key);
const pick = id => fire("tasks","id",id);
const filter = key => fire("stats","filter",key);
const count = n => assert.equal(page.count.textContent,n+" / 9");
const rows = () => Array.from(page.tasks.innerHTML.matchAll(/data-id="([^"]+)"/g),m=>m[1]);
const sample = ctx.DemoBoard.view(ctx.DemoBoard.create());
count(9);
page.guide.onclick(); assert.ok(page.help.open);
page.close.onclick(); assert.ok(!page.help.open);

let n=0;
for (const agent of ["all","折页","墨点","星尺"]) {
  for (const key of ["all","exceptions",...Object.keys(ctx.DemoBoard.names)]) {
    page.agent.value=agent; page.status.value=key;
    page.status.onchange();
    const expected=sample.filter(t=>(agent==="all" || t.agent===agent) &&
      (key==="all" || key===t.status || (key==="exceptions" && ["failed","stopped"].includes(t.status))));
    count(expected.length);
    assert.deepEqual(rows(),Array.from(expected,t=>t.id));
    assert.doesNotMatch(page.tasks.innerHTML + page.info.innerHTML,/undefined|NaN/);
    n++;
  }
}
fire("tasks","clear","yes"); count(9);
filter("review"); count(2); action("review");
assert.match(page.info.innerHTML,/已复核的示例结果/);
assert.match(page.info.innerHTML,/编写书展开场白/);
action("undo"); assert.match(page.info.innerHTML,/确认本轮/);
action("review"); action("restart");
assert.match(page.info.innerHTML,/第 2 轮/);
assert.doesNotMatch(page.info.innerHTML,/已复核的示例结果|欢迎登上浮岛/);
action("finish"); assert.match(page.info.innerHTML,/确认本轮/);
const shown=page.info.innerHTML;
page.toggle.onclick();
assert.ok(page.advance.disabled);
assert.equal((page.tasks.innerHTML.match(/状态未知/g)||[]).length,9);
assert.doesNotMatch(page.info.innerHTML+page.tasks.innerHTML,/模拟事件|确认本轮|data-action|%|欢迎登上浮岛/);
page.toggle.onclick(); assert.equal(page.info.innerHTML,shown);
page.reset.onclick();
page.advance.onclick(); assert.match(page.notice.textContent,/新增 1 项/);
filter("review"); count(3);
filter("exceptions"); count(2);
action("restart"); assert.match(page.info.innerHTML,/使用修订表/);
ctx.window.innerWidth=360;
pick("F04"); assert.ok(page.detail.scrolled);
action("reply"); assert.match(page.info.innerHTML,/旅行的叶子/);
action("stop"); assert.match(page.info.innerHTML,/已中断/);
page.back.onclick(); assert.ok(page.list.scrolled);
page.reset.onclick(); count(9);
assert.match(page.clock.textContent,/第 0 步/);
console.log(n+" 组筛选、复核、断联、重试、预设输入、导航与重置检查通过。");

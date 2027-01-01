// 浮岛书展是虚构场景。所有事件均由这份固定样本和页面按钮产生。
(function () {
  "use strict";

  const examples = [
    ["折页", "编写书展开场白", "review", 100, "为浮岛书展写一句面向小读者的问候。", "欢迎登上浮岛，打开一本书，让今天的第一阵风替你翻页。"],
    ["墨点", "绘制云朵书签", "running", 78, "设计一组适合夹在绘本里的云朵书签。", "完成三款书签草图，分别使用卷云、积云和雨云轮廓。"],
    ["星尺", "核对展位编号", "failed", 46, "检查示例展位表中是否存在重复编号。", "模拟重试已使用修订表，九个展位的编号均不同。"],
    ["折页", "拟定故事角标题", "input", 35, "从故事角备选主题中选择一个，再生成标题。", "故事角标题为《一片会旅行的叶子》。"],
    ["星尺", "检查手册页码", "running", 54, "逐页检查活动手册的页码顺序。", "十二页样稿的页码连续，封面与封底不参与编号。"],
    ["墨点", "设计集章卡片", "review", 100, "排版三枚纪念印章和一段简短说明。", "卡片预留三枚圆形章位，依次为帆船、树屋、月亮。"],
    ["墨点", "制作灯塔路标", "stopped", 63, "给阅读区和故事角设计方向标。", "灯塔指向阅读区，纸船指向故事角。"],
    ["折页", "整理换书角说明", "running", 27, "把换书流程改写成适合孩子阅读的三步说明。", "选一本旧书，写一句寄语，再带走一个新故事。"],
    ["星尺", "校对邀请卡", "done", 100, "检查邀请卡正反两面的展名。", "两面都使用“浮岛书展”，标点一致。"]
  ];
  const names = Object.freeze({
    running:"进行中", review:"待复核", input:"待输入", failed:"失败",
    stopped:"已中断", done:"已复核", unknown:"状态未知"
  });
  const actions = Object.freeze({
    running:["finish","stop"], review:["review"], input:["reply"],
    failed:["restart"], stopped:["restart"], done:["restart","undo"], unknown:[]
  });
  Object.values(actions).forEach(Object.freeze);

  function create() {
    const tasks = examples.map(([agent,title,status,progress,brief,sample],index) => {
      const start = {running:"正在生成草稿", review:"本轮已完成，等待复核",
        input:"等待选择故事主题", failed:"发现重复展位编号", stopped:"示例任务中断", done:"已确认本轮结果"};
      const events = [{tick:0,round:1,text:"开始第 1 轮"}];
      if (status === "done") events.push({tick:0,round:1,text:"本轮已完成，等待复核"});
      events.push({tick:0,round:1,text:start[status]});
      return {id:"F0"+(index+1), agent, title, brief, sample, status, progress, round:1, events};
    });
    return {online:true, tick:0, tasks};
  }

  // 视图仅提供当下可展示的字段。失去模拟更新时隐藏旧进度、结果和事件。
  function view(state) {
    return state.tasks.map(t => {
      const {id,title,agent,brief,round} = t;
      const status = state.online ? t.status : "unknown";
      return {id,title,agent,brief,round,status,
        progress:state.online ? t.progress : null,
        reviewed:status === "done",
        result:["review","done"].includes(status) ? t.sample : "",
        events:state.online ? t.events.map(e=>({...e})) : []};
    });
  }

  function update(t,action,tick) {
    let {status,progress,round} = t;
    let text;
    if (action === "advance") {
      progress = Math.min(100, progress + 25);
      if (progress === 100) action = "finish";
      else text = "进度更新至 "+progress+"%";
    }
    if (action === "finish") {
      status = "review"; progress = 100; text = "本轮已完成，等待复核";
    } else if (action === "review") {
      status = "done"; text = "已确认本轮结果";
    } else if (action === "undo") {
      status = "review"; text = "已撤销本轮复核";
    } else if (action === "stop") {
      status = "stopped"; text = "本轮已中断";
    } else if (action === "reply") {
      status = "running"; text = "采用示例主题“旅行的叶子”";
    } else if (action === "restart") {
      status = "running"; round++; progress = 0;
      text = "开始第 "+round+" 轮"+(t.status==="failed" ? "，使用修订表" : "");
    }
    const events = [...t.events,{tick,round,text}].slice(-12);
    return {...t,status,progress,round,events};
  }

  function step(state,action,id) {
    if (action === "toggle") return {...state,online:!state.online};
    if (!state.online) return state;
    if (action === "advance") {
      const tick = state.tick + 1;
      const tasks = state.tasks.map(t => t.status==="running" ? update(t,action,tick) : t);
      return {...state,tick,tasks};
    }
    const target = state.tasks.find(t=>t.id===id);
    if (!target || !actions[target.status].includes(action)) return state;
    const tasks = state.tasks.map(t => t===target ? update(t,action,state.tick) : t);
    return {...state,tasks};
  }

  const api = Object.freeze({create,step,view,names,actions});
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.DemoBoard = api;
})();

/**
 * @file 游戏入口：引擎读完静态数据与脚本后执行本文件导出的异步函数
 * （dev-guides/01-basic.md）。
 *
 * 主循环与转场状态机在 system/flow/main-loop.js（issue #20）：标题画面是
 * 初始状态，「新的猎物」经 BEGIN FIRST 转入新游戏初始化；其余页面随贯通验证
 * 后续票接入（issue #15）。
 *
 * 打印层拦截（文本着色 + 方括号悬停）在这里装一次：角色页、据点菜单这些
 * 不经过调教室的页面同样要能悬停，不能等 run_train。注入此时已完成，
 * install() 自己会判 `_s`，装不上就退回原样，不会卡启动。
 */
const run_main_loop = require('#/system/flow/main-loop');
const { install: install_text_style } = require('#/utils/text-style');
// 【明文审核】只在 TEXT_AUDIT=1 启动时生效；未启用时 install() 直接返回，
// 正常游玩零行为变化。见 _dev/text-audit/README.md。
const { install: install_text_audit } = require('#/utils/text-audit');
const { install: install_ui_bridge } = require('#/utils/ui-bridge');
const { sync_window_title } = require('#/page/page-title');

module.exports = async () => {
  sync_window_title();
  install_text_style();
  // 放在 text-style 之后：链条为 业务 → text-audit → text-style → 引擎，
  // 台账记到的是调用点原样的 content（未上色、未插 span），与源码字面量对得上。
  install_text_audit();
  install_ui_bridge();
  await run_main_loop();
};

/**
 * @file 指令执行前事件 EVENTCOM 的处理器（issue #44，#PRI 档真身）。
 * 处理内容只有回合旗标清理与逐行重绘抑制两步：TFLAG 的 [0, 30) 半开
 * 区间（0..29）一并清零；逐行重绘抑制没有对应语义，不镜像
 * （page-shop/page-title 同款先例）。
 */

const era = require('#/era-electron');
const { on, TIER } = require('#/system/event/registry');
const { game } = require('#/facade/game');

on(
  'EVENTCOM',
  async () => {
    // TFLAG:0～30 はコマンドを選択する度に空にする（半开区间 0..29）
    for (let i = 0; i < 30; i += 1) {
      era.set(`tflag:${i}`, 0);
    }
    // TFLAG:100 = 0
    era.set('tflag:100', 0);
    // 单回合消费的高位瞬态旗标：每回合开始前清零，防止跨回合或换人后误触发刻印/漏精/口上
    game.train.对象膣内射精 = 0; // tflag:38
    game.train.屈服刻印结算 = 0; // tflag:200
    game.system.V虫产卵 = 0; // tflag:120
    game.system.A虫产卵 = 0; // tflag:121
    game.system.反抗刻印回避 = 0; // tflag:150
    // 逐行重绘抑制 —— 不镜像（没有对应语义）
  },
  TIER.PRI,
);

module.exports = {};

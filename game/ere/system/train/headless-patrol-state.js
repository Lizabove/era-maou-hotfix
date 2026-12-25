/**
 * @file 暗室托教无头巡航共享瞬态旗标（零依赖叶子模块，避免 train 命令与 mentor-patrol-sim 循环依赖）。
 */

'use strict';

let _headless_allow_virgin_loss = false;

function is_headless_virgin_loss_allowed() {
  return _headless_allow_virgin_loss;
}

function set_headless_virgin_loss_allowed(allowed) {
  _headless_allow_virgin_loss = Boolean(allowed);
}

module.exports = {
  is_headless_virgin_loss_allowed,
  set_headless_virgin_loss_allowed,
};

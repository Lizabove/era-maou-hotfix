'use strict';

// 按能力提升页的显示顺序。15 号仅在设置了对应标签后显示。
const standard = Object.freeze([0, 1, 2, 14, 4, 5, 6, 7, 8, 9, 10, 100, 16, 17]);
const custom = Object.freeze([...standard, 15]);

module.exports = (label) => label ? custom : standard;

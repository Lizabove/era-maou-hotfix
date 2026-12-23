/**
 * @file 魔界银行 + 打工页（G4 的用户层；逻辑在 `system/bank-ptj.js`，
 * 逐条源出处见该文件头）。
 *
 * 入口：主菜单指令面板的 **[113] 魔界银行** 与 **[114] 打工**
 * （`page/page-main-menu.js` 的 panel 段），分发在
 * `page/page-shop.js` 的 `usershop`（112 兼容合页、113 魔界银行、114 打工）。
 */

'use strict';

const era = require('#/era-electron');
const {
  emit_bank_stage_ui,
  emit_generic_subpage_ui,
  emit_ptj_stage_ui,
} = require('#/utils/subpage-ui-payload');
const { get_hero_name_color } = require('#/utils/hero-rarity');
const { log_caught_error } = require('#/utils/safe-catch');
const { chara } = require('#/facade/chara');
const era_flag = require('#/era-utils/era-flag');
const era_exflag = require('#/era-utils/era-exflag');
const { change_screen } = require('#/page/components/screen-change');
const { chara_callname } = require('#/utils/callname-utils');
const {
  roster_numbers,
  sort_by_number,
  number_to_cid_map,
} = require('#/chara/chara-portcflag');
const {
  PTJ_JOBS,
  PTJ_JOB_LIST,
  PTJ_SHIFTS_PER_DAY,
  PTJ_STAMINA_COST,
  PTJ_POLICY_AUTO_DILIGENCE,
  PTJ_POLICY_PROTECT_KEY_ROLES,
  PTJ_POLICY_AUTO_RENEW,
  ptj_automaton_status,
  ptj_auto_import_idle_roster,
  ptj_batch_recall_all,
  ptj_batch_renew_roster,
  ptj_best_job_for_chara,
  ptj_clear_roster,
  ptj_effective_days,
  ptj_effective_job,
  ptj_get_default_days,
  ptj_get_policy,
  ptj_has_policy,
  ptj_job_allowed_for_chara,
  ptj_job_extra_desc,
  ptj_knowledge_discount,
  ptj_roster_get,
  ptj_roster_set_days,
  ptj_roster_set_enabled,
  ptj_roster_set_job,
  ptj_set_default_days,
  ptj_toggle_policy,
  deposit_money,
  interest,
  level_text,
  ptj_aptitude_tag,
  ptj_base_income,
  ptj_expected_income,
  ptj_job_aptitude,
  ptj_job_rate,
  ptj_label,
  ptj_max_diligence,
  ptj_set_slot,
  ptj_shift,
  ptj_mastery,
  ptj_slot_value,
  ptj_specialty_summary,
  ptj_dispatch_state,
  ptj_dispatch_start,
  ptj_dispatch_start_shifts,
  ptj_dispatch_finish,
  withdraw_money,
  available_loan_principal,
  max_loan,
  repay_loan,
  take_loan,
  DEBT_DEADLINE_DAYS,
} = require('#/system/bank-ptj');
const { philosophy_check } = require('#/system/bank-philosophy');

/** 系数文案：1 → `1.0`、1.3 → `1.3`（页面与探针同一个格式） */
const rate_text = (job) => ptj_job_rate(job).toFixed(1);

// —————————————————————— 魔界银行（存款 / 取款 / 借款 / 还款） ——————————————————————

function bank_show_balance() {
  era.drawLine();
  era.print(
    `魔界银行　活期存款：${era_exflag.bank_deposit}点（活期日息 0.4%~0.8%）　所持现金：${era_flag.money}点`,
  );
  if (era_exflag.bank_debt > 0) {
    era.print(
      `　　　　　欠款：${era_exflag.bank_debt}点（逾期未还将按 15/10 征收滞纳金）　还款期限：还剩${era_exflag.bank_deadline}天`,
    );
  }
  era.drawLine();
}

async function bank_amount(mode) {
  await change_screen();
  if (mode === 'deposit') {
    era.print(
      `请输入需要存入的资金数量，返回上层请输入0。(目前的存款为${era_exflag.bank_deposit}，现金为${era_flag.money}，活期日息 0.4%~0.8%)`,
    );
  } else {
    era.print(
      `请输入需要取出的资金数量，返回上层请输入0。(目前的存款为${era_exflag.bank_deposit}，现金为${era_flag.money})`,
    );
  }
  for (;;) {
    const raw = await era.input({ rule: '^[0-9]+$' });
    const amount = Number(raw);
    const res =
      mode === 'deposit'
        ? await deposit_money(amount)
        : withdraw_money(amount);
    if (res.status === 'cancel') {
      return 0;
    }
    if (res.ok) {
      await era.printAndWait(
        mode === 'deposit'
          ? `已存入${res.amount}点资金。（当前存款：${era_exflag.bank_deposit}点，所持现金：${era_flag.money}点）`
          : `已取出${res.amount}点资金。（当前存款：${era_exflag.bank_deposit}点，所持现金：${era_flag.money}点）`,
      );
      return res.amount;
    }
    era.print(
      res.status === 'short'
        ? '您没有足够的资金，请重新输入，返回上层请输入0。'
        : '您的操作有误，请重新输入，返回上层请输入0。',
    );
  }
}

async function bank_loan_amount(mode) {
  await change_screen();
  if (mode === 'loan') {
    era.print(
      `请输入需要借入的资金数量，返回上层请输入0。(目前的欠款为${era_exflag.bank_debt}，当前额度为${max_loan()}点，还可借入${available_loan_principal()}点，利息 15%)`,
    );
  } else {
    if (era_exflag.bank_debt <= 0) {
      await era.printAndWait('您目前没有欠款，无需还款。');
      return 0;
    }
    era.print(
      `请输入需要偿还的资金数量，返回上层请输入0。(目前的欠款为${era_exflag.bank_debt}，所持现金为${era_flag.money}，还款期限还剩${era_exflag.bank_deadline}天)`,
    );
  }
  for (;;) {
    const raw = await era.input({ rule: '^[0-9]+$' });
    const amount = Number(raw);
    const res =
      mode === 'loan' ? await take_loan(amount) : repay_loan(amount);
    if (res.status === 'cancel') {
      return 0;
    }
    if (res.ok) {
      if (mode === 'loan') {
        await era.printAndWait(
          `已借入${res.amount}点资金，本息合计计入欠款${res.debt_added}点。${
            res.first
              ? `请在${DEBT_DEADLINE_DAYS}天内还款，逾期未还将强制征收并收取滞纳金。`
              : ''
          }（当前欠款：${era_exflag.bank_debt}点，所持现金：${era_flag.money}点）`,
        );
      } else if (res.status === 'overpay') {
        await era.printAndWait(
          `已偿还 ${res.paid} G，多余的 ${res.extra} G 已自动转入活期存款，欠款已结清。（当前存款：${era_exflag.bank_deposit} G，持有金币：${era_flag.money} G）`,
        );
      } else {
        await era.printAndWait(
          res.debt > 0
            ? `已偿还 ${res.paid} G。（当前欠款：${res.debt} G，持有金币：${era_flag.money} G）`
            : `已偿还 ${res.paid} G，欠款已结清。（当前欠款：0 G，持有金币：${era_flag.money} G）`,
        );
      }
      return res.amount;
    }
    if (res.status === 'over_limit') {
      era.print(
        `借款额度不足，请重新输入，返回上层请输入0。(当前欠款为${era_exflag.bank_debt}，还可借入${res.remain}点)`,
      );
    } else if (res.status === 'short') {
      era.print('您没有足够的资金，请重新输入，返回上层请输入0。');
    } else {
      era.print('您的操作有误，请重新输入，返回上层请输入0。');
    }
  }
}

function build_bank_stage_payload(lastNotice, interestNotes) {
  const cash = Math.max(0, Math.floor(Number(era_flag.money || 0)));
  const deposit = Math.max(0, Math.floor(Number(era_exflag.bank_deposit || 0)));
  const debt = Math.max(0, Math.floor(Number(era_exflag.bank_debt || 0)));
  const deadline = Number(era_exflag.bank_deadline || DEBT_DEADLINE_DAYS);
  const prestige = Number(era_exflag.prestige || 0);
  const maxLoanVal = max_loan();
  const availLoan = available_loan_principal();
  const dailyInterestMin = Math.floor((deposit * 4) / 1000);
  const dailyInterestMax = Math.floor((deposit * 8) / 1000);

  const pctAmt = (base, pct) => {
    if (base <= 0) return 0;
    return Math.max(1, Math.floor((base * pct) / 100));
  };

  const repayCap = Math.min(cash, debt);
  const quick = {
    dep25: pctAmt(cash, 25),
    dep50: pctAmt(cash, 50),
    dep100: cash,
    wd25: pctAmt(deposit, 25),
    wd50: pctAmt(deposit, 50),
    wd100: deposit,
    loan25: pctAmt(availLoan, 25),
    loan50: pctAmt(availLoan, 50),
    loan100: availLoan,
    repay25: Math.min(cash, pctAmt(debt, 25)),
    repay50: Math.min(cash, pctAmt(debt, 50)),
    repayAll: repayCap,
    canRepayFull: debt > 0 && cash >= debt,
  };

  // Lightweight live PTJ summary for [990] quick-jump badge
  let rosterCount = 0;
  let workingCount = 0;
  let readyCount = 0;
  let totalPending = 0;
  for (const cid of era.getAddedCharacters()) {
    if (cid <= 0) continue;
    const st = ptj_dispatch_state(cid);
    const ros = ptj_roster_get(cid);
    if (ros.enabled) rosterCount += 1;
    if (st.active) {
      workingCount += 1;
      totalPending += st.pending || 0;
    } else if (ptj_automaton_status(cid) === 'ready') {
      readyCount += 1;
    }
  }

  return {
    cash,
    deposit,
    debt,
    deadline,
    deadlineWarning: debt > 0 && deadline > 0 && deadline < 10,
    prestige,
    maxLoan: maxLoanVal,
    availLoan,
    dailyInterestMin,
    dailyInterestMax,
    lastNotice: lastNotice || null,
    interestNotes: Array.isArray(interestNotes) ? interestNotes : [],
    quick,
    ptjSummary: {
      rosterCount,
      workingCount,
      readyCount,
      totalPending,
    },
  };
}

async function bank_page_core() {
  const snap = interest();
  if (era_flag.money < 0) {
    await philosophy_check();
  }
  const interestNotes = [];
  if (snap.gain > 0) {
    interestNotes.push(
      `距离上次来访过去了 ${snap.delta} 天，活期存款结算利息 +${snap.gain} G。`,
    );
  }
  for (const line of snap.lines) {
    interestNotes.push(line);
  }
  let lastNotice =
    interestNotes.length > 0
      ? { tone: 'ok', text: interestNotes.join(' ｜ ') }
      : null;

  for (;;) {
    const stageData = build_bank_stage_payload(lastNotice, interestNotes);
    await change_screen();
    // Classic fallback lines (covered by subpageLineWatermark in modern shell)
    bank_show_balance();
    if (lastNotice && lastNotice.text) {
      era.print(`【提示】${lastNotice.text}`);
    }
    era.printButton('存款（自定义）', 1);
    era.printButton('取款（自定义）', 2);
    era.printButton('借款（自定义）', 3);
    era.printButton('还款（自定义）', 4);
    era.drawLine();
    era.printButton('前往领地打工派遣', 990);
    era.printButton('返回主菜单', 999);

    try {
      emit_bank_stage_ui(stageData);
    } catch (err) {
      log_caught_error('page/page-bank:bank_page:ui', err);
    }

    // BankStage 现代壳层会直接回传 101..404 快捷存取借还编号，不限于经典回退 printButton 白名单
    const result = Number(await era.input({ useRule: false }));
    if (result === 0 || result === 9 || result === 999) {
      return 'exit';
    }
    if (result === 990) {
      return 'switch_ptj';
    }

    // Quick deposit tiers: 101(25%) / 102(50%) / 103(100%)
    if (result === 101 || result === 102 || result === 103) {
      const amt =
        result === 101
          ? stageData.quick.dep25
          : result === 102
            ? stageData.quick.dep50
            : stageData.quick.dep100;
      if (amt <= 0) {
        lastNotice = { tone: 'warn', text: '当前没有可存入的所持现金。' };
      } else {
        const res = await deposit_money(amt);
        lastNotice = res.ok
          ? {
              tone: 'ok',
              text: `已存入 ${res.amount} G（活期存款：${era_exflag.bank_deposit} G，现金：${era_flag.money} G）。`,
            }
          : { tone: 'warn', text: '所持现金不足，无法存入。' };
      }
      continue;
    }
    // Quick withdraw tiers: 201(25%) / 202(50%) / 203(100%)
    if (result === 201 || result === 202 || result === 203) {
      const amt =
        result === 201
          ? stageData.quick.wd25
          : result === 202
            ? stageData.quick.wd50
            : stageData.quick.wd100;
      if (amt <= 0) {
        lastNotice = { tone: 'warn', text: '当前活期存款为 0，无可取出资金。' };
      } else {
        const res = withdraw_money(amt);
        lastNotice = res.ok
          ? {
              tone: 'ok',
              text: `已取出 ${res.amount} G（活期存款：${era_exflag.bank_deposit} G，现金：${era_flag.money} G）。`,
            }
          : { tone: 'warn', text: '活期存款不足，无法取出。' };
      }
      continue;
    }
    // Quick loan tiers: 301(25%) / 302(50%) / 303(100%)
    if (result === 301 || result === 302 || result === 303) {
      const amt =
        result === 301
          ? stageData.quick.loan25
          : result === 302
            ? stageData.quick.loan50
            : stageData.quick.loan100;
      if (amt <= 0) {
        lastNotice = { tone: 'warn', text: '当前已无可用借款额度（可提升魔王威望扩容）。' };
      } else {
        const res = await take_loan(amt);
        lastNotice = res.ok
          ? {
              tone: 'ok',
              text: `已借入 ${res.amount} G（本息计入欠款 +${res.debt_added} G，当前欠款：${era_exflag.bank_debt} G，现金：${era_flag.money} G）。`,
            }
          : { tone: 'warn', text: '借款额度不足，未能完成借款。' };
      }
      continue;
    }
    // Quick repay tiers: 401(25%) / 402(50%) / 403(全额/尽力偿还)
    if (result === 401 || result === 402 || result === 403) {
      if (era_exflag.bank_debt <= 0) {
        lastNotice = { tone: 'info', text: '当前没有欠款，无需还款。' };
        continue;
      }
      const amt =
        result === 401
          ? stageData.quick.repay25
          : result === 402
            ? stageData.quick.repay50
            : stageData.quick.repayAll;
      if (amt <= 0) {
        lastNotice = { tone: 'warn', text: '所持现金为 0，请先取款或打工筹款后再还款。' };
      } else {
        const res = repay_loan(amt);
        if (res.ok) {
          lastNotice =
            res.debt <= 0
              ? {
                  tone: 'ok',
                  text: `已偿还 ${res.paid} G，欠款已全部结清！（当前现金：${era_flag.money} G）`,
                }
              : {
                  tone: 'ok',
                  text: `已偿还 ${res.paid} G（剩余欠款：${res.debt} G，当前现金：${era_flag.money} G）。`,
                };
        } else {
          lastNotice = { tone: 'warn', text: '所持现金不足，未能完成还款。' };
        }
      }
      continue;
    }

    // Custom amount inputs (classic + modern button 1/104, 2/204, 3/304, 4/404)
    if (result === 1 || result === 104) {
      const done = await bank_amount('deposit');
      if (done > 0) {
        lastNotice = {
          tone: 'ok',
          text: `已存入 ${done} G（活期存款：${era_exflag.bank_deposit} G，现金：${era_flag.money} G）。`,
        };
      }
    } else if (result === 2 || result === 204) {
      const done = await bank_amount('withdraw');
      if (done > 0) {
        lastNotice = {
          tone: 'ok',
          text: `已取出 ${done} G（活期存款：${era_exflag.bank_deposit} G，现金：${era_flag.money} G）。`,
        };
      }
    } else if (result === 3 || result === 304) {
      const done = await bank_loan_amount('loan');
      if (done > 0) {
        lastNotice = {
          tone: 'ok',
          text: `已借入 ${done} G（当前欠款：${era_exflag.bank_debt} G，现金：${era_flag.money} G）。`,
        };
      }
    } else if (result === 4 || result === 404) {
      const done = await bank_loan_amount('repay');
      if (done > 0) {
        lastNotice = {
          tone: 'ok',
          text: `已偿还 ${done} G（当前欠款：${era_exflag.bank_debt} G，现金：${era_flag.money} G）。`,
        };
      }
    }
  }
}

async function bank_page() {
  return run_bank_ptj_switch('bank', 0);
}

// —————————————————————— 打工 ——————————————————————

/**
 * 职种页：设积极性（0-5，受顺从门槛制约）+ 做一班 / 外派驻勤。
 *
 * @param {number} cid 角色号
 * @param {number} job 职种槽号（400-409）
 * @returns {Promise<number>} 恒 0（[0] 返回）
 */
async function ptj_job_page(cid, job) {
  for (;;) {
    const level = ptj_slot_value(cid, job);
    const max_lv = ptj_max_diligence(cid);
    const stamina = chara(cid).dungeon.体力;
    const max_stamina = era.get(`maxbase:${cid}:0`) || 0;
    const base = ptj_base_income(cid);
    const rate = rate_text(job);
    const apt = ptj_job_aptitude(cid, job);
    const apt_tag = ptj_aptitude_tag(cid, job);
    await change_screen();
    era.drawLine();
    era.print(
      `${chara_callname(cid)}　职种：${PTJ_JOBS[job]}（工种 ×${rate} | 个人适正：【${apt_tag}】）`,
    );
    era.print(
      `等级：${chara(cid).chara.等级}　体力：${stamina}/${max_stamina}　一个时段=${PTJ_STAMINA_COST}体力`,
    );
    era.print(
      `积极性：${level_text(level)}（当前顺从可设上限：${level_text(max_lv)}）`,
    );
    const mastery = ptj_mastery(cid, job);
    era.print(
      `熟练度：${mastery}/100（工资 ×${(1 + (mastery / 100) * 0.5).toFixed(2)}）`,
    );
    era.print(
      level > 0
        ? `预计收入：${ptj_expected_income(cid, job, level)} G（基数 ${base} × 积极性 ${level} × 工种 ${rate} × 适正 ${apt.toFixed(1)}）`
        : '预计收入：—（积极性为 0，领不到工）',
    );
    const dispatch = ptj_dispatch_state(cid);
    if (dispatch.active) {
      era.drawLine();
      const left_desc =
        dispatch.shifts_left <= 1
          ? '剩 1 班（本半日结束回城）'
          : `剩 ${dispatch.days_left} 天（${dispatch.shifts_left} 班）`;
      era.print(`打工中：${PTJ_JOBS[dispatch.job] ?? ''}　${left_desc}`);
      era.print(`待入账：${dispatch.pending}点（已做 ${dispatch.done} 班）`);
    }
    era.drawLine();
    era.printButton('清空（无）', 1);
    era.printButton('普通', 2);
    era.printButton('2级', 3);
    era.printButton(max_lv >= 3 ? '3级' : '3级（需顺从Lv2）', 4);
    era.printButton(max_lv >= 4 ? '4级' : '4级（需顺从Lv3且反抗<3）', 5);
    era.printButton(max_lv >= 5 ? '5级' : '5级（需顺从Lv5或陷落）', 6);
    era.drawLine();
    if (!dispatch.active) {
      era.printButton(
        '派 1 班（半日 / 进入打工中，下个半日回城入账并恢复待机）',
        7,
      );
    }
    if (dispatch.active) {
      era.printButton('召回（就地结算）', 11);
    } else {
      era.printButton('派遣 1 天（2 班）', 8);
      era.printButton('派遣 3 天（6 班）', 9);
      era.printButton('派遣 7 天（14 班）', 10);
    }
    era.drawLine();
    era.printButton('返回', 0);
    const result = await era.input();
    if (result === 0) {
      if (era_flag.target > 0 && ptj_dispatch_state(era_flag.target).active) {
        era_flag.target = -1;
      }
      return 0;
    }
    if (result >= 1 && result <= 6) {
      const desired = result - 1;
      if (desired > max_lv) {
        const req_desc =
          desired === 3
            ? '【顺从 Lv2】（且反抗刻印未满 3 级）'
            : desired === 4
              ? '【顺从 Lv3】（且反抗刻印未满 3 级）'
              : '【顺从 Lv5】或已取得【爱慕】【淫乱】【魔之刻印】';
        await era.printAndWait(
          `${chara_callname(cid)}目前还不肯配合这么高强度的差事（最高只能强押到「${level_text(max_lv)}」；解锁「${level_text(desired)}」需达到${req_desc}）。`,
        );
        continue;
      }
      const set = ptj_set_slot(cid, job, desired);
      await era.printAndWait(
        `${PTJ_JOBS[job]}积极性设为「${level_text(set)}」了。`,
      );
      continue;
    }
    if (result === 8 || result === 9 || result === 10) {
      const days = result === 8 ? 1 : result === 9 ? 3 : 7;
      const started = ptj_dispatch_start(cid, job, days);
      if (!started.ok) {
        const why =
          started.reason === 'no_diligence'
            ? `她还没有「${PTJ_JOBS[job]}」的积极性，先设一个等级吧。`
            : started.reason === 'no_stamina'
              ? '她的体力连一班都撑不完，先让她歇歇。'
              : started.reason === 'already'
                ? '她已经在打工了。'
                : started.reason === 'living_doll'
                  ? '她已被改造为四肢截除的人彘玩偶，只能留在寝宫床榻上侍寝，无法外出打工。'
                  : started.reason === 'busy'
                    ? '她现在的状态（侵攻/拘束/育儿等）没法派出去。'
                    : '派遣天数不对。';
        await era.printAndWait(why);
        continue;
      }
      await require('#/system/quest-bus').quest_report('ptj');
      await era.printAndWait(
        `${chara_callname(cid)}去「${PTJ_JOBS[job]}」做 ${days} 天（${started.shifts} 班），到期回来。`,
      );
      continue;
    }
    if (result === 7) {
      const started = ptj_dispatch_start_shifts(cid, job, 1);
      if (!started.ok) {
        const why =
          started.reason === 'no_diligence'
            ? `她还没有「${PTJ_JOBS[job]}」的积极性，先设一个等级吧。`
            : started.reason === 'no_stamina'
              ? '她的体力不足以撑完一班，先让她歇歇。'
              : started.reason === 'already'
                ? '她已经在打工了。'
                : started.reason === 'living_doll'
                  ? '她已被改造为四肢截除的人彘玩偶，只能留在寝宫床榻上侍寝，无法外出打工。'
                  : started.reason === 'busy'
                    ? '她现在的状态（侵攻/拘束/育儿等）没法派出去。'
                    : '无法派遣。';
        await era.printAndWait(why);
        continue;
      }
      await require('#/system/quest-bus').quest_report('ptj');
      await era.printAndWait(
        `${chara_callname(cid)}已外派去「${PTJ_JOBS[job]}」做 1 班（半日），当前进入【打工中】，下个半日回城入账并恢复待机。`,
      );
      continue;
    }
    if (result === 11) {
      const done = await ptj_dispatch_finish(cid, 'recall');
      await era.printAndWait(
        `${chara_callname(cid)}结束了「${PTJ_JOBS[done.job] ?? ''}」的派遣，` +
          `做满 ${done.done} 班，带回 ${done.income}点。`,
      );
      continue;
    }
  }
}

/**
 * 判断角色是否可进入打工介绍所名册（在城待命或已外派打工中；排除魔王、侵攻/拘束/育儿占用、闭关特训与人彘）。
 * @param {number} id
 * @returns {boolean}
 */
function is_ptj_candidate(id) {
  if (id <= 0) return false;
  if (ptj_dispatch_state(id).active) return true;
  if ((era.get(`cflag:${id}:1`) || 0) !== 0) return false;
  if ((era.get(`cflag:${id}:9392`) || 0) > 0) return false;
  if ((era.get(`cflag:${id}:9343`) || 0) === 1) return false;
  return true;
}

/**
 * 独立选择打工对象（与「调教对象 era_flag.target」完全解耦，选人时绝不篡改当前调教对象或助手）。
 *
 * @returns {Promise<number>} 选中的角色 cid；取消返回 0
 */
async function select_ptj_worker() {
  const PAGE_SIZE = 20;
  let page = 0;
  for (;;) {
    const numbers = roster_numbers();
    const candidates = sort_by_number(
      era.getAddedCharacters().filter(is_ptj_candidate),
      numbers,
    );
    const by_num = number_to_cid_map(candidates, numbers);
    if (candidates.length === 0) {
      await era.printAndWait('当前没有可派遣或正在打工的角色。');
      return 0;
    }
    const max_page = Math.max(0, Math.ceil(candidates.length / PAGE_SIZE) - 1);
    if (page > max_page) page = max_page;
    const slice = candidates.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    await change_screen();
    era.drawLine();
    era.print(
      '打工介绍所 —— 请选择要安排当值或外派驻勤的待机角色（遵循一人一岗原则，专长适正最高 ×2.0）：',
    );
    era.drawLine();
    for (const id of slice) {
      const stamina = chara(id).dungeon.体力;
      const max_stamina = era.get(`maxbase:${id}:0`) || 0;
      const st = ptj_dispatch_state(id);
      const max_lv = ptj_max_diligence(id);
      const spec = ptj_specialty_summary(id);
      const role_tag =
        id === era_flag.target
          ? '[当前调教对象]'
          : id === era_flag.assi
            ? '[当前助手]'
            : '';
      const status_tag = st.active
        ? `【派遣中：${PTJ_JOBS[st.job] ?? ''}|剩 ${st.days_left}天/${st.shifts_left}班|待入账 ${st.pending}点】`
        : stamina < PTJ_STAMINA_COST
          ? `【在城/体力不足|上限：${level_text(max_lv)}｜${spec}】`
          : `【在城待命|上限：${level_text(max_lv)}｜${spec}】`;
      const num = numbers.get(id) ?? id;
      era.printButton(
        `${chara_callname(id)}　Lv.${chara(id).chara.等级}　体力(${stamina}/${max_stamina})　${status_tag}${role_tag}`,
        num,
      );
    }
    era.drawLine();
    era.printButton(
      '一键续派全员（将所有在城待命角色按已设工种或最高适正工种批量外派 3 天 / 6 班）',
      888,
    );
    if (max_page > 0) {
      if (page > 0) {
        era.printButton('上一页', 1001);
      }
      if (page < max_page) {
        era.printButton('下一页', 1009);
      }
    }
    era.printButton('返回', 0);

    const sel = await era.input();
    if (sel === 0) {
      return 0;
    }
    if (sel === 888) {
      let dispatched_cnt = 0;
      const dispatched_names = [];
      for (const id of candidates) {
        if (ptj_dispatch_state(id).active) continue;
        if (chara(id).dungeon.体力 < PTJ_STAMINA_COST) continue;
        const max_lv = ptj_max_diligence(id);
        let chosen_job = 0;
        let best_score = -1;
        for (const job of PTJ_JOB_LIST) {
          if ((era.get(`talent:${id}:376`) || 0) !== 0 && [402, 403, 405, 406, 408].includes(job)) {
            continue;
          }
          const cur_val = ptj_slot_value(id, job);
          if (cur_val > 0) {
            chosen_job = job;
            break;
          }
          const score = ptj_expected_income(id, job, max_lv);
          if (score > best_score) {
            best_score = score;
            chosen_job = job;
          }
        }
        if (chosen_job >= 400) {
          if (ptj_slot_value(id, chosen_job) < max_lv) {
            ptj_set_slot(id, chosen_job, max_lv);
          }
          const res = ptj_dispatch_start(id, chosen_job, 3);
          if (res.ok) {
            dispatched_cnt += 1;
            dispatched_names.push(`${chara_callname(id)}[${PTJ_JOBS[chosen_job]}]`);
          }
        }
      }
      await era.printAndWait(
        dispatched_cnt > 0
          ? `★ 已一键批量续派 ${dispatched_cnt} 名待命人员外派驻勤 3 天（6 班）：${dispatched_names.slice(0, 8).join('、')}${dispatched_names.length > 8 ? ' 等' : ''}！`
          : '当前没有可批量外派的在城待命角色（均已在派遣中或体力不足 500）。',
      );
      continue;
    }
    if (sel === 1001 && page > 0) {
      page -= 1;
      continue;
    }
    if (sel === 1009 && page < max_page) {
      page += 1;
      continue;
    }
    const picked_cid = by_num.get(sel);
    if (picked_cid !== undefined && candidates.includes(picked_cid)) {
      return picked_cid;
    }
  }
}

function build_ptj_stage_payload(selectedCid, lastNotice) {
  const numbers = roster_numbers();
  const candidates = sort_by_number(
    era.getAddedCharacters().filter(is_ptj_candidate),
    numbers,
  );
  const defaultDays = ptj_get_default_days();
  const policy = ptj_get_policy();
  const autoDiligence = (policy & PTJ_POLICY_AUTO_DILIGENCE) !== 0;
  const protectKeyRoles = (policy & PTJ_POLICY_PROTECT_KEY_ROLES) !== 0;
  const autoRenew = (policy & PTJ_POLICY_AUTO_RENEW) !== 0;
  const todayKey = (era_flag.day_count || 0) + 1;
  const intelDroppedToday = (era.get('cflag:0:9429') || 0) === todayKey;

  let bestResearchMastery = 0;
  for (const cid of era.getAddedCharacters()) {
    const m = ptj_mastery(cid, 409);
    if (m > bestResearchMastery) bestResearchMastery = m;
  }
  const researchDiscount = ptj_knowledge_discount();
  const researchDiscountPct = Math.round((1 - researchDiscount) * 100);

  let rosterCount = 0;
  let workingCount = 0;
  let readyCount = 0;
  let recoveringCount = 0;
  let protectedCount = 0;
  let totalPending = 0;
  let readyCycleIncome = 0;

  const workers = candidates.map((cid) => {
    const stamina = chara(cid).dungeon.体力 || 0;
    const maxStamina = Math.max(1, era.get(`maxbase:${cid}:0`) || stamina || 1);
    const lv = chara(cid).chara.等级 || 1;
    const maxLv = ptj_max_diligence(cid);
    const dispatch = ptj_dispatch_state(cid);
    const roster = ptj_roster_get(cid);
    const status = ptj_automaton_status(cid);
    const bestJob = ptj_best_job_for_chara(cid);
    const effectiveJob = ptj_effective_job(cid);
    const effectiveDays = ptj_effective_days(cid);
    const curDiligence = effectiveJob >= 400 ? ptj_slot_value(cid, effectiveJob) : 0;
    const projectedLv =
      autoDiligence ? maxLv : Math.max(1, Math.min(maxLv, curDiligence || 1));
    const expectedShift =
      effectiveJob >= 400 ? ptj_expected_income(cid, effectiveJob, projectedLv) : 0;
    const expectedCycle = expectedShift * effectiveDays * PTJ_SHIFTS_PER_DAY;
    const shiftDoneThisHalfday = false;

    if (roster.enabled) rosterCount += 1;
    if (dispatch.active) {
      workingCount += 1;
      totalPending += dispatch.pending || 0;
    } else if (status === 'ready') {
      readyCount += 1;
      readyCycleIncome += expectedCycle;
    } else if (status === 'recovering') {
      recoveringCount += 1;
    } else if (status === 'protected') {
      protectedCount += 1;
    }

    const jobs = PTJ_JOB_LIST.map((job, idx) => {
      const allowed = ptj_job_allowed_for_chara(cid, job);
      const apt = ptj_job_aptitude(cid, job);
      const mastery = ptj_mastery(cid, job);
      const diligence = ptj_slot_value(cid, job);
      const previewLv =
        autoDiligence ? maxLv : Math.max(1, Math.min(maxLv, diligence || maxLv));
      return {
        job,
        idx,
        accSelect: 20000 + cid * 10 + idx,
        name: PTJ_JOBS[job],
        rate: ptj_job_rate(job),
        apt,
        aptTag: ptj_aptitude_tag(cid, job),
        mastery,
        diligence,
        allowed,
        extraDesc: ptj_job_extra_desc(job),
        expectedShift: allowed ? ptj_expected_income(cid, job, previewLv) : 0,
        isSelected: roster.job === job,
        isEffective: effectiveJob === job,
        isWorking: dispatch.active && dispatch.job === job,
      };
    });

    const roleTag =
      cid === era_flag.target
        ? '调教对象'
        : cid === era_flag.assi
          ? '当前助手'
          : '';

    return {
      cid,
      name: chara_callname(cid),
      nameColor: get_hero_name_color(cid) || '',
      lv,
      baseIncome: ptj_base_income(cid),
      stamina,
      maxStamina,
      staminaPct: Math.min(100, Math.round((stamina * 100) / maxStamina)),
      staminaMinPct: Math.min(100, Math.round((PTJ_STAMINA_COST * 100) / maxStamina)),
      canWorkStamina: stamina >= PTJ_STAMINA_COST,
      maxDiligence: maxLv,
      roleTag,
      specialtySummary: ptj_specialty_summary(cid),
      rosterEnabled: roster.enabled,
      rosterJob: roster.job,
      rosterDays: roster.days,
      bestJob,
      bestJobName: PTJ_JOBS[bestJob] || '',
      effectiveJob,
      effectiveJobName: PTJ_JOBS[effectiveJob] || '无',
      effectiveApt: effectiveJob >= 400 ? ptj_job_aptitude(cid, effectiveJob) : 1.0,
      effectiveAptTag:
        effectiveJob >= 400 ? ptj_aptitude_tag(cid, effectiveJob) : '○普通×1.0',
      effectiveMastery: effectiveJob >= 400 ? ptj_mastery(cid, effectiveJob) : 0,
      effectiveDiligence: curDiligence,
      effectiveDays,
      expectedShift,
      expectedCycle,
      status,
      dispatchActive: dispatch.active,
      dispatchJob: dispatch.job,
      dispatchJobName: PTJ_JOBS[dispatch.job] || '',
      dispatchDaysLeft: dispatch.days_left,
      dispatchShiftsLeft: dispatch.shifts_left,
      dispatchPending: dispatch.pending,
      dispatchDone: dispatch.done,
      shiftDoneThisHalfday,
      accToggleRoster: 10000 + cid,
      accResetJob: 29000 + cid,
      accRecall: 30000 + cid,
      accDispatch: 40000 + cid,
      accShift: 50000 + cid,
      accDiligenceBase: 60000 + cid * 10,
      accDaysBase: 70000 + cid * 10,
      jobs,
    };
  });

  let resolvedSelected = selectedCid;
  if (!workers.some((w) => w.cid === resolvedSelected)) {
    resolvedSelected = workers.length > 0 ? workers[0].cid : 0;
  }

  return {
    selectedCid: resolvedSelected,
    lastNotice: lastNotice || null,
    defaultDays,
    staminaCost: PTJ_STAMINA_COST,
    policy: {
      autoDiligence,
      protectKeyRoles,
      autoRenew,
    },
    kpi: {
      totalCandidates: workers.length,
      rosterCount,
      workingCount,
      readyCount,
      recoveringCount,
      protectedCount,
      totalPending,
      readyCycleIncome,
      bestResearchMastery,
      researchDiscountPct,
      intelDroppedToday,
    },
    workers,
  };
}

function format_renew_notice(summary) {
  if (summary.roster_total === 0) {
    return {
      tone: 'warn',
      text: '打工花名册目前为空：请先勾选要打工的角色，或点击【导入空闲人员】一键建册。',
    };
  }
  const parts = [];
  if (summary.dispatched > 0) {
    const preview = summary.names.slice(0, 6).join('、');
    const tail = summary.names.length > 6 ? ` 等 ${summary.dispatched} 人` : '';
    parts.push(`已续派 ${summary.dispatched} 人（${preview}${tail}）`);
  } else {
    parts.push('本次无可新派出的在编人员');
  }
  if (summary.already_working > 0) parts.push(`已在岗 ${summary.already_working} 人`);
  if (summary.recovering > 0) parts.push(`休整跳过 ${summary.recovering} 人`);
  if (summary.protected_skipped > 0) {
    parts.push(`调教/助手保护跳过 ${summary.protected_skipped} 人`);
  }
  if (summary.busy_skipped > 0) parts.push(`城务占用跳过 ${summary.busy_skipped} 人`);
  return {
    tone: summary.dispatched > 0 ? 'ok' : 'info',
    text: parts.join(' ｜ '),
  };
}

async function ptj_page_core(initial_cid = 0) {
  let selected_cid = initial_cid > 0 ? initial_cid : 0;
  let last_notice = null;

  for (;;) {
    const stageData = build_ptj_stage_payload(selected_cid, last_notice);
    selected_cid = stageData.selectedCid;

    await change_screen();
    // Classic mode fallback lines (covered by subpageLineWatermark in modern shell)
    era.drawLine();
    era.print(
      `领地打工派遣（花名册 ${stageData.kpi.rosterCount} 人 / 在岗 ${stageData.kpi.workingCount} / 待续派 ${stageData.kpi.readyCount} / 默认 ${stageData.defaultDays} 天）`,
    );
    if (last_notice && last_notice.text) {
      era.print(`【提示】${last_notice.text}`);
    }
    era.drawLine();
    era.printButton(
      `一键续派全员（可派 ${stageData.kpi.readyCount} 人）`,
      888,
    );
    era.printButton('导入在城空闲人员入花名册', 890);
    era.printButton('全部召回并结算', 889);
    era.printButton('清空花名册', 891);
    era.drawLine();
    for (const w of stageData.workers.slice(0, 20)) {
      const flagMark = w.rosterEnabled ? '[在编]' : '[未编]';
      const stLabel = w.dispatchActive
        ? `派遣中:${w.dispatchJobName} 剩${w.dispatchDaysLeft}天 待入账${w.dispatchPending}G`
        : `${w.effectiveJobName}(${w.effectiveAptTag}) 体力${w.stamina}/${w.maxStamina}`;
      era.printButton(`${flagMark} ${w.name} Lv.${w.lv} ${stLabel}`, w.cid);
    }
    era.drawLine();
    era.printButton('前往魔界银行', 990);
    era.printButton('返回据点', 999);

    try {
      emit_ptj_stage_ui(stageData);
    } catch (err) {
      log_caught_error('page/page-bank:ptj_page:ui', err);
    }

    // PtjStage 现代壳层会直接回传 9001..79999 的精细调度编号，不限于经典回退 printButton 白名单
    const acc = Number(await era.input({ useRule: false }));
    if (acc === 0 || acc === 999) {
      return 'exit';
    }
    if (acc === 990) {
      return 'switch_bank';
    }

    // 1. Batch & global commands
    if (acc === 888) {
      const summary = await ptj_batch_renew_roster();
      last_notice = format_renew_notice(summary);
      continue;
    }
    if (acc === 889) {
      const rec = await ptj_batch_recall_all();
      last_notice =
        rec.count > 0
          ? {
              tone: 'ok',
              text: `已召回 ${rec.count} 名外派人员，合计入账 ${rec.total_income} G。`,
            }
          : { tone: 'info', text: '当前没有正在外派打工的角色。' };
      continue;
    }
    if (acc === 890) {
      const imp = ptj_auto_import_idle_roster();
      last_notice =
        imp.added > 0
          ? {
              tone: 'ok',
              text: `已将 ${imp.added} 名在城空闲人员编入打工花名册，并按王牌适正配好默认工种。`,
            }
          : { tone: 'info', text: '没有可新增编入的在城空闲人员。' };
      continue;
    }
    if (acc === 891) {
      const clr = ptj_clear_roster();
      last_notice =
        clr.cleared > 0
          ? {
              tone: 'info',
              text: `已清空 ${clr.cleared} 人的花名册勾选（各角色曾设工种已保留）。`,
            }
          : { tone: 'info', text: '打工花名册本来就是空的。' };
      continue;
    }
    if (acc === 9001 || acc === 9003 || acc === 9007) {
      const days = acc - 9000;
      ptj_set_default_days(days);
      last_notice = {
        tone: 'info',
        text: `全局默认派遣周期已切换为 ${days} 天（${days * PTJ_SHIFTS_PER_DAY} 班）。`,
      };
      continue;
    }
    if (acc === 9010) {
      const next = ptj_toggle_policy(PTJ_POLICY_AUTO_DILIGENCE);
      const on = (next & PTJ_POLICY_AUTO_DILIGENCE) !== 0;
      last_notice = {
        tone: 'info',
        text: `续派时自动拉满积极性：已${on ? '开启' : '关闭'}。`,
      };
      continue;
    }
    if (acc === 9011) {
      const next = ptj_toggle_policy(PTJ_POLICY_PROTECT_KEY_ROLES);
      const on = (next & PTJ_POLICY_PROTECT_KEY_ROLES) !== 0;
      last_notice = {
        tone: 'info',
        text: `保护当前调教对象与助手：已${on ? '开启' : '关闭'}。`,
      };
      continue;
    }
    if (acc === 9012) {
      const next = ptj_toggle_policy(PTJ_POLICY_AUTO_RENEW);
      const on = (next & PTJ_POLICY_AUTO_RENEW) !== 0;
      last_notice = {
        tone: 'info',
        text: `到期无缝自动续派（全托管）：已${on ? '开启' : '关闭'}。`,
      };
      continue;
    }

    // 2. Per-character toggle roster: 10000 + cid
    if (acc > 10000 && acc < 20000) {
      const cid = acc - 10000;
      if (is_ptj_candidate(cid)) {
        selected_cid = cid;
        const cur = ptj_roster_get(cid);
        const nextEn = !cur.enabled;
        ptj_roster_set_enabled(cid, nextEn);
        if (nextEn && cur.job === 0) {
          const best = ptj_best_job_for_chara(cid);
          if (best >= 400) ptj_roster_set_job(cid, best);
        }
        const effJob = ptj_effective_job(cid);
        last_notice = {
          tone: 'info',
          text: nextEn
            ? `已将 ${chara_callname(cid)} 编入打工花名册（工种：${PTJ_JOBS[effJob] || '自动最优'}）。`
            : `已将 ${chara_callname(cid)} 移出打工花名册。`,
        };
      }
      continue;
    }

    // 3. Per-character reset job to auto-best: 29000 + cid
    if (acc > 29000 && acc < 30000) {
      const cid = acc - 29000;
      if (is_ptj_candidate(cid)) {
        selected_cid = cid;
        ptj_roster_set_job(cid, 0);
        const effJob = ptj_effective_job(cid);
        last_notice = {
          tone: 'info',
          text: `${chara_callname(cid)} 指定工种已切回「自动最优」（当前：${PTJ_JOBS[effJob] || '无'}）。`,
        };
      }
      continue;
    }

    // 4. Per-character set job: 20000 + cid * 10 + jobIdx (0..9)
    if (acc >= 20010 && acc < 29000) {
      const offset = acc - 20000;
      const cid = Math.floor(offset / 10);
      const jobIdx = offset % 10;
      const job = 400 + jobIdx;
      if (is_ptj_candidate(cid) && PTJ_JOBS[job]) {
        selected_cid = cid;
        if (!ptj_job_allowed_for_chara(cid, job)) {
          last_notice = {
            tone: 'warn',
            text: `${chara_callname(cid)} 当前身体状态无法承担「${PTJ_JOBS[job]}」。`,
          };
        } else {
          ptj_roster_set_job(cid, job);
          const maxLv = ptj_max_diligence(cid);
          if (ptj_has_policy(PTJ_POLICY_AUTO_DILIGENCE) && ptj_slot_value(cid, job) < maxLv) {
            ptj_set_slot(cid, job, maxLv);
          }
          last_notice = {
            tone: 'ok',
            text: `已将 ${chara_callname(cid)} 的指定工种设为「${PTJ_JOBS[job]}」（${ptj_aptitude_tag(cid, job)}）。`,
          };
        }
      }
      continue;
    }

    // 5. Per-character recall: 30000 + cid
    if (acc > 30000 && acc < 40000) {
      const cid = acc - 30000;
      if (cid > 0 && ptj_dispatch_state(cid).active) {
        selected_cid = cid;
        const done = await ptj_dispatch_finish(cid, 'recall');
        last_notice = {
          tone: 'ok',
          text: `${chara_callname(cid)} 已召回并结算「${PTJ_JOBS[done.job] || ''}」（做满 ${done.done} 班，入账 ${done.income} G）。`,
        };
      }
      continue;
    }

    // 6. Per-character dispatch now: 40000 + cid
    if (acc > 40000 && acc < 50000) {
      const cid = acc - 40000;
      if (is_ptj_candidate(cid)) {
        selected_cid = cid;
        const job = ptj_effective_job(cid);
        const days = ptj_effective_days(cid);
        const maxLv = ptj_max_diligence(cid);
        const curLv = ptj_slot_value(cid, job);
        if (ptj_has_policy(PTJ_POLICY_AUTO_DILIGENCE) && curLv < maxLv) {
          ptj_set_slot(cid, job, maxLv);
        } else if (curLv <= 0) {
          ptj_set_slot(cid, job, Math.min(maxLv, 1));
        }
        const started = ptj_dispatch_start(cid, job, days);
        if (started.ok) {
          await require('#/system/quest-bus').quest_report('ptj');
          last_notice = {
            tone: 'ok',
            text: `已派遣 ${chara_callname(cid)} 前往「${PTJ_JOBS[job]}」${days} 天（${started.shifts} 班）。`,
          };
        } else {
          const reasonMap = {
            no_stamina: '体力不足 500，需先休整。',
            already: '已在派遣中。',
            living_doll: '当前身体状态无法外出打工。',
            busy: '当前被其他城务占用，无法派遣。',
            no_diligence: '请先设定积极性等级。',
          };
          last_notice = {
            tone: 'warn',
            text: `${chara_callname(cid)} 派遣失败：${reasonMap[started.reason] || '无法派遣。'}`,
          };
        }
      }
      continue;
    }

    // 7. Per-character 1-shift (half-day) dispatch: 50000 + cid
    if (acc > 50000 && acc < 60000) {
      const cid = acc - 50000;
      if (is_ptj_candidate(cid)) {
        selected_cid = cid;
        if (ptj_dispatch_state(cid).active) {
          last_notice = { tone: 'warn', text: `${chara_callname(cid)} 正在打工中，无法重复派班。` };
        } else {
          const job = ptj_effective_job(cid);
          const maxLv = ptj_max_diligence(cid);
          const curLv = ptj_slot_value(cid, job);
          if (ptj_has_policy(PTJ_POLICY_AUTO_DILIGENCE) && curLv < maxLv) {
            ptj_set_slot(cid, job, maxLv);
          } else if (curLv <= 0) {
            ptj_set_slot(cid, job, Math.min(maxLv, 1));
          }
          const started = ptj_dispatch_start_shifts(cid, job, 1);
          if (started.ok) {
            await require('#/system/quest-bus').quest_report('ptj');
            last_notice = {
              tone: 'ok',
              text: `已派 ${chara_callname(cid)} 前往「${PTJ_JOBS[job]}」做 1 班（半日），当前进入【打工中】，下个半日回城入账并恢复待机。`,
            };
          } else {
            const reasonMap = {
              no_stamina: '体力不足 500，需先休整。',
              already: '已在打工中。',
              living_doll: '当前身体状态无法外出打工。',
              busy: '当前被其他城务占用，无法派遣。',
              no_diligence: '请先设定积极性等级。',
            };
            last_notice = {
              tone: 'warn',
              text: `${chara_callname(cid)} 派班失败：${reasonMap[started.reason] || '无法派遣。'}`,
            };
          }
        }
      }
      continue;
    }

    // 8. Per-character diligence setting: 60000 + cid * 10 + lv (0..5)
    if (acc >= 60010 && acc < 70000) {
      const offset = acc - 60000;
      const cid = Math.floor(offset / 10);
      const lv = offset % 10;
      if (is_ptj_candidate(cid) && lv >= 0 && lv <= 5) {
        selected_cid = cid;
        const job = ptj_effective_job(cid);
        const maxLv = ptj_max_diligence(cid);
        if (lv > maxLv) {
          last_notice = {
            tone: 'warn',
            text: `${chara_callname(cid)} 当前顺从上限为「${level_text(maxLv)}」，无法设为「${level_text(lv)}」。`,
          };
        } else {
          const set = ptj_set_slot(cid, job, lv);
          last_notice = {
            tone: 'info',
            text: `${chara_callname(cid)}「${PTJ_JOBS[job]}」积极性已设为「${level_text(set)}」。`,
          };
        }
      }
      continue;
    }

    // 9. Per-character days override: 70000 + cid * 10 + d (0,1,3,7)
    if (acc >= 70010 && acc < 80000) {
      const offset = acc - 70000;
      const cid = Math.floor(offset / 10);
      const d = offset % 10;
      if (is_ptj_candidate(cid) && [0, 1, 3, 7].includes(d)) {
        selected_cid = cid;
        ptj_roster_set_days(cid, d);
        last_notice = {
          tone: 'info',
          text:
            d === 0
              ? `${chara_callname(cid)} 派遣天数已改为「跟随全局（${ptj_get_default_days()}天）」。`
              : `${chara_callname(cid)} 专属派遣天数已设为 ${d} 天。`,
        };
      }
      continue;
    }

    // 10. Classic fallback: clicking raw cid enters classic single-character job selector
    if (acc > 0 && acc < 900 && is_ptj_candidate(acc)) {
      selected_cid = acc;
      const job = ptj_effective_job(acc);
      if (job >= 400) {
        await ptj_job_page(acc, job);
      }
    }
  }
}

async function run_bank_ptj_switch(startMode, initialCid = 0) {
  let mode = startMode === 'bank' ? 'bank' : 'ptj';
  let cid = initialCid;
  for (;;) {
    const res =
      mode === 'bank' ? await bank_page_core() : await ptj_page_core(cid);
    cid = 0;
    if (res === 'switch_ptj') {
      mode = 'ptj';
      continue;
    }
    if (res === 'switch_bank') {
      mode = 'bank';
      continue;
    }
    return 0;
  }
}

async function ptj_page(initial_cid = 0) {
  return run_bank_ptj_switch('ptj', initial_cid);
}

// —————————————————————— 入口 ——————————————————————

async function bank_ptj_menu() {
  for (;;) {
    await change_screen();
    try {
      emit_generic_subpage_ui({
        subpage: 'bank',
        title: '魔界银行 / 打工介绍所',
        quickActions: [{ acc: 0, label: '返回据点', isExit: true }],
      });
    } catch (err) {
      log_caught_error('page/page-bank:bank_ptj_menu:ui', err);
    }
    era.drawLine();
    era.print('魔界银行 / 打工介绍所');
    era.drawLine();
    era.printButton('前往魔界银行（存款 / 取款 / 借款 / 还款）', 1);
    era.printButton('前往打工介绍所', 2);
    era.drawLine();
    era.printButton('返回', 0);
    const result = await era.input();
    if (result === 0 || result === 9) {
      return 0;
    }
    if (result === 1) {
      await bank_page();
    } else if (result === 2) {
      await ptj_page();
    }
  }
}

module.exports = {
  bank_amount,
  bank_loan_amount,
  bank_page,
  bank_ptj_menu,
  bank_show_balance,
  ptj_job_page,
  ptj_page,
  select_ptj_worker,
};

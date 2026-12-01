//
//  StepRows.js
//  LockBox
//
//  JavaScript version of StepRows.swift.
//

function StepNavigation({ back, nextTitle = 'Next Step', nextIcon = 'arrow-right', nextEnabled = true, next }) {
  return h('div', { class: 'cell nav' },
    back ? h('button', { class: 'gbtn', type: 'button', onclick: back }, icon('arrow-left'), 'Back') : h('span', {}),
    // The main action stands out in LockBox teal.
    h('button', { class: 'pbtn', type: 'button', onclick: next, disabled: !nextEnabled }, nextTitle, icon(nextIcon)));
}

function CompletedStepRow(summary, edit) {
  return h('div', { class: 'cell done' },
    h('span', { class: 'ok' }, icon('check-circle-2')),
    h('span', { class: 'sum' }, summary),
    h('button', { class: 'gbtn sm', type: 'button', onclick: edit }, 'Edit'));
}

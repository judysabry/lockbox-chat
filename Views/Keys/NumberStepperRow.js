//
//  NumberStepperRow.js
//  LockBox
//
//  JavaScript version of NumberStepperRow.swift: a number you can type or step,
//  with a red message underneath while it isn't valid.
//

function NumberStepperRow({ title, text, setText, error, onIncrement, onDecrement, onValidityChange }) {
  const input = h('input', { class: 'mono', placeholder: title, 'aria-label': title, inputmode: 'numeric', autocomplete: 'off' });
  input.value = text;
  const message = h('div', { class: 'errl' });
  const show = () => {
    const e = error();
    input.classList.toggle('bad', !!e);
    message.replaceChildren(...(e ? [icon('alert-circle'), e] : []));
    message.hidden = !e;
    onValidityChange && onValidityChange(!e);
  };
  input.addEventListener('input', () => { setText(input.value); show(); });
  const stepper = h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': 'Decrease ' + title, onclick: onDecrement }, icon('minus')),
    h('button', { type: 'button', 'aria-label': 'Increase ' + title, onclick: onIncrement }, icon('plus')));
  const row = columnCell(h('div', { class: 'row-line' }, input, stepper), message);
  show();
  return row;
}

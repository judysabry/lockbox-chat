//
//  InfoHeader.js
//  LockBox
//
//  JavaScript version of InfoHeader.swift: section title with an info.circle button that shows a small popup.
//

function InfoHeader(title, explanation, calculation) {
  const button = h('button', { class: 'infobtn', type: 'button', 'aria-label': 'About ' + title }, icon('info'));
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    showPopover(button, [h('b', {}, title), h('p', {}, explanation), calculation ? h('pre', {}, calculation) : null], title);
  });
  return h('div', { class: 'sh' }, h('span', {}, title), button);
}

// Dibujos de las piezas, hechos para esta app (lienzo de 45 × 45).
const PIECES = (() => {
  const base = '<path d="M12.3 36.8v-1.3c0-1.3 1-2.3 2.3-2.3h15.8c1.3 0 2.3 1 2.3 2.3v1.3z"/><path d="M9.8 40.7v-1.2c0-1.6 1.2-2.8 2.8-2.8h19.8c1.6 0 2.8 1.2 2.8 2.8v1.2z"/>';
  const shapes = {
    p: '<path d="M19 20.5h7c.2 5.5 2.3 9.5 5.3 12.7H13.7c3-3.2 5.1-7.2 5.3-12.7z"/><path d="M17 18.2h11c.8 0 1.4.6 1.4 1.4s-.6 1.4-1.4 1.4H17c-.8 0-1.4-.6-1.4-1.4s.6-1.4 1.4-1.4z"/><circle cx="22.5" cy="12.6" r="5.8"/>',
    r: '<path d="M15.8 17.5h13.4l1.6 15.7H14.2z"/><path d="M11.8 8.2c0-.5.3-.8.8-.8h3.7c.5 0 .8.3.8.8v2.5h3V8.2c0-.5.3-.8.8-.8h3.2c.5 0 .8.3.8.8v2.5h3V8.2c0-.5.3-.8.8-.8h3.7c.5 0 .8.3.8.8v6.3l-3 3.5H14.8l-3-3.5z"/><path class="d" d="M15.6 21h13.8M14.7 29.7h15.6"/>',
    b: '<path d="M18.2 27.5h8.6l2.6 5.7H15.6z"/><path d="M22.5 9.2c5 3.9 7.8 8 7.8 12 0 2.7-1.2 4.9-3.2 6.3h-9.2c-2-1.4-3.2-3.6-3.2-6.3 0-4 2.8-8.1 7.8-12z"/><circle cx="22.5" cy="7" r="2.5"/><path class="d" d="M25.9 13.8l-4.1 6.2M17.3 27.5h10.4"/>',
    n: '<path d="M22.6 5.2c-.7 1.9-1.7 3.1-3.3 4.2-1.7 1.2-2.7 2.6-3.3 4.5-.7 2.1-2.4 4-4 6.1-1.2 1.5-1.6 2.8-1 4.1.7 1.4 2.2 1.9 3.5 1.3 1-.4 1.6-1.1 2.5-1.5 1.9-.8 4.1-.6 6-2-.2 3.3-2.6 4.6-4.6 6.7-1.4 1.5-2.3 2.9-2.5 4.6h16.5c1.6-7 1.6-14-1.7-19-1.9-2.8-4.5-4.6-7.1-5.4-.2-1.5-.5-2.6-1-3.6z"/><path class="d" d="M25.9 12.8c4 3.1 5.3 8.7 4.2 16.7"/><circle class="e" cx="19.1" cy="14.5" r="1.2"/>',
    q: '<path d="M8.7 14l5.5 7.7 2.7-11.9 5.6 11 5.6-11 2.7 11.9 5.5-7.7-4.5 15.5-1 3.7H14.2l-1-3.7z"/><circle cx="8.3" cy="12.3" r="2.2"/><circle cx="16.7" cy="8" r="2.2"/><circle cx="28.3" cy="8" r="2.2"/><circle cx="36.7" cy="12.3" r="2.2"/><path class="d" d="M13.6 29h17.8"/>',
    k: '<path d="M22.5 21c1.4-4.8 4.3-7.3 7.8-7.3 4.2 0 7 3 7 6.7 0 4.2-3.9 6.5-5.5 9.6l-.8 3.2H14l-.8-3.2c-1.6-3.1-5.5-5.4-5.5-9.6 0-3.7 2.8-6.7 7-6.7 3.5 0 6.4 2.5 7.8 7.3z"/><path d="M22.5 12.2c2.3 1.7 2.4 5.3 0 8.8-2.4-3.5-2.3-7.1 0-8.8z"/><path d="M21.1 3.6h2.8v2.6h2.6V9h-2.6v3.6h-2.8V9h-2.6V6.2h2.6z"/><path class="d" d="M13.7 29.3h17.6"/>',
  };
  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="gw" gradientUnits="userSpaceOnUse" x1="10" y1="4" x2="34" y2="41"><stop offset="0" stop-color="#fffef9"/><stop offset=".55" stop-color="#f6edda"/><stop offset="1" stop-color="#d9c8a6"/></linearGradient>' +
    '<linearGradient id="gb" gradientUnits="userSpaceOnUse" x1="10" y1="4" x2="34" y2="41"><stop offset="0" stop-color="#6a645e"/><stop offset=".5" stop-color="#3b3733"/><stop offset="1" stop-color="#1e1b19"/></linearGradient></defs></svg>');
  return (type, color) => `<svg viewBox="0 0 45 45" class="pc ${color}" aria-hidden="true">${shapes[type]}${base}</svg>`;
})();

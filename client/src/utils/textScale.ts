// How much larger than written the browser draws words: Safari and Android have a text size of their own, which makes the letters
// grow but not the room around them. --text-scale lets the numbers and the bars that must stay on one line take it back.
// --em-scale is the same for lengths in em, which grow with the letters in some browsers and stay as written in Chrome.
function measure() {
  const ruler = document.createElement('i');
  ruler.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;width:1em;line-height:1';
  ruler.textContent = '0';
  document.body.append(ruler);
  const { offsetHeight: letter, offsetWidth: em } = ruler;
  const { style } = document.documentElement;
  style.setProperty('--text-scale', (letter / 100 || 1).toFixed(3));
  style.setProperty('--em-scale', (letter / em || 1).toFixed(3));
  ruler.remove();
}

export function watchTextScale() {
  let timer: ReturnType<typeof setTimeout>;
  measure();
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(measure, 200);
  });
}

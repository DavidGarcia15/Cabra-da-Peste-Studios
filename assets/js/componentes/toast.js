/* Aviso rápido no rodapé da tela (ex.: "E-mail copiado") */
let el = null;
let timer = 0;

export function mostrarToast(texto, duracao = 3200) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = texto;
  clearTimeout(timer);
  requestAnimationFrame(() => el.classList.add('visivel'));
  timer = setTimeout(() => el.classList.remove('visivel'), duracao);
}

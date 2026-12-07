/** Newsletter form: posts to the provider set in PUBLIC_NEWSLETTER_ACTION; this only checks the email first. */
export function initNewsletter() {
  const form = document.querySelector<HTMLFormElement>('form[data-newsletter]');
  const msg = document.querySelector<HTMLElement>('[data-newsletter-msg]');
  if (!form || !msg) return;
  const email = form.querySelector<HTMLInputElement>('input[type="email"]')!;
  email.addEventListener('input', () => {
    email.removeAttribute('aria-invalid');
    msg.textContent = '';
  });
  form.addEventListener('submit', (e) => {
    if (email.value.trim() && email.checkValidity()) return;
    e.preventDefault();
    email.setAttribute('aria-invalid', 'true');
    msg.dataset.tone = 'error';
    msg.textContent = 'Enter a valid email address.';
    email.focus();
  });
}

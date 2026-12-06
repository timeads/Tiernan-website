/** Newsletter sign-up → newsletter-subscribe edge function. */
import { live, postJson, tenant } from './api';

export function initNewsletter() {
  const form = document.querySelector<HTMLFormElement>('form[data-newsletter]');
  const msg = document.querySelector<HTMLElement>('[data-newsletter-msg]');
  if (!form || !msg) return;
  const email = form.querySelector<HTMLInputElement>('input[type="email"]')!;
  const honeypot = form.querySelector<HTMLInputElement>('input[name="website"]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  const say = (text: string, tone: 'ok' | 'error' | '' = '') => {
    msg.textContent = text;
    msg.dataset.tone = tone;
  };

  email.addEventListener('input', () => {
    email.removeAttribute('aria-invalid');
    if (msg.dataset.tone === 'error') say('');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = email.value.trim();
    if (!value || !email.checkValidity()) {
      email.setAttribute('aria-invalid', 'true');
      say('Enter a valid email address.', 'error');
      email.focus();
      return;
    }
    if (!live) {
      say('Sign-up isn’t connected on this preview yet.', 'error');
      return;
    }
    button.disabled = true;
    try {
      const { ok, status } = await postJson('newsletter-subscribe', {
        tenant,
        email: value,
        website: honeypot?.value ?? '',
        source: 'site',
      });
      if (ok) {
        form.reset();
        say('You’re on the list.', 'ok');
      } else if (status === 400 || status === 422) {
        email.setAttribute('aria-invalid', 'true');
        say('Enter a valid email address.', 'error');
      } else {
        say('Something went wrong. Please try again in a minute.', 'error');
      }
    } catch {
      say('Couldn’t reach the sign-up service. Check your connection and try again.', 'error');
    } finally {
      button.disabled = false;
    }
  });
}

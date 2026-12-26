/**
 * Newsletter form. With a provider (PUBLIC_NEWSLETTER_ACTION) this only checks the email first.
 * With the suite (PUBLIC_NEWSLETTER=suite, DATA_CONTRACT.md "Newsletter") it also signs up in
 * place, and shows the answer the suite sends people back with (?notice= / ?error=, #anchor).
 * Without JS the form still posts and the suite sends the visitor back to the page.
 */
const MESSAGES: Record<string, { text: string; tone: 'ok' | 'error' }> = {
  subscribe_check: { text: 'Almost there: check your email and press the button in it to confirm.', tone: 'ok' },
  check_email: { text: 'Almost there: check your email and press the button in it to confirm.', tone: 'ok' },
  subscribed: { text: 'You’re on the list. Thank you!', tone: 'ok' },
  email: { text: 'That email address doesn’t look right. Check it and try again.', tone: 'error' },
  failed: { text: 'Sign-up didn’t work just now. Please try again in a little while.', tone: 'error' },
};

export function initNewsletter() {
  const form = document.querySelector<HTMLFormElement>('form[data-newsletter]');
  const msg = document.querySelector<HTMLElement>('[data-newsletter-msg]');
  if (!form || !msg) return;
  const email = form.querySelector<HTMLInputElement>('input[type="email"]')!;
  const say = (key: string) => {
    const m = MESSAGES[key] ?? MESSAGES.failed!;
    msg.dataset.tone = m.tone;
    msg.textContent = m.text;
  };
  email.addEventListener('input', () => {
    email.removeAttribute('aria-invalid');
    msg.textContent = '';
  });

  const suite = form.dataset.newsletter === 'suite';
  if (suite) {
    // Back from the suite without JS-in-place sign-up: only when it sent people to this section,
    // so a class page's own ?error= is never read as a sign-up answer.
    const anchor = form.dataset.anchor;
    const params = new URLSearchParams(location.search);
    const answer = params.get('notice') ?? params.get('error');
    if (answer && (!anchor || location.hash === `#${anchor}`)) say(answer);
  }

  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const label = button.textContent ?? '';
  form.addEventListener('submit', async (e) => {
    if (!email.value.trim() || !email.checkValidity()) {
      e.preventDefault();
      email.setAttribute('aria-invalid', 'true');
      say('email');
      email.focus();
      return;
    }
    if (!suite) return;
    e.preventDefault();
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Signing you up…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = (await res.json()) as { ok?: boolean; status?: string; error?: string };
      if (data.ok) {
        say(data.status ?? 'check_email');
        form.reset();
      } else {
        say(data.error === 'email' ? 'email' : 'failed');
        if (data.error === 'email') email.setAttribute('aria-invalid', 'true');
      }
    } catch {
      // Blocked or offline: send the form the plain way, and the suite answers on the page.
      form.submit();
      return;
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = label;
    }
  });
}

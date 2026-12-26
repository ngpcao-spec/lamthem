export function renderStagingLogin(root, { status, google }) {
  if (!google) root.querySelector('[data-action="sign-in"]')?.remove();
  if (status !== 'ready') return;
  root.querySelector('.login-content')?.insertAdjacentHTML('beforeend', `
    <form class="sheet-form" data-staging-login>
      <label class="field">Email thử nghiệm
        <input name="email" type="email" autocomplete="username" required maxlength="254" autocapitalize="none">
      </label>
      <label class="field">Mật khẩu
        <input name="password" type="password" autocomplete="current-password" required maxlength="256">
      </label>
      <button class="button primary" type="submit">Đăng nhập tài khoản thử</button>
      <p class="account-message" role="status" data-staging-login-message></p>
    </form>`);
}

export function bindStagingLogin(root, getClient) {
  root.addEventListener('submit', async event => {
    const form = event.target;
    if (!form.matches('[data-staging-login]')) return;
    event.preventDefault();
    const button = form.querySelector('button');
    const message = form.querySelector('[data-staging-login-message]');
    const client = getClient();
    if (button.disabled || !client) return;
    button.disabled = true;
    message.textContent = 'Đang đăng nhập…';
    try {
      const fields = new FormData(form);
      const { error } = await client.auth.signInWithPassword({ email: fields.get('email').trim(), password: fields.get('password') });
      message.textContent = error ? 'Không thể đăng nhập. Hãy kiểm tra tài khoản thử và mật khẩu.' : '';
    } catch {
      message.textContent = 'Không thể kết nối. Vui lòng thử lại.';
    } finally {
      form.elements.password.value = '';
      button.disabled = false;
    }
  });
}

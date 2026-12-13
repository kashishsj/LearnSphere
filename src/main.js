import { createClient } from '@supabase/supabase-js';

const configResponse = await fetch('/api/config');
const config = configResponse.ok ? await configResponse.json() : {};
const supabase = config.supabaseUrl && config.supabaseAnonKey
  ? createClient(config.supabaseUrl, config.supabaseAnonKey)
  : null;

const menuButton = document.querySelector('#menuBtn');
const navLinks = document.querySelector('#navLinks');
function closeNavigation() {
  navLinks?.classList.remove('active');
  menuButton?.setAttribute('aria-expanded', 'false');
}
menuButton?.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(expanded));
  navLinks?.classList.toggle('active', expanded);
});
document.querySelectorAll('.nav-links a').forEach((link) => link.addEventListener('click', closeNavigation));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeNavigation();
});

const loginForm = document.querySelector('#loginForm');
const signupForm = document.querySelector('#signupForm');
const message = document.querySelector('#message');
let recoveringPassword = false;

function showMessage(text, kind = 'info') {
  if (!message) return;
  message.textContent = text;
  message.setAttribute('role', 'status');
  message.dataset.kind = kind;
}

function missingConfiguration() {
  showMessage('Account services are not configured yet. Add the Supabase URL and publishable key to Render.', 'error');
}

loginForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase) return missingConfiguration();
  const email = loginForm.querySelector('#email').value.trim();
  const password = loginForm.querySelector('#password').value;
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const result = recoveringPassword
      ? await supabase.auth.updateUser({ password })
      : await supabase.auth.signInWithPassword({ email, password });
    const { error } = result;
    if (error) throw error;
    if (recoveringPassword) {
      recoveringPassword = false;
      showMessage('Your password has been updated. You can now log in.', 'success');
      loginForm.reset();
    } else {
      location.assign('/dashboard.html');
    }
  } catch (error) {
    showMessage(error.message || 'Login failed. Please try again.', 'error');
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#resetPassword')?.addEventListener('click', async (event) => {
  event.preventDefault();
  if (!supabase) return missingConfiguration();
  const email = loginForm.querySelector('#email').value.trim();
  if (!email) return showMessage('Enter your email address first, then request a reset link.', 'error');
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/login.html` });
  showMessage(error?.message || 'If that email has an account, a password reset link is on its way.', error ? 'error' : 'success');
});

signupForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase) return missingConfiguration();
  const name = signupForm.querySelector('#name').value.trim();
  const email = signupForm.querySelector('#email').value.trim();
  const password = signupForm.querySelector('#password').value;
  const confirmation = signupForm.querySelector('#confirm').value;
  if (password !== confirmation) return showMessage('Passwords do not match.', 'error');
  const button = signupForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/` }
    });
    if (error) throw error;
    showMessage('Check your inbox and confirm your email to finish creating your account.', 'success');
    signupForm.reset();
  } catch (error) {
    showMessage(error.message || 'Signup failed. Please try again.', 'error');
  } finally {
    button.disabled = false;
  }
});

if (supabase && document.querySelector('#courseGrid')) {
  const courseSlugs = ['web-development', 'ui-ux-design', 'data-analytics'];
  document.querySelectorAll('#courseGrid .course-footer a').forEach((link, index) => {
    link.dataset.enroll = courseSlugs[index];
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (!activeSession) return location.assign('/signup.html');
      const slug = link.dataset.enroll;
      const { data: course, error: courseError } = await supabase.from('courses').select('id,title').eq('slug', slug).single();
      if (courseError) return window.alert(courseError.message);
      const { error } = await supabase.from('enrollments').upsert(
        { user_id: activeSession.user.id, course_id: course.id, status: 'active' },
        { onConflict: 'user_id,course_id', ignoreDuplicates: true }
      );
      if (error) return window.alert(error.message);
      window.alert(`${course.title} was added to your learning dashboard.`);
      location.assign('/dashboard.html');
    });
  });
}

if (supabase && document.querySelector('.dashboard')) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) location.replace('/login.html');
  else {
    const heading = document.querySelector('.dashboard h1');
    if (heading) heading.textContent = `Welcome, ${session.user.user_metadata?.full_name || session.user.email}!`;
  }
}

supabase?.auth.onAuthStateChange((event) => {
  if (event !== 'PASSWORD_RECOVERY' || !loginForm) return;
  recoveringPassword = true;
  loginForm.querySelector('#password').autocomplete = 'new-password';
  loginForm.querySelector('#password').placeholder = 'Choose a new password';
  loginForm.querySelector('button[type="submit"]').textContent = 'Update Password';
  showMessage('Choose a new password for your account.', 'info');
});

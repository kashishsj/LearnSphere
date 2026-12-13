import { createClient } from '@supabase/supabase-js';
import './style.css';

const config = await fetch('/api/config').then((response) => response.ok ? response.json() : {}).catch(() => ({}));
const supabase = config.supabaseUrl && config.supabaseAnonKey
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
    })
  : null;

const coursesEl = document.querySelector('#courseGrid');
const dialog = document.querySelector('#authDialog');
const authForm = document.querySelector('#authForm');
const authMessage = document.querySelector('#authMessage');
const toast = document.querySelector('#toast');
let authMode = 'signin';
let currentUser = null;
let courses = [];

const fallbackCourses = [
  { id: 'web-development', title: 'Web Development', category: 'Technology', level: 'Beginner', description: 'Build your first website and understand the foundations of the modern web.', duration: '6 weeks', accent: 'lavender', icon: '⌘' },
  { id: 'ui-ux-design', title: 'UI/UX Design', category: 'Creative skills', level: 'Beginner', description: 'Learn how thoughtful design turns everyday problems into useful experiences.', duration: '4 weeks', accent: 'peach', icon: '◈' },
  { id: 'data-analytics', title: 'Data Analytics', category: 'Technology', level: 'Intermediate', description: 'Find the story in data and turn observations into confident decisions.', duration: '8 weeks', accent: 'lime', icon: '▥' },
  { id: 'creative-writing', title: 'Creative Writing', category: 'Creative skills', level: 'All levels', description: 'Build a writing habit, find your voice and bring the ideas in your head to life.', duration: '3 weeks', accent: 'blue', icon: '✎' },
  { id: 'digital-marketing', title: 'Digital Marketing', category: 'Business', level: 'Beginner', description: 'Understand how to reach the right people and grow an online presence.', duration: '5 weeks', accent: 'pink', icon: '↗' },
  { id: 'mindful-productivity', title: 'Mindful Productivity', category: 'Personal growth', level: 'All levels', description: 'Make space for focused work, meaningful breaks and a more sustainable routine.', duration: '2 weeks', accent: 'mint', icon: '✳' }
];
const courseIllustrations = {
  'web-development': '/web-development.svg',
  'ui-ux-design': '/ui-ux-design.svg',
  'data-analytics': '/data-analytics.svg',
  'creative-writing': '/creative-writing.svg',
  'digital-marketing': '/digital-marketing.svg',
  'mindful-productivity': '/mindful-productivity.svg'
};

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.setTimeout(() => toast.classList.remove('visible'), 4200);
}

function renderCourses() {
  coursesEl.innerHTML = courses.map((course, index) => `
    <article class="course-card">
      <div class="course-art ${escapeHtml(course.accent || ['lavender', 'peach', 'lime'][index % 3])}">
        <img class="course-art-image" src="${courseIllustrations[course.slug || course.id] || '/learnsphere-learning.svg'}" alt="Illustration for ${escapeHtml(course.title)}" /><span class="course-category">${escapeHtml(course.category || 'Learning')}</span>
      </div>
      <div class="course-info"><div class="course-meta"><span>${escapeHtml(course.level || 'All levels')}</span><span>·</span><span>${escapeHtml(course.duration || 'Self paced')}</span></div><h3>${escapeHtml(course.title)}</h3><p>${escapeHtml(course.description)}</p><button class="course-enroll" data-enroll="${escapeHtml(course.id)}">${currentUser ? 'Add to my learning' : 'View details'} <span>↗</span></button></div>
    </article>`).join('');
}

async function loadCourses() {
  if (supabase) {
    const { data, error } = await supabase.from('courses').select('id,slug,title,category,level,description,duration').eq('published', true).order('created_at');
    if (!error && data?.length) {
      courses = data;
      renderCourses();
      return;
    }
  }
  courses = fallbackCourses;
  renderCourses();
  if (!supabase) notify('Connect Supabase to enable accounts and saved learning progress.');
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === 'signup';
  const reset = mode === 'reset';
  const newPassword = mode === 'newpassword';
  document.querySelector('#authEyebrow').textContent = signup ? 'MAKE YOURSELF AT HOME' : reset || newPassword ? 'ACCOUNT RECOVERY' : 'WELCOME BACK';
  document.querySelector('#authTitle').textContent = signup ? 'Create your account' : newPassword ? 'Choose a new password' : reset ? 'Reset your password' : 'Log in to LearnSphere';
  document.querySelector('#authDescription').textContent = signup ? 'Save your courses and keep your progress in one place.' : newPassword ? 'Choose a new password for your account.' : reset ? 'We’ll email you a link to choose a new password.' : 'Pick up where you left off.';
  document.querySelector('#nameField').hidden = !signup;
  document.querySelector('#nameField input').required = signup;
  document.querySelector('#passwordLabel').hidden = reset;
  document.querySelector('#passwordLabel input').required = !reset;
  document.querySelector('#passwordLabel input').autocomplete = signup || newPassword ? 'new-password' : 'current-password';
  document.querySelector('#passwordLabel input').placeholder = newPassword ? 'Choose at least 8 characters' : 'At least 8 characters';
  document.querySelector('#authSubmit').innerHTML = `${signup ? 'Create account' : reset ? 'Send reset link' : newPassword ? 'Save new password' : 'Log in'} <span>↗</span>`;
  document.querySelector('#forgotPassword').hidden = signup || reset || newPassword;
  document.querySelector('#authSwitch').hidden = reset || newPassword;
  document.querySelector('#authSwitch').innerHTML = signup
    ? 'Already learning here? <button type="button" data-switch-auth="signin">Log in</button>'
    : 'New to LearnSphere? <button type="button" data-switch-auth="signup">Create an account</button>';
  authMessage.textContent = '';
  authMessage.className = 'auth-message';
}

function openAuth(mode = 'signin') {
  setAuthMode(mode);
  if (!dialog.open) dialog.showModal();
}

async function updateSession(user) {
  currentUser = user;
  const actions = document.querySelector('#headerActions');
  if (user) {
    const displayName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'learner';
    actions.innerHTML = `<span class="signed-in-label">Hi, ${escapeHtml(displayName)}</span><button class="button button-quiet" id="signOut">Log out</button>`;
    document.querySelector('#dashboard').hidden = false;
    document.querySelector('#welcomeName').textContent = displayName;
    await loadEnrollments();
  } else {
    actions.innerHTML = '<button class="button button-quiet" data-open-auth="signin">Log in</button><button class="button button-dark" data-open-auth="signup">Get started <span>↗</span></button>';
    document.querySelector('#dashboard').hidden = true;
  }
  renderCourses();
}

async function loadEnrollments() {
  if (!supabase || !currentUser) return;
  const list = document.querySelector('#enrollmentList');
  const { data, error } = await supabase.from('enrollments').select('id,status,created_at,courses(id,title,category,level)').order('created_at', { ascending: false });
  if (error) {
    list.innerHTML = '<p class="empty-enrollments">Your course list is unavailable right now.</p>';
    return;
  }
  if (!data?.length) {
    list.innerHTML = '<p class="empty-enrollments">Your learning space is ready. Choose a course above to get started.</p>';
    return;
  }
  list.innerHTML = data.map((enrollment) => `<div class="enrollment-row"><span class="enrollment-icon">✳</span><div><b>${escapeHtml(enrollment.courses?.title || 'Course')}</b><small>${escapeHtml(enrollment.courses?.category || 'Learning')} · ${escapeHtml(enrollment.status)}</small></div><span class="enrollment-arrow">↗</span></div>`).join('');
}

async function enroll(courseId) {
  if (!currentUser) {
    openAuth('signup');
    authMessage.textContent = 'Create an account to save a course to your learning space.';
    return;
  }
  const course = courses.find((item) => item.id === courseId);
  if (!course) return;
  const { error } = await supabase.from('enrollments').upsert({ user_id: currentUser.id, course_id: courseId, status: 'active' }, { onConflict: 'user_id,course_id', ignoreDuplicates: true });
  if (error) {
    notify(error.message.includes('row-level security') ? 'Your email may still need confirmation before enrolling.' : `Could not save this course: ${error.message}`);
    return;
  }
  notify(`${course.title} was added to your learning space.`);
  await loadEnrollments();
  document.querySelector('#dashboard').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

document.addEventListener('click', async (event) => {
  const authButton = event.target.closest('[data-open-auth]');
  const switchButton = event.target.closest('[data-switch-auth]');
  const enrollButton = event.target.closest('[data-enroll]');
  if (authButton) openAuth(authButton.dataset.openAuth);
  if (switchButton) setAuthMode(switchButton.dataset.switchAuth);
  if (enrollButton) await enroll(enrollButton.dataset.enroll);
  if (event.target.closest('#signOut') && supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) notify(error.message);
    else notify('You have logged out. See you soon!');
  }
});

document.querySelector('#closeDialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
document.querySelector('#forgotPassword').addEventListener('click', () => setAuthMode('reset'));
document.querySelector('#menuBtn').addEventListener('click', () => document.querySelector('.main-nav').classList.toggle('open'));
document.querySelectorAll('.main-nav a').forEach((link) => link.addEventListener('click', () => document.querySelector('.main-nav').classList.remove('open')));
document.querySelector('#year').textContent = new Date().getFullYear();

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase) {
    authMessage.textContent = 'Supabase is not configured yet. Add the project URL and anon key in your Render environment variables.';
    return;
  }
  const values = new FormData(authForm);
  const email = String(values.get('email')).trim();
  const password = String(values.get('password') || '');
  const submit = document.querySelector('#authSubmit');
  submit.disabled = true;
  authMessage.textContent = '';
  authMessage.className = 'auth-message';
  try {
    if (authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: String(values.get('name')).trim() }, emailRedirectTo: `${location.origin}/` }
      });
      if (error) throw error;
      if (!data.session) {
        authMessage.className = 'auth-message success';
        authMessage.textContent = 'Check your inbox for the confirmation email, then use its link to finish creating your account.';
      } else {
        authMessage.className = 'auth-message success';
        authMessage.textContent = 'Your account is ready. Welcome to LearnSphere!';
        await updateSession(data.user);
      }
    } else if (authMode === 'signin') {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      dialog.close();
      authForm.reset();
      await updateSession(data.user);
      notify('Welcome back to your learning space.');
    } else if (authMode === 'newpassword') {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      dialog.close();
      authForm.reset();
      notify('Your password has been updated.');
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/` });
      if (error) throw error;
      authMessage.className = 'auth-message success';
      authMessage.textContent = 'If an account exists for this address, a password reset link is on its way.';
    }
  } catch (error) {
    authMessage.className = 'auth-message error';
    authMessage.textContent = error.message || 'Something went wrong. Please try again.';
  } finally {
    submit.disabled = false;
  }
});

if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    // Defer Supabase queries to avoid doing additional auth work inside its callback lock.
    window.setTimeout(() => updateSession(session?.user ?? null), 0);
    if (event === 'PASSWORD_RECOVERY') window.setTimeout(() => openAuth('newpassword'), 0);
  });
}

await loadCourses();
if (supabase) {
  const { data: { session } } = await supabase.auth.getSession();
  await updateSession(session?.user ?? null);
}

const initialRoute = new URLSearchParams(location.search);
if (initialRoute.get('auth') === 'signup' || initialRoute.get('auth') === 'signin') {
  openAuth(initialRoute.get('auth'));
} else if (initialRoute.has('dashboard')) {
  if (currentUser) document.querySelector('#dashboard').scrollIntoView({ behavior: 'smooth' });
  else openAuth('signin');
}

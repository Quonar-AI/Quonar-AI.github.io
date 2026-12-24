import { watchAuth, logoutUser } from './auth.js';

watchAuth(user => {
  document.querySelectorAll('.nav-links').forEach(nav => {
    nav.querySelectorAll('[data-auth-link]').forEach(el => el.remove());
    const signIn = [...nav.querySelectorAll('a')].find(a => /sign in/i.test(a.textContent));
    if (user && user.emailVerified) {
      if (signIn) signIn.remove();
      const add = (label, href) => { const a=document.createElement('a'); a.href=href; a.textContent=label; a.dataset.authLink='true'; nav.append(a); };
      add('Ask','ask.html'); add('API Keys','api-keys.html'); add('Dashboard','dashboard.html');
      const out=document.createElement('a'); out.href='#'; out.textContent='Sign out'; out.dataset.authLink='true';
      out.addEventListener('click', async e=>{e.preventDefault(); try { await logoutUser(); location.href='index.html'; } catch(err){ alert(err.message || 'Could not sign out.'); }}); nav.append(out);
    } else if (!signIn) {
      const a=document.createElement('a'); a.href='login.html'; a.className='nav-cta'; a.textContent='Sign in'; a.dataset.authLink='true'; nav.append(a);
    }
  });
});

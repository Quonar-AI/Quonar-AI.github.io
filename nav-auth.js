import { watchAuth, logoutUser } from './auth.js';

watchAuth(user => {
  document.querySelectorAll('.nav-links').forEach(nav => {
    nav.querySelectorAll('[data-auth-link], [data-status-link]').forEach(el => el.remove());

    const contact = [...nav.querySelectorAll('a')]
      .find(a => a.getAttribute('href') === 'contact.html');
    const signIn = [...nav.querySelectorAll('a')]
      .find(a => /^(sign in)$/i.test(a.textContent.trim()));

    const insertBeforeContact = element => {
      if (contact && contact.parentElement === nav) nav.insertBefore(element, contact);
      else nav.appendChild(element);
    };

    if (user && user.emailVerified) {
      if (signIn) signIn.remove();

      // Signed-in order: Home → Features → FAQ → Dashboard → Ask → Discover
      // → Create → API Keys → Status → Sign out → Contact.
      const links = [
        ['Dashboard', 'dashboard.html'],
        ['Ask', 'ask.html'],
        ['Discover', 'discover.html'],
        ['Create', 'create.html'],
        ['API Keys', 'api-keys.html']
      ];
      for (const [label, href] of links) {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = label;
        a.dataset.authLink = 'true';
        insertBeforeContact(a);
      }

      const statusLink = document.createElement('a');
      statusLink.href = 'status.html';
      statusLink.textContent = 'Status';
      statusLink.dataset.statusLink = 'true';
      insertBeforeContact(statusLink);

      const signOut = document.createElement('a');
      signOut.href = '#';
      signOut.textContent = 'Sign out';
      signOut.dataset.authLink = 'true';
      signOut.addEventListener('click', async event => {
        event.preventDefault();
        try {
          await logoutUser();
          location.href = 'index.html';
        } catch (error) {
          alert(error.message || 'Could not sign out.');
        }
      });
      insertBeforeContact(signOut);
    } else {
      if (!signIn) {
        const a = document.createElement('a');
        a.href = 'login.html';
        a.textContent = 'Sign in';
        a.dataset.authLink = 'true';
        insertBeforeContact(a);
      } else {
        signIn.classList.remove('nav-cta');
        insertBeforeContact(signIn);
      }

      const statusLink = document.createElement('a');
      statusLink.href = 'status.html';
      statusLink.textContent = 'Status';
      statusLink.dataset.statusLink = 'true';
      // Keep Status after Sign in and immediately before Contact.
      insertBeforeContact(statusLink);
      if (signIn && signIn.parentElement === nav) nav.insertBefore(signIn, statusLink);
    }
  });
});

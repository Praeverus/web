// Replaces the interactive bits of the original React landing page:
// the mobile navigation toggle and the demo signup form.
(function () {
  var ARROW_RIGHT = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>';
  var MENU = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-menu" aria-hidden="true"><path d="M4 5h16"></path><path d="M4 12h16"></path><path d="M4 19h16"></path></svg>';
  var CLOSE = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';

  // Mobile navigation
  var toggle = document.querySelector('.mp-menu-toggle');
  var header = document.querySelector('.mp-header');
  var desktopNav = document.querySelector('.mp-desktop-nav');
  if (toggle && header && desktopNav) {
    var mobileNav = document.createElement('nav');
    mobileNav.id = 'marketing-mobile-nav';
    mobileNav.className = 'mp-mobile-nav';
    mobileNav.setAttribute('aria-label', 'Mobile navigation');
    mobileNav.hidden = true;
    desktopNav.querySelectorAll('a').forEach(function (link) {
      var a = document.createElement('a');
      a.href = link.getAttribute('href');
      a.innerHTML = link.textContent + ARROW_RIGHT;
      a.addEventListener('click', function () { setOpen(false); });
      mobileNav.appendChild(a);
    });
    header.appendChild(mobileNav);

    function setOpen(open) {
      mobileNav.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      toggle.innerHTML = open ? CLOSE : MENU;
    }
    toggle.addEventListener('click', function () {
      setOpen(mobileNav.hidden);
    });
  }

  // Demo signup form: posts to the app (POST /api/demo-signup, CORS-allowed for praeverus.ai), which emails the
  // visitor their demo sign-in. The app first issues a signed timestamp (GET) so it can tell a person from a bot
  // by how long the form was open. No secrets here: the endpoint is public and checks everything itself.
  var MAIL = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>';
  var FALLBACK_ERROR = "We couldn't set up your demo just now. Please try again in a moment, or email demo@praeverus.com.";
  var form = document.getElementById('demoForm');
  if (form) {
    var endpoint = form.getAttribute('action');
    var button = form.querySelector('button[type="submit"]');
    var buttonHtml = button.innerHTML;
    var errorEl = document.createElement('p');
    errorEl.className = 'mp-form-error';
    errorEl.setAttribute('role', 'alert');
    errorEl.hidden = true;
    form.insertBefore(errorEl, button);

    var formToken = '';
    function loadToken() {
      return fetch(endpoint, { method: 'GET', headers: { Accept: 'application/json' } })
        .then(function (res) { return res.json(); })
        .then(function (body) { formToken = (body && body.token) || ''; })
        .catch(function () { /* the POST will report it */ });
    }
    loadToken();

    function showError(message) {
      errorEl.textContent = message || FALLBACK_ERROR;
      errorEl.hidden = false;
      button.disabled = false;
      button.innerHTML = buttonHtml;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorEl.hidden = true;
      button.disabled = true;
      button.innerHTML = buttonHtml.replace('Get demo access', 'Setting up…');
      var data = new FormData(form);
      var value = function (k) { return String(data.get(k) || '').trim(); };
      var email = value('email');
      var payload = {
        name: value('name'),
        email: email,
        firm: value('firm'),
        title: value('title'),
        phone: value('phone'),
        website: value('_gotcha'),
        agreedToTerms: data.get('agreedToTerms') === 'on'
      };
      function send() {
        payload.formToken = formToken;
        return fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (res) {
          return res.json().catch(function () { return null; });
        });
      }

      send().then(function (body) {
        if (!body || body.ok !== true) {
          showError(body && body.message);
          if (body && /reload/i.test(body.message || '')) loadToken();
          return;
        }
        // A clear message in the panel. The email is the visitor's own input: inserted as text, never as HTML.
        var done = document.createElement('div');
        done.className = 'mp-form-done';
        done.setAttribute('role', 'status');
        done.setAttribute('tabindex', '-1');
        done.innerHTML = '<span class="mp-form-done-icon" aria-hidden="true">' + MAIL + '</span>' +
          '<h3>Check your inbox.</h3>' +
          '<p>Your demo link is on its way to <strong></strong>.</p>' +
          '<p class="mp-form-done-note">Check your inbox for an email from demo@app.praeverus.com; if it\'s not there in a few minutes, check spam or your firm\'s quarantine.</p>' +
          '<p class="mp-form-done-note"><button type="button" class="mp-form-resend">Resend the email</button> <span class="mp-form-resend-status" role="status"></span></p>';
        done.querySelector('strong').textContent = email;
        form.replaceWith(done);
        done.focus();

        // Resend: the same details again with a fresh form token. The server re-sends (a new temporary password if the
        // demo was never signed in to) and applies its own rate limits; here, one resend a minute.
        var resend = done.querySelector('.mp-form-resend');
        var status = done.querySelector('.mp-form-resend-status');
        resend.addEventListener('click', function () {
          resend.disabled = true;
          status.textContent = 'Sending…';
          loadToken()
            .then(function () { return new Promise(function (r) { setTimeout(r, 3500); }); })
            .then(send)
            .then(function (b) {
              status.textContent = b && b.ok === true
                ? 'Sent again. It can take a few minutes to arrive.'
                : (b && b.message) || FALLBACK_ERROR;
            })
            .catch(function () { status.textContent = FALLBACK_ERROR; })
            .then(function () { setTimeout(function () { resend.disabled = false; }, 60000); });
        });
      }).catch(function () {
        showError(FALLBACK_ERROR);
      });
    });
  }
})();

(function () {
    const form = document.getElementById('login-form');
    const errorMessage = document.getElementById('login-error');

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const values = new FormData(form);
        const username = String(values.get('username') || '').trim().toLowerCase();
        const password = String(values.get('password') || '');
        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        errorMessage.hidden = true;

        try {
            await window.InkReportAuth.login(username, password);
            window.location.replace('index.html');
        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.hidden = false;
        } finally {
            submitButton.disabled = false;
        }
    });
})();
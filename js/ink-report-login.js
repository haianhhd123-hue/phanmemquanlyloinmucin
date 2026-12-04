(function () {
    const form = document.getElementById('login-form');
    const errorMessage = document.getElementById('login-error');

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const values = new FormData(form);
        const username = String(values.get('username') || '').trim().toLowerCase();
        const password = String(values.get('password') || '');
        const data = window.InkReportAuth.getData();
        const user = data.users.find((account) => account.username.toLowerCase() === username && account.password === password);

        if (!user) {
            errorMessage.textContent = 'Tên đăng nhập hoặc mật khẩu chưa đúng.';
            errorMessage.hidden = false;
            return;
        }

        window.InkReportAuth.setSession(user.id);
        window.location.replace('index.html');
    });
})();
(function () {
    async function request(url, options) {
        const settings = { credentials: 'same-origin', ...options };
        settings.headers = { Accept: 'application/json', ...(options && options.headers) };
        if (settings.body && !settings.headers['Content-Type']) {
            settings.headers['Content-Type'] = 'application/json';
        }

        const response = await fetch(url, settings);
        const text = await response.text();
        let payload = {};
        if (text) {
            try {
                payload = JSON.parse(text);
            } catch (error) {
                throw new Error('Máy chủ trả về dữ liệu không hợp lệ.');
            }
        }
        if (!response.ok) {
            const error = new Error(payload.error || 'Không thể kết nối máy chủ.');
            error.status = response.status;
            throw error;
        }
        return payload;
    }

    window.InkReportAuth = {
        login(username, password) {
            return request('/api/login', {
                method: 'POST',
                body: JSON.stringify({ username, password })
            });
        },
        getSession() {
            return request('/api/session');
        },
        getState() {
            return request('/api/state');
        },
        saveState(revision, state) {
            return request('/api/state', {
                method: 'PUT',
                body: JSON.stringify({ revision, state })
            });
        },
        saveUsers(users) {
            return request('/api/users', {
                method: 'PUT',
                body: JSON.stringify({ users })
            });
        },
        async signOut() {
            await request('/api/logout', { method: 'POST' });
            window.location.replace('login.html');
        }
    };
})();

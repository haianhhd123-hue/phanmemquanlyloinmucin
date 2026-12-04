(function () {
    const DATA_KEY = 'ink-report-app-v1';
    const SESSION_KEY = 'ink-report-session-v1';
    const defaultUsers = [
        { id: 'user-admin', name: 'Quản trị hệ thống', username: 'admin', password: 'admin123', roles: ['admin'] },
        { id: 'user-worker', name: 'Công nghệ sản xuất', username: 'congnghe', password: 'cn123456', roles: ['tech'] },
        { id: 'user-qc', name: 'Nguyễn Thị Mai', username: 'qc', password: 'qc123456', roles: ['qc'] },
        { id: 'user-leader', name: 'Trần Văn Hùng', username: 'totruong', password: 'tt123456', roles: ['leader'] }
    ];
    const legacyCredentials = {
        'user-admin': { username: 'admin', password: 'admin123' },
        'user-worker': { username: 'congnghe', password: 'cn123456' },
        'user-qc': { username: 'qc', password: 'qc123456' },
        'user-leader': { username: 'totruong', password: 'tt123456' }
    };

    function readData() {
        let data;
        try {
            data = JSON.parse(localStorage.getItem(DATA_KEY));
        } catch (error) {
            data = null;
        }
        if (!data || !Array.isArray(data.users) || !data.users.length) data = { users: defaultUsers.map((user) => ({ ...user })) };
        data.users.forEach((user, index) => {
            const fallback = legacyCredentials[user.id] || { username: `user${index + 1}`, password: 'change123' };
            if (!user.username) user.username = fallback.username;
            if (!user.password) user.password = fallback.password;
            delete user.email;
            if (user.id === 'user-admin') user.roles = ['admin'];
            if (user.roles.includes('staff')) user.roles = user.roles.map((role) => role === 'staff' ? 'tech' : role);
        });
        if (!data.users.some((user) => user.roles.includes('admin'))) {
            data.users.unshift({ ...defaultUsers[0] });
        }
        localStorage.setItem(DATA_KEY, JSON.stringify(data));
        return data;
    }

    function readSession() {
        try {
            return JSON.parse(localStorage.getItem(SESSION_KEY));
        } catch (error) {
            return null;
        }
    }

    const data = readData();
    const session = readSession();
    const isLoginPage = window.location.pathname.endsWith('/login.html');
    const signedInUser = session && data.users.find((user) => user.id === session.userId);

    if (!isLoginPage && !signedInUser) window.location.replace('login.html');

    window.InkReportAuth = {
        dataKey: DATA_KEY,
        sessionKey: SESSION_KEY,
        userId: signedInUser ? signedInUser.id : '',
        getData: readData,
        setSession(userId) {
            localStorage.setItem(SESSION_KEY, JSON.stringify({ userId }));
        },
        signOut() {
            localStorage.removeItem(SESSION_KEY);
            window.location.replace('login.html');
        }
    };
})();
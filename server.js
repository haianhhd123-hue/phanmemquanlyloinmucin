'use strict';

require('dotenv').config();

const bcrypt = require('bcryptjs');
const connectPgSimple = require('connect-pg-simple');
const express = require('express');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const helmet = require('helmet');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { Pool } = require('pg');

const ROOT = __dirname;
const ROLES = new Set(['admin', 'tech', 'qc', 'leader']);
const STATE_FIELDS = ['factoryLots', 'inkUsage', 'warrantyLots', 'evaluations', 'notifications'];
const EMPTY_STATE = {
    factoryLots: [],
    inkUsage: [],
    warrantyLots: [],
    evaluations: [],
    notifications: []
};
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        username: user.username,
        roles: [user.role]
    };
}

function assert(condition, status, message) {
    if (!condition) throw new HttpError(status, message);
}

function validateState(state) {
    assert(state && typeof state === 'object' && !Array.isArray(state), 400, 'Dữ liệu gửi lên không hợp lệ.');
    assert(Object.keys(state).every((key) => STATE_FIELDS.includes(key)), 400, 'Dữ liệu có trường không được hỗ trợ.');
    assert(STATE_FIELDS.every((key) => Array.isArray(state[key])), 400, 'Thiếu danh sách dữ liệu bắt buộc.');
    assert(JSON.stringify(state).length <= 900000, 413, 'Dữ liệu vượt quá giới hạn cho phép.');

    STATE_FIELDS.forEach((key) => {
        assert(state[key].length <= 10000, 413, 'Danh sách dữ liệu vượt quá giới hạn cho phép.');
        const ids = new Set();
        state[key].forEach((item) => {
            assert(item && typeof item === 'object' && !Array.isArray(item), 400, 'Bản ghi không hợp lệ.');
            assert(typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 120, 400, 'Mã bản ghi không hợp lệ.');
            assert(!ids.has(item.id), 400, 'Danh sách có mã bản ghi trùng lặp.');
            ids.add(item.id);
        });
    });

    state.notifications.forEach((item) => {
        assert(typeof item.userId === 'string' && typeof item.message === 'string', 400, 'Thông báo không hợp lệ.');
        assert(['factoryLots', 'inkUsage'].includes(item.page), 400, 'Trang thông báo không hợp lệ.');
        assert(['qc', 'leader'].includes(item.role), 400, 'Vai trò thông báo không hợp lệ.');
        assert(typeof item.read === 'boolean', 400, 'Trạng thái thông báo không hợp lệ.');
    });
}

function withoutFields(item, fields) {
    const copy = { ...item };
    fields.forEach((field) => delete copy[field]);
    return copy;
}

function assertOnlyConfirmationChanges(previous, next, fields, userName) {
    assert(previous.length === next.length, 403, 'Vai trò hiện tại chỉ được xác nhận bản ghi.');
    const nextById = new Map(next.map((item) => [item.id, item]));
    previous.forEach((oldItem) => {
        const newItem = nextById.get(oldItem.id);
        assert(newItem, 403, 'Vai trò hiện tại không được xóa bản ghi.');
        assert(isDeepStrictEqual(withoutFields(oldItem, fields), withoutFields(newItem, fields)), 403, 'Vai trò hiện tại chỉ được xác nhận bản ghi.');

        const confirmedField = fields[0];
        const byField = fields[1];
        if (oldItem[confirmedField] === true) {
            assert(newItem[confirmedField] === oldItem[confirmedField] && newItem[byField] === oldItem[byField], 403, 'Không thể sửa xác nhận đã hoàn tất.');
        } else if (newItem[confirmedField] !== oldItem[confirmedField] || newItem[byField] !== oldItem[byField]) {
            assert(newItem[confirmedField] === true && newItem[byField] === userName, 403, 'Xác nhận không hợp lệ.');
        }
    });
}

function assertOwnNotificationReads(previous, next, userId) {
    assert(previous.length === next.length, 403, 'Không được thêm hoặc xóa thông báo.');
    const nextById = new Map(next.map((item) => [item.id, item]));
    previous.forEach((oldItem) => {
        const newItem = nextById.get(oldItem.id);
        assert(newItem, 403, 'Không được xóa thông báo.');
        assert(isDeepStrictEqual(withoutFields(oldItem, ['read']), withoutFields(newItem, ['read'])), 403, 'Không được sửa nội dung thông báo.');
        if (oldItem.userId !== userId) {
            assert(newItem.read === oldItem.read, 403, 'Không được sửa thông báo của người khác.');
        } else if (oldItem.read) {
            assert(newItem.read === true, 403, 'Không thể đánh dấu lại thông báo đã đọc.');
        } else {
            assert(newItem.read === oldItem.read || newItem.read === true, 403, 'Trạng thái thông báo không hợp lệ.');
        }
    });
}

function authorizeStateChange(role, user, previous, next) {
    if (role === 'admin' || role === 'tech') return;

    if (role === 'qc') {
        ['inkUsage', 'warrantyLots', 'evaluations'].forEach((key) => {
            assert(isDeepStrictEqual(previous[key], next[key]), 403, 'QC chỉ được xác nhận lô in nhà máy.');
        });
        assertOnlyConfirmationChanges(previous.factoryLots, next.factoryLots, ['qcConfirmed', 'qcBy'], user.name);
    } else if (role === 'leader') {
        ['warrantyLots', 'evaluations'].forEach((key) => {
            assert(isDeepStrictEqual(previous[key], next[key]), 403, 'Tổ trưởng chỉ được xác nhận lô in và phiếu mực.');
        });
        assertOnlyConfirmationChanges(previous.factoryLots, next.factoryLots, ['leaderConfirmed', 'leaderBy'], user.name);
        assertOnlyConfirmationChanges(previous.inkUsage, next.inkUsage, ['leaderConfirmed', 'leaderBy'], user.name);
    } else {
        throw new HttpError(403, 'Tài khoản không có quyền cập nhật dữ liệu.');
    }

    assertOwnNotificationReads(previous.notifications, next.notifications, user.id);
}

function validateUserInput(user, isNew) {
    assert(user && typeof user === 'object', 400, 'Tài khoản không hợp lệ.');
    assert(typeof user.id === 'string' && user.id.length > 0 && user.id.length <= 120, 400, 'Mã tài khoản không hợp lệ.');
    assert(typeof user.name === 'string' && user.name.trim().length > 0 && user.name.trim().length <= 100, 400, 'Họ tên không hợp lệ.');
    assert(typeof user.username === 'string' && /^[a-z0-9._-]{3,40}$/.test(user.username.trim().toLowerCase()), 400, 'Tên đăng nhập phải có 3-40 ký tự chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang.');
    assert(Array.isArray(user.roles) && user.roles.length === 1 && ROLES.has(user.roles[0]), 400, 'Vai trò không hợp lệ.');
    if (isNew || user.password) {
        assert(typeof user.password === 'string' && user.password.length >= 10 && Buffer.byteLength(user.password, 'utf8') <= 72, 400, 'Mật khẩu phải có ít nhất 10 ký tự và tối đa 72 byte.');
    }
}

function createApp() {
    assert(process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32, 500, 'Cần cấu hình SESSION_SECRET tối thiểu 32 ký tự.');

    const app = express();
    const PgStore = connectPgSimple(session);
    const isProduction = process.env.NODE_ENV === 'production';

    if (isProduction) app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.use(helmet({ contentSecurityPolicy: false }));
    app.use(express.json({ limit: '1mb' }));
    app.use('/api', (req, res, next) => {
        const origin = req.get('origin');
        if (origin) {
            try {
                if (new URL(origin).host !== req.get('host')) {
                    return res.status(403).json({ error: 'Yêu cầu từ nguồn không hợp lệ.' });
                }
            } catch (error) {
                return res.status(403).json({ error: 'Origin không hợp lệ.' });
            }
        }
        res.set('Cache-Control', 'no-store');
        next();
    });
    app.use(session({
        name: 'ink.sid',
        store: new PgStore({ pool, tableName: 'user_sessions', createTableIfMissing: true }),
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: 'lax',
            secure: isProduction,
            maxAge: 8 * 60 * 60 * 1000
        }
    }));

    const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
    const requireUser = asyncRoute(async (req, res, next) => {
        if (!req.session.userId) throw new HttpError(401, 'Vui lòng đăng nhập.');
        const result = await pool.query('SELECT id, name, username, role FROM app_users WHERE id = $1', [req.session.userId]);
        if (!result.rows[0]) {
            req.session.destroy(() => {});
            throw new HttpError(401, 'Phiên đăng nhập không còn hợp lệ.');
        }
        req.user = result.rows[0];
        next();
    });
    const loginLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { error: 'Thử đăng nhập quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.' }
    });

    app.get('/health', asyncRoute(async (req, res) => {
        await pool.query('SELECT 1');
        res.json({ status: 'ok' });
    }));

    app.post('/api/login', loginLimiter, asyncRoute(async (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        assert(username.length > 0 && password.length > 0, 400, 'Vui lòng nhập tên đăng nhập và mật khẩu.');
        const result = await pool.query('SELECT id, name, username, role, password_hash FROM app_users WHERE username = $1', [username]);
        const user = result.rows[0];
        const matches = user && await bcrypt.compare(password, user.password_hash);
        if (!matches) throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu chưa đúng.');

        await new Promise((resolve, reject) => {
            req.session.regenerate((error) => error ? reject(error) : resolve());
        });
        req.session.userId = user.id;
        await new Promise((resolve, reject) => {
            req.session.save((error) => error ? reject(error) : resolve());
        });
        res.json({ user: publicUser(user) });
    }));

    app.get('/api/session', requireUser, (req, res) => {
        res.json({ user: publicUser(req.user) });
    });

    app.post('/api/logout', requireUser, asyncRoute(async (req, res) => {
        await new Promise((resolve, reject) => {
            req.session.destroy((error) => error ? reject(error) : resolve());
        });
        res.clearCookie('ink.sid', { httpOnly: true, sameSite: 'lax', secure: isProduction });
        res.json({ ok: true });
    }));

    app.get('/api/state', requireUser, asyncRoute(async (req, res) => {
        const result = await pool.query('SELECT revision, payload FROM app_state WHERE id = 1');
        const usersResult = await pool.query('SELECT id, name, username, role FROM app_users ORDER BY name');
        const state = {
            ...result.rows[0].payload,
            users: usersResult.rows.map(publicUser)
        };
        res.json({ revision: Number(result.rows[0].revision), state });
    }));

    app.put('/api/state', requireUser, asyncRoute(async (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const { revision, state } = body;
        assert(Number.isSafeInteger(revision) && revision >= 0, 400, 'Phiên bản dữ liệu không hợp lệ.');
        validateState(state);

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const result = await client.query('SELECT revision, payload FROM app_state WHERE id = 1 FOR UPDATE');
            const currentRevision = Number(result.rows[0].revision);
            if (revision !== currentRevision) throw new HttpError(409, 'Dữ liệu vừa được người khác cập nhật. Hãy tải lại và thử lại.');
            authorizeStateChange(req.user.role, req.user, result.rows[0].payload, state);
            const updated = await client.query(
                'UPDATE app_state SET payload = $1::jsonb, revision = revision + 1, updated_at = NOW() WHERE id = 1 RETURNING revision',
                [JSON.stringify(state)]
            );
            await client.query('COMMIT');
            res.json({ revision: Number(updated.rows[0].revision) });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }));

    app.put('/api/users', requireUser, asyncRoute(async (req, res) => {
        assert(req.user.role === 'admin', 403, 'Chỉ quản trị viên mới được quản lý tài khoản.');
        const users = req.body && req.body.users;
        assert(Array.isArray(users) && users.length > 0 && users.length <= 500, 400, 'Danh sách tài khoản không hợp lệ.');
        assert(users.every((user) => user && typeof user.id === 'string'), 400, 'Tài khoản không hợp lệ.');
        const ids = new Set();
        const usernames = new Set();
        users.forEach((user) => {
            assert(!ids.has(user.id), 400, 'Danh sách có mã tài khoản trùng lặp.');
            ids.add(user.id);
            const username = typeof user.username === 'string' ? user.username.trim().toLowerCase() : '';
            assert(!usernames.has(username), 400, 'Tên đăng nhập bị trùng.');
            usernames.add(username);
        });

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const existingResult = await client.query('SELECT id, role FROM app_users FOR UPDATE');
            const existingUsers = new Map(existingResult.rows.map((user) => [user.id, user]));
            for (const user of users) {
                const existing = existingUsers.get(user.id);
                validateUserInput(user, !existing);
                if (existing && user.id === req.user.id) {
                    assert(user.roles[0] === 'admin', 400, 'Không thể tự hạ quyền quản trị của tài khoản đang đăng nhập.');
                }
                if (!existing) {
                    const passwordHash = await bcrypt.hash(user.password, 12);
                    await client.query(
                        'INSERT INTO app_users (id, name, username, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
                        [user.id, user.name.trim(), user.username.trim().toLowerCase(), passwordHash, user.roles[0]]
                    );
                } else if (user.password) {
                    const passwordHash = await bcrypt.hash(user.password, 12);
                    await client.query(
                        'UPDATE app_users SET name = $2, username = $3, password_hash = $4, role = $5 WHERE id = $1',
                        [user.id, user.name.trim(), user.username.trim().toLowerCase(), passwordHash, user.roles[0]]
                    );
                } else {
                    await client.query(
                        'UPDATE app_users SET name = $2, username = $3, role = $4 WHERE id = $1',
                        [user.id, user.name.trim(), user.username.trim().toLowerCase(), user.roles[0]]
                    );
                }
            }

            for (const existing of existingUsers.values()) {
                if (!ids.has(existing.id)) {
                    assert(existing.id !== req.user.id, 400, 'Không thể xóa tài khoản đang đăng nhập.');
                    await client.query('DELETE FROM app_users WHERE id = $1', [existing.id]);
                }
            }

            const remainingAdmins = await client.query("SELECT COUNT(*)::int AS count FROM app_users WHERE role = 'admin'");
            assert(remainingAdmins.rows[0].count > 0, 400, 'Phải luôn có ít nhất một quản trị viên.');
            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK');
            if (error.code === '23505') throw new HttpError(409, 'Tên đăng nhập này đã được sử dụng.');
            throw error;
        } finally {
            client.release();
        }

        const result = await pool.query('SELECT id, name, username, role FROM app_users ORDER BY name');
        res.json({ users: result.rows.map(publicUser) });
    }));

    app.use((req, res, next) => {
        const denied = new Set(['/server.js', '/server.test.js', '/package.json', '/package-lock.json', '/render.yaml', '/compose.yaml', '/README.md', '/.env.example']);
        if (denied.has(req.path) || req.path.startsWith('/node_modules/')) return res.sendStatus(404);
        next();
    });
    app.use(express.static(ROOT, { dotfiles: 'ignore', index: 'index.html', fallthrough: true }));
    app.use('/api', (req, res) => res.status(404).json({ error: 'Không tìm thấy API.' }));
    app.use((req, res) => res.sendStatus(404));
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
        console.error('Unhandled server error:', error);
        return res.status(500).json({ error: 'Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau.' });
    });

    return app;
}

async function initializeDatabase() {
    assert(typeof process.env.DATABASE_URL === 'string' && process.env.DATABASE_URL.length > 0, 500, 'Cần cấu hình DATABASE_URL.');
    await pool.query(`
        CREATE TABLE IF NOT EXISTS app_users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'tech', 'qc', 'leader')),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    `);
    await pool.query(`
        CREATE TABLE IF NOT EXISTS app_state (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            revision BIGINT NOT NULL DEFAULT 0,
            payload JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    `);
    await pool.query(
        'INSERT INTO app_state (id, revision, payload) VALUES (1, 0, $1::jsonb) ON CONFLICT (id) DO NOTHING',
        [JSON.stringify(EMPTY_STATE)]
    );

    const users = await pool.query('SELECT COUNT(*)::int AS count FROM app_users');
    if (users.rows[0].count === 0) {
        const username = typeof process.env.ADMIN_USERNAME === 'string' ? process.env.ADMIN_USERNAME.trim().toLowerCase() : '';
        const password = process.env.ADMIN_PASSWORD || '';
        const name = process.env.ADMIN_NAME || 'Quản trị hệ thống';
        assert(/^[a-z0-9._-]{3,40}$/.test(username), 500, 'Cần cấu hình ADMIN_USERNAME hợp lệ trước khi tạo tài khoản quản trị.');
        assert(password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 72, 500, 'ADMIN_PASSWORD phải có ít nhất 12 ký tự và tối đa 72 byte.');
        const passwordHash = await bcrypt.hash(password, 12);
        await pool.query(
            'INSERT INTO app_users (id, name, username, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
            [randomUUID(), name, username, passwordHash, 'admin']
        );
        console.log(`Created initial administrator account "${username}".`);
    }
}

async function closeDatabase() {
    await pool.end();
}

async function startServer() {
    await initializeDatabase();
    const app = createApp();
    const port = Number(process.env.PORT) || 3000;
    const server = app.listen(port, '0.0.0.0', () => {
        console.log(`Ink report app listening on port ${port}.`);
    });

    const shutdown = () => {
        server.close(() => pool.end().then(() => process.exit(0)));
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
    return server;
}

if (require.main === module) {
    startServer().catch((error) => {
        console.error('Server startup failed:', error);
        process.exitCode = 1;
    });
}

module.exports = {
    authorizeStateChange,
    createApp,
    initializeDatabase,
    closeDatabase,
    publicUser,
    startServer,
    validateState,
    validateUserInput
};

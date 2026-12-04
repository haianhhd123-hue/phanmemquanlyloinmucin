'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const projectRoot = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(projectRoot, '.env') });

const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const { closeDatabase, initializeDatabase, validateState } = require('../server');

const backupPath = path.resolve(
    process.argv[2] || path.join(projectRoot, 'local-data', 'recovered-state-2026-12-03.json')
);
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});
const validRoles = new Set(['admin', 'tech', 'qc', 'leader']);

async function restoreRecoveredState() {
    let client;
    let transactionStarted = false;

    try {
        const backup = JSON.parse(await fs.readFile(backupPath, 'utf8'));
        const state = backup && backup.state;
        const legacyUsers = backup && Array.isArray(backup.legacyUsers) ? backup.legacyUsers : [];
        validateState(state);

        await initializeDatabase();
        client = await pool.connect();
        await client.query('BEGIN');
        transactionStarted = true;

        const stateResult = await client.query('SELECT revision, payload FROM app_state WHERE id = 1 FOR UPDATE');
        const currentPayload = stateResult.rows[0].payload;
        if (Object.values(currentPayload).some((value) => Array.isArray(value) && value.length > 0)) {
            throw new Error('Dữ liệu hiện tại không trống; từ chối ghi đè.');
        }

        const existingUsersResult = await client.query('SELECT id, username, role FROM app_users FOR UPDATE');
        const existingUsers = existingUsersResult.rows;
        if (existingUsers.length !== 1 || existingUsers[0].role !== 'admin') {
            throw new Error('Chỉ khôi phục được vào database mới có đúng một tài khoản quản trị.');
        }

        const adminUsername = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
        const admin = existingUsers.find((user) => user.username === adminUsername && user.role === 'admin');
        if (!admin) throw new Error('Không tìm thấy tài khoản quản trị được cấu hình trong .env.');

        const usersByUsername = new Map(existingUsers.map((user) => [user.username, user]));
        const usersById = new Set(existingUsers.map((user) => user.id));
        const legacyIdMap = new Map();

        for (const user of legacyUsers) {
            if (!user || typeof user.id !== 'string' || typeof user.name !== 'string' || typeof user.username !== 'string') {
                throw new Error('Tài khoản cũ trong bản sao lưu không hợp lệ.');
            }

            const username = user.username.trim().toLowerCase();
            const role = Array.isArray(user.roles) ? user.roles[0] : '';
            const normalizedRole = role === 'staff' ? 'tech' : role;
            if (!/^[a-z0-9._-]{3,40}$/.test(username) || !validRoles.has(normalizedRole)) {
                throw new Error('Tên đăng nhập hoặc vai trò của tài khoản cũ không hợp lệ.');
            }

            const existing = usersByUsername.get(username);
            if (existing) {
                if (existing.id !== admin.id || normalizedRole !== 'admin') {
                    throw new Error('Tên đăng nhập cũ bị trùng với tài khoản hiện có.');
                }
                legacyIdMap.set(user.id, admin.id);
                continue;
            }
            if (usersById.has(user.id)) throw new Error('Mã tài khoản cũ bị trùng.');

            const temporaryPassword = crypto.randomBytes(32).toString('base64url');
            const passwordHash = await bcrypt.hash(temporaryPassword, 12);
            await client.query(
                'INSERT INTO app_users (id, name, username, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
                [user.id, user.name.trim(), username, passwordHash, normalizedRole]
            );
            usersByUsername.set(username, { id: user.id, username, role: normalizedRole });
            usersById.add(user.id);
            legacyIdMap.set(user.id, user.id);
        }

        state.notifications = state.notifications.map((notification) => ({
            ...notification,
            userId: legacyIdMap.get(notification.userId) || notification.userId
        }));
        validateState(state);

        await client.query(
            'UPDATE app_state SET payload = $1::jsonb, revision = revision + 1, updated_at = NOW() WHERE id = 1',
            [JSON.stringify(state)]
        );
        await client.query('COMMIT');
        transactionStarted = false;

        const recordCounts = Object.fromEntries(
            Object.entries(state).map(([name, records]) => [name, records.length])
        );
        console.log('Khôi phục dữ liệu thành công:', JSON.stringify({
            records: recordCounts,
            legacyAccounts: legacyUsers.length,
            legacyPasswordsReset: true
        }));
    } catch (error) {
        if (transactionStarted && client) await client.query('ROLLBACK');
        throw error;
    } finally {
        if (client) client.release();
        await pool.end();
        await closeDatabase();
    }
}

restoreRecoveredState().catch((error) => {
    console.error('Không thể khôi phục dữ liệu:', error);
    process.exitCode = 1;
});

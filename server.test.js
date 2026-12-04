'use strict';

process.env.SESSION_SECRET = 'test-secret-with-more-than-thirty-two-characters';

const assert = require('node:assert/strict');
const test = require('node:test');
const { authorizeStateChange, publicUser, validateState, validateUserInput } = require('./server');

const emptyState = () => ({
    factoryLots: [],
    inkUsage: [],
    warrantyLots: [],
    evaluations: [],
    notifications: []
});

test('QC can confirm a factory lot as the signed-in user', () => {
    const previous = emptyState();
    previous.factoryLots.push({ id: 'lot-1', qcConfirmed: false, qcBy: '', order: 'order-1' });
    const next = structuredClone(previous);
    next.factoryLots[0].qcConfirmed = true;
    next.factoryLots[0].qcBy = 'Mai';

    assert.doesNotThrow(() => authorizeStateChange('qc', { id: 'qc-1', name: 'Mai' }, previous, next));
});

test('QC cannot edit production data while confirming', () => {
    const previous = emptyState();
    previous.factoryLots.push({ id: 'lot-1', qcConfirmed: false, qcBy: '', order: 'order-1' });
    const next = structuredClone(previous);
    next.factoryLots[0].qcConfirmed = true;
    next.factoryLots[0].qcBy = 'Mai';
    next.factoryLots[0].order = 'changed-order';

    assert.throws(
        () => authorizeStateChange('qc', { id: 'qc-1', name: 'Mai' }, previous, next),
        { status: 403 }
    );
});

test('leader may confirm ink usage but cannot edit its amounts', () => {
    const previous = emptyState();
    previous.inkUsage.push({ id: 'ink-1', leaderConfirmed: false, leaderBy: '', usedStock: 10 });
    const next = structuredClone(previous);
    next.inkUsage[0].leaderConfirmed = true;
    next.inkUsage[0].leaderBy = 'Hung';
    next.inkUsage[0].usedStock = 11;

    assert.throws(
        () => authorizeStateChange('leader', { id: 'leader-1', name: 'Hung' }, previous, next),
        { status: 403 }
    );
});

test('state payload must contain only known arrays and unique record IDs', () => {
    assert.throws(() => validateState({ ...emptyState(), users: [] }), { status: 400 });
    const duplicateIds = emptyState();
    duplicateIds.factoryLots = [{ id: 'same' }, { id: 'same' }];
    assert.throws(() => validateState(duplicateIds), { status: 400 });
});

test('public user data never includes the stored password hash', () => {
    const user = publicUser({
        id: 'user-1',
        name: 'Admin',
        username: 'admin',
        role: 'admin',
        password_hash: 'secret-hash'
    });

    assert.deepEqual(user, { id: 'user-1', name: 'Admin', username: 'admin', roles: ['admin'] });
});

test('new accounts reject weak passwords', () => {
    assert.throws(
        () => validateUserInput({
            id: 'user-2',
            name: 'Test User',
            username: 'testuser',
            password: 'short',
            roles: ['tech']
        }, true),
        { status: 400 }
    );
});

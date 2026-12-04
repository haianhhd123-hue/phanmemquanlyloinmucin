(function () {
    const STORAGE_KEY = 'ink-report-app-v1';
    const factories = ['Nhà máy 1', 'Nhà máy 2', 'Nhà máy 3', 'Nhà máy 6A', 'Nhà máy 6B', 'Nhà máy 7', 'Nhà máy 9'];
    const pages = {
        overview: { title: 'Tổng quan', icon: 'fa-chart-pie', description: 'Theo dõi lượng mực sử dụng theo nhà máy.' },
        factoryLots: { title: 'Theo dõi lô in nhà máy', icon: 'fa-industry', description: 'Ghi nhận lô in và xác nhận của QC, tổ trưởng.' },
        inkUsage: { title: 'Sử dụng mực in', icon: 'fa-fill-drip', description: 'Theo dõi lượng mực xuất dùng theo lô và nhà máy.' },
        warrantyLots: { title: 'Lô in bảo hành', icon: 'fa-shield-alt', description: 'Theo dõi lô in cần bảo hành và tiến độ xử lý.' },
        evaluations: { title: 'Đánh giá tình trạng lô in', icon: 'fa-clipboard-check', description: 'Ghi nhận chất lượng và tình trạng thực tế của lô.' },
        users: { title: 'Tài khoản và phân quyền', icon: 'fa-users-cog', description: 'Tạo tài khoản và cấp quyền xác nhận cho QC, tổ trưởng.' }
    };
    const today = new Date();
    const dateString = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    const daysAgo = (days) => {
        const date = new Date();
        date.setDate(date.getDate() - days);
        return dateString(date);
    };
    const demoData = {
        users: [
            { id: 'user-admin', name: 'Quản trị hệ thống', username: 'admin', password: 'admin123', roles: ['admin'] },
            { id: 'user-qc', name: 'Nguyễn Thị Mai', username: 'qc', password: 'qc123456', roles: ['qc'] },
            { id: 'user-leader', name: 'Trần Văn Hùng', username: 'totruong', password: 'tt123456', roles: ['leader'] },
            { id: 'user-worker', name: 'Công nghệ sản xuất', username: 'congnghe', password: 'cn123456', roles: ['tech'] }
        ],
        factoryLots: [
            { id: 'lot-1001', date: daysAgo(0), factory: factories[0], machine: 'M-01', order: 'DH-1042', itemCode: 'MH-PE-3040', cylinderCode: 'TR-01, TR-02', quantity: 12000, cylinderChecked: true, maquetteChecked: true, qcConfirmed: false, qcBy: '', leaderConfirmed: false, leaderBy: '' },
            { id: 'lot-1002', date: daysAgo(1), factory: factories[1], machine: 'M-02', order: 'DH-1038', itemCode: 'MH-MC-25', cylinderCode: 'TR-08', quantity: 8500, cylinderChecked: true, maquetteChecked: true, qcConfirmed: true, qcBy: 'Nguyễn Thị Mai', leaderConfirmed: true, leaderBy: 'Trần Văn Hùng' }
        ],
        warrantyLots: [
            { id: 'warranty-1001', date: daysAgo(1), sentDate: daysAgo(1), factory: factories[0], lot: 'BH-2026-021', product: 'Túi PE 30x40', issue: 'Lệch màu so với mẫu', status: 'Đang xử lý' }
        ],
        evaluations: [
            { id: 'evaluation-1001', date: daysAgo(0), factory: factories[0], lot: 'IN-2026-1042', condition: 'Chờ đánh giá', note: 'Kiểm tra màu in đầu ca' }
        ],
        inkUsage: [
            { id: 'ink-1001', date: daysAgo(0), factory: factories[0], order: 'DH-1042', itemCode: 'MH-PE-3040', pantone: 'White', inkType: 'Mực nước', openingStock: 20, receivedStock: 5, usedStock: 18.5, closingStock: 6.5, remainingReason: 'Lượng còn trong thùng', leaderConfirmed: false, leaderBy: '' },
            { id: 'ink-1002', date: daysAgo(1), factory: factories[1], order: 'DH-1038', itemCode: 'MH-MC-25', pantone: 'Blue 286 C', inkType: 'Mực dung môi', openingStock: 12, receivedStock: 4, usedStock: 12, closingStock: 4, remainingReason: 'Chờ ca sau', leaderConfirmed: false, leaderBy: '' },
            { id: 'ink-1003', date: daysAgo(6), factory: factories[2], order: 'DH-1021', itemCode: 'MH-1021', pantone: 'Red 032 C', inkType: 'Mực nước', openingStock: 10, receivedStock: 0, usedStock: 9.5, closingStock: 0.5, remainingReason: 'Lượng còn trong thùng', leaderConfirmed: true, leaderBy: 'Trần Văn Hùng' },
            { id: 'ink-1004', date: daysAgo(12), factory: factories[0], order: 'DH-0988', itemCode: 'MH-0988', pantone: 'Black C', inkType: 'Mực dung môi', openingStock: 25, receivedStock: 0, usedStock: 22, closingStock: 3, remainingReason: 'Lượng còn trong thùng', leaderConfirmed: true, leaderBy: 'Trần Văn Hùng' }
        ]
    };
    const loadData = () => {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
            return saved && saved.users ? { ...demoData, ...saved, users: saved.users } : demoData;
        } catch (error) {
            return demoData;
        }
    };

    let data = loadData();
    let currentUserId = window.InkReportAuth.userId;
    const signedInUser = data.users.find((user) => user.id === currentUserId) || data.users[0];
    let currentPage = signedInUser.roles.includes('qc') ? 'factoryLots' : 'overview';
    let dateFrom = dateString(new Date(today.getFullYear(), today.getMonth(), 1));
    let dateTo = dateString(today);
    let selectedFactory = 'all';
    let showForm = false;
    let editingRecordId = null;
    let editingUserId = null;
    let showNotifications = false;
    let focusRecordId = null;
    const wrapper = document.getElementById('wrapper');

    const oldFactoryNames = {
        'Nhà máy Bình Dương': factories[0],
        'Nhà máy Đồng Nai': factories[1],
        'Nhà máy Long An': factories[2]
    };
    ['factoryLots', 'warrantyLots', 'evaluations', 'inkUsage'].forEach((listName) => {
        (data[listName] || []).forEach((record) => {
            if (oldFactoryNames[record.factory]) record.factory = oldFactoryNames[record.factory];
        });
    });
    data.users.forEach((user) => {
        if (user.id === 'user-admin') user.roles = ['admin'];
        if (user.roles.includes('staff')) user.roles = user.roles.map((role) => role === 'staff' ? 'tech' : role);
    });
    data.factoryLots.forEach((record) => {
        record.order = record.order || record.lot || '';
        record.itemCode = record.itemCode || record.product || '';
        record.machine = record.machine || '';
        record.cylinderCode = record.cylinderCode || '';
        record.cylinderChecked = Boolean(record.cylinderChecked);
        record.maquetteChecked = Boolean(record.maquetteChecked);
    });
    data.inkUsage.forEach((record) => {
        record.pantone = record.pantone || record.ink || '';
        record.inkType = record.inkType || 'Mực nước';
        record.openingStock = Number(record.openingStock || 0);
        record.receivedStock = Number(record.receivedStock || 0);
        record.usedStock = Number(record.usedStock == null ? record.quantity || 0 : record.usedStock);
        record.closingStock = Number(record.closingStock || 0);
        record.remainingReason = record.remainingReason || '';
        delete record.qcConfirmed;
        delete record.qcBy;
    });
    data.evaluations.forEach((record) => {
        record.nameCode = record.nameCode || record.lot || '';
        record.machine = record.machine || '';
        record.targetColor = record.targetColor || '';
        record.cylinderCode = record.cylinderCode || '';
        record.quantity = Number(record.quantity || 0);
        record.unit = record.unit || 'cái';
        record.evaluationPercent = Number(record.evaluationPercent || 0);
    });
    data.notifications = data.notifications || [];

    const escapeHtml = (value) => String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const currentUser = () => data.users.find((user) => user.id === currentUserId) || data.users[0];
    const hasRole = (role) => Boolean(currentUser() && currentUser().roles.includes(role));
    const canManageData = () => hasRole('admin') || hasRole('tech');
    const canManagePage = (key) => canManageData() && ['factoryLots', 'inkUsage', 'warrantyLots', 'evaluations'].includes(key);
    const canAccessPage = (key) => {
        if (hasRole('qc')) return key === 'factoryLots';
        if (hasRole('leader')) return ['overview', 'factoryLots', 'inkUsage'].includes(key);
        if (key === 'users') return hasRole('admin');
        return hasRole('admin') || hasRole('tech');
    };
    const saveData = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    const formatDate = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : '-';
    const formatNumber = (value) => Number(value || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
    const factoryOptions = (selected) => factories.map((factory) => `<option ${selected === factory ? 'selected' : ''}>${escapeHtml(factory)}</option>`).join('');
    const roleLabel = (role) => ({ admin: 'Quản trị', tech: 'Công nghệ', qc: 'QC', leader: 'Tổ trưởng' }[role] || role);
    const rolePermission = (role) => ({ admin: 'Thêm/sửa, quản lý tài khoản', tech: 'Thêm/sửa dữ liệu', qc: 'Chỉ xác nhận QC', leader: 'Chỉ xác nhận tổ trưởng' }[role] || '-');

    function renderShell() {
        const page = pages[currentPage];
        const user = currentUser();
        const userNotifications = data.notifications.filter((notification) => notification.userId === currentUserId);
        const unreadNotifications = userNotifications.filter((notification) => !notification.read).length;
        wrapper.innerHTML = `
            <div class="app-shell">
                <aside class="app-sidebar">
                    <div class="app-brand"><span class="app-brand-mark"><i class="fas fa-industry"></i></span><span>Báo cáo Lô in,<br>mực in</span></div>
                    <div class="app-nav-label">Quản lý sản xuất</div>
                    <nav class="app-nav" aria-label="Điều hướng chính">
                        ${Object.keys(pages).filter(canAccessPage).map((key) => `
                            <button type="button" class="${currentPage === key ? 'active' : ''}" data-page="${key}">
                                <i class="fas ${pages[key].icon} fa-fw"></i><span>${pages[key].title}</span>
                            </button>`).join('')}
                    </nav>
                    <div class="app-note">Công nghệ: thêm/sửa dữ liệu · QC, Tổ trưởng: xác nhận.</div>
                </aside>
                <main class="app-main">
                    <header class="app-topbar">
                        <div><h1>Báo cáo Lô in, mực in</h1><small>${page.title}</small></div>
                        <div class="app-user-tools">
                            <div class="app-notification-wrap">
                                <button type="button" class="btn btn-light app-notification-button" data-action="toggle-notifications" aria-label="Thông báo">
                                    <i class="fas fa-bell"></i>${unreadNotifications ? `<span class="badge badge-danger">${unreadNotifications}</span>` : ''}
                                </button>
                                ${showNotifications ? `<div class="app-notification-menu"><strong>Thông báo xác nhận</strong>${userNotifications.length ? userNotifications.slice().reverse().map((notification) => `<button type="button" class="app-notification-item" data-open-notification="${escapeHtml(notification.id)}"><span>${escapeHtml(notification.message)}</span><small>${notification.read ? 'Đã xem' : 'Mới'}</small></button>`).join('') : '<p>Chưa có thông báo.</p>'}</div>` : ''}
                            </div>
                            <span class="app-user-label small text-muted">${escapeHtml(user.name)} · ${user.roles.map(roleLabel).join(', ')}</span>
                            <button type="button" class="btn btn-light btn-sm" data-action="logout" aria-label="Đăng xuất" title="Đăng xuất"><i class="fas fa-sign-out-alt"></i></button>
                        </div>
                    </header>
                    <div class="app-content" id="page-content">
                        <div class="app-page-title"><div><h2>${page.title}</h2><p>${page.description}</p></div>
                            ${canManagePage(currentPage) ? '<button type="button" class="btn btn-success" data-action="toggle-form"><i class="fas fa-plus mr-1"></i>Thêm dữ liệu</button>' : ''}
                            ${currentPage === 'users' ? '<button type="button" class="btn btn-success" data-action="toggle-form"><i class="fas fa-user-plus mr-1"></i>Tạo tài khoản</button>' : ''}
                        </div>
                        ${renderPage()}
                    </div>
                </main>
            </div>`;
    }

    function renderPage() {
        if (currentPage === 'overview') return renderOverview();
        if (currentPage === 'users') return renderUsers();
        return `${renderForm()}${renderTable()}`;
    }

    function activeRange() {
        return { start: dateFrom, end: dateTo };
    }

    function renderOverview() {
        const range = activeRange();
        const usage = data.inkUsage.filter((item) => item.date >= range.start && item.date <= range.end && (selectedFactory === 'all' || item.factory === selectedFactory));
        const totalInk = usage.reduce((sum, item) => sum + Number(item.usedStock == null ? item.quantity || 0 : item.usedStock), 0);
        const factoryTotals = factories.map((factory) => ({
            factory,
            amount: usage.filter((item) => item.factory === factory).reduce((sum, item) => sum + Number(item.usedStock == null ? item.quantity || 0 : item.usedStock), 0)
        }));
        const maxAmount = Math.max(1, ...factoryTotals.map((item) => item.amount));
        const pendingQc = data.factoryLots.filter((item) => !item.qcConfirmed).length;
        const pendingLeader = data.factoryLots.filter((item) => !item.leaderConfirmed).length + data.inkUsage.filter((item) => !item.leaderConfirmed).length;
        return `
            <section class="app-panel"><div class="app-panel-body"><div class="app-filter-row">
                <div><label for="date-from">Từ ngày</label><input id="date-from" type="date" class="form-control" value="${dateFrom}" max="${dateTo}"></div>
                <div><label for="date-to">Đến ngày</label><input id="date-to" type="date" class="form-control" value="${dateTo}" min="${dateFrom}"></div>
                <div><label for="factory-filter">Nhà máy</label><select id="factory-filter" class="form-control"><option value="all" ${selectedFactory === 'all' ? 'selected' : ''}>Tất cả nhà máy</option>${factoryOptions(selectedFactory)}</select></div>
            </div></div></section>
            <div class="row mb-1">
                <div class="col-md-3 mb-3"><div class="app-stat"><div class="app-stat-label">TỔNG MỰC ĐÃ SỬ DỤNG</div><div class="app-stat-value">${formatNumber(totalInk)} <small>kg</small></div></div></div>
                <div class="col-md-3 mb-3"><div class="app-stat"><div class="app-stat-label">NHÀ MÁY CÓ PHÁT SINH</div><div class="app-stat-value">${factoryTotals.filter((item) => item.amount > 0).length} <small>/ ${factories.length}</small></div></div></div>
                <div class="col-md-3 mb-3"><div class="app-stat"><div class="app-stat-label">CHỜ QC XÁC NHẬN</div><div class="app-stat-value">${pendingQc} <small>lô nhà máy</small></div></div></div>
                <div class="col-md-3 mb-3"><div class="app-stat"><div class="app-stat-label">CHỜ TỔ TRƯỞNG XÁC NHẬN</div><div class="app-stat-value">${pendingLeader} <small>phiếu</small></div></div></div>
            </div>
            <section class="app-panel"><div class="app-panel-header"><h3>Lượng mực sử dụng theo nhà máy</h3><span class="small text-muted">${formatDate(range.start)} - ${formatDate(range.end)} · kg</span></div>
                <div class="app-panel-body"><div class="app-chart-row">${factoryTotals.map((item) => `<div class="app-chart-column"><span class="app-chart-value">${formatNumber(item.amount)} kg</span><div class="app-chart-bar" style="height:${Math.max(3, item.amount / maxAmount * 130)}px"></div><span class="app-chart-label" title="${escapeHtml(item.factory)}">${escapeHtml(item.factory.replace('Nhà máy ', ''))}</span></div>`).join('')}</div></div>
            </section>
            <section class="app-panel"><div class="app-panel-header"><h3>Chi tiết sử dụng mực</h3><span class="small text-muted">${usage.length} phiếu</span></div>
                <div class="app-table-wrap"><table class="table app-table"><thead><tr><th>Ngày</th><th>Nhà máy</th><th>Đơn hàng</th><th>Mã hàng</th><th>Pantone</th><th>Loại mực</th><th class="text-right">Sử dụng</th></tr></thead><tbody>
                    ${usage.length ? usage.slice().sort((a, b) => b.date.localeCompare(a.date)).map((item) => `<tr><td>${formatDate(item.date)}</td><td>${escapeHtml(item.factory)}</td><td>${escapeHtml(item.order)}</td><td>${escapeHtml(item.itemCode)}</td><td>${escapeHtml(item.pantone)}</td><td>${escapeHtml(item.inkType)}</td><td class="text-right">${formatNumber(item.usedStock == null ? item.quantity : item.usedStock)} kg</td></tr>`).join('') : '<tr><td class="app-empty" colspan="7">Chưa có dữ liệu sử dụng mực trong kỳ này.</td></tr>'}
                </tbody></table></div>
            </section>`;
    }

    function renderForm() {
        if (!showForm) return '';
        if (currentPage === 'users' && !hasRole('admin')) return '';
        if (currentPage !== 'users' && !canManagePage(currentPage)) return '';
        if (currentPage === 'users') {
            const user = data.users.find((item) => item.id === editingUserId) || {};
            return `
            <section class="app-panel app-form-panel"><div class="app-panel-header"><h3>${editingUserId ? 'Sửa tài khoản' : 'Tạo tài khoản và cấp quyền'}</h3><button class="btn btn-sm btn-light" type="button" data-action="toggle-form" aria-label="Đóng"><i class="fas fa-times"></i></button></div>
                <div class="app-panel-body"><form id="record-form"><div class="app-form-grid">
                    <div class="form-group"><label for="user-name">Họ và tên</label><input id="user-name" name="name" value="${escapeHtml(user.name || '')}" class="form-control" required></div>
                    <div class="form-group"><label for="user-username">Tên đăng nhập</label><input id="user-username" name="username" value="${escapeHtml(user.username || '')}" class="form-control" autocomplete="off" required></div>
                    <div class="form-group"><label for="user-password">${editingUserId ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu'}</label><input id="user-password" name="password" type="password" class="form-control" autocomplete="new-password" ${editingUserId ? '' : 'required'}></div>
                    <div class="form-group"><label for="user-role">Vai trò</label><select id="user-role" name="role" class="form-control" required><option value="">Chọn vai trò</option><option value="tech" ${user.roles && user.roles.includes('tech') ? 'selected' : ''}>Công nghệ: thêm/sửa dữ liệu</option><option value="qc" ${user.roles && user.roles.includes('qc') ? 'selected' : ''}>QC: chỉ xác nhận</option><option value="leader" ${user.roles && user.roles.includes('leader') ? 'selected' : ''}>Tổ trưởng: chỉ xác nhận</option><option value="admin" ${user.roles && user.roles.includes('admin') ? 'selected' : ''}>Quản trị viên</option></select></div>
                    <div><button class="btn btn-success" type="submit">${editingUserId ? 'Lưu thay đổi' : 'Tạo tài khoản'}</button></div>
                </div></form></div>
            </section>`;
        }
        const record = data[currentPage].find((item) => item.id === editingRecordId) || {};
        const value = (name, fallback) => escapeHtml(record[name] == null ? fallback : record[name]);
        const selected = (name, option) => record[name] === option ? 'selected' : '';
        const common = `<div class="form-group"><label for="record-date">Ngày</label><input id="record-date" name="date" type="date" class="form-control" value="${value('date', dateString(today))}" required></div>
            <div class="form-group"><label for="record-factory">Nhà máy</label><select id="record-factory" name="factory" class="form-control" required>${factoryOptions(record.factory || factories[0])}</select></div>`;
        let fields = common;
        if (currentPage === 'factoryLots') fields += `
            <div class="form-group"><label for="record-machine">Số máy</label><input id="record-machine" name="machine" value="${value('machine', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-order">Đơn hàng</label><input id="record-order" name="order" value="${value('order', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-item-code">Mã hàng</label><input id="record-item-code" name="itemCode" value="${value('itemCode', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-cylinder">Số mã trục</label><input id="record-cylinder" name="cylinderCode" value="${value('cylinderCode', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-quantity">Số lượng</label><input id="record-quantity" name="quantity" type="number" min="0" value="${value('quantity', '')}" class="form-control" required></div>
            <label class="app-check"><input type="checkbox" name="cylinderChecked" ${record.cylinderChecked ? 'checked' : ''}><span>Đúng mã trục</span></label>
            <label class="app-check"><input type="checkbox" name="maquetteChecked" ${record.maquetteChecked ? 'checked' : ''}><span>Đúng maquette</span></label>`;
        if (currentPage === 'warrantyLots') fields += `
            <div class="form-group"><label for="record-lot">Mã lô bảo hành</label><input id="record-lot" name="lot" value="${value('lot', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-product">Sản phẩm</label><input id="record-product" name="product" value="${value('product', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-sent-date">Ngày đưa đi bảo hành</label><input id="record-sent-date" name="sentDate" type="date" value="${value('sentDate', dateString(today))}" class="form-control" required></div>
            <div class="form-group"><label for="record-issue">Nội dung bảo hành</label><input id="record-issue" name="issue" value="${value('issue', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-status">Trạng thái</label><select id="record-status" name="status" class="form-control"><option ${selected('status', 'Tiếp nhận')}>Tiếp nhận</option><option ${selected('status', 'Đang xử lý')}>Đang xử lý</option><option ${selected('status', 'Hoàn tất')}>Hoàn tất</option></select></div>`;
        if (currentPage === 'evaluations') fields += `
            <div class="form-group"><label for="record-name-code">Tên mã</label><input id="record-name-code" name="nameCode" value="${value('nameCode', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-machine">Số máy in</label><input id="record-machine" name="machine" value="${value('machine', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-target-color">Màu mẫu cần đạt</label><input id="record-target-color" name="targetColor" value="${value('targetColor', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-cylinder">Mã trục</label><input id="record-cylinder" name="cylinderCode" value="${value('cylinderCode', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-quantity">Số lượng</label><input id="record-quantity" name="quantity" type="number" min="0" value="${value('quantity', '0')}" class="form-control" required></div>
            <div class="form-group"><label for="record-unit">Đơn vị</label><input id="record-unit" name="unit" value="${value('unit', 'cái')}" class="form-control" required></div>
            <div class="form-group"><label for="record-evaluation-percent">Công nhân đánh giá (%)</label><input id="record-evaluation-percent" name="evaluationPercent" type="number" min="0" max="100" step="0.1" value="${value('evaluationPercent', '0')}" class="form-control" required></div>`;
        if (currentPage === 'inkUsage') fields += `
            <div class="form-group"><label for="record-order">Đơn hàng</label><input id="record-order" name="order" value="${value('order', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-item-code">Mã hàng</label><input id="record-item-code" name="itemCode" value="${value('itemCode', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-pantone">Pantone</label><input id="record-pantone" name="pantone" value="${value('pantone', '')}" class="form-control" required></div>
            <div class="form-group"><label for="record-ink-type">Loại mực</label><select id="record-ink-type" name="inkType" class="form-control"><option ${selected('inkType', 'Mực nước')}>Mực nước</option><option ${selected('inkType', 'Mực dung môi')}>Mực dung môi</option></select></div>
            <div class="form-group"><label for="record-opening">Tồn đầu ca (kg)</label><input id="record-opening" name="openingStock" type="number" min="0" step="0.1" value="${value('openingStock', '0')}" class="form-control" required></div>
            <div class="form-group"><label for="record-received">Nhập trong ca (kg)</label><input id="record-received" name="receivedStock" type="number" min="0" step="0.1" value="${value('receivedStock', '0')}" class="form-control" required></div>
            <div class="form-group"><label for="record-used">Sử dụng trong ca (kg)</label><input id="record-used" name="usedStock" type="number" min="0" step="0.1" value="${value('usedStock', '0')}" class="form-control" required></div>
            <div class="form-group"><label for="record-closing">Tồn cuối ca (kg)</label><input id="record-closing" name="closingStock" type="number" min="0" step="0.1" value="${value('closingStock', '0')}" class="form-control" required></div>
            <div class="form-group"><label for="record-reason">Nguyên nhân tồn mực</label><input id="record-reason" name="remainingReason" value="${value('remainingReason', '')}" class="form-control"></div>`;
        return `<section class="app-panel app-form-panel"><div class="app-panel-header"><h3>${editingRecordId ? 'Sửa' : 'Nhập'} ${pages[currentPage].title.toLowerCase()}</h3><button class="btn btn-sm btn-light" type="button" data-action="toggle-form" aria-label="Đóng"><i class="fas fa-times"></i></button></div>
            <div class="app-panel-body"><form id="record-form"><div class="app-form-grid">${fields}<div><button class="btn btn-success" type="submit"><i class="fas fa-save mr-1"></i>${editingRecordId ? 'Cập nhật' : 'Lưu dữ liệu'}</button></div></div></form></div></section>`;
    }

    function confirmationCell(record, role) {
        const isQc = role === 'qc';
        const confirmed = isQc ? record.qcConfirmed : record.leaderConfirmed;
        const by = isQc ? record.qcBy : record.leaderBy;
        const label = isQc ? 'QC' : 'Tổ trưởng';
        if (confirmed) return `<span class="app-status app-status-ok" title="${escapeHtml(by)}">Đã xác nhận</span>`;
        if (hasRole(role)) return `<button type="button" class="btn btn-sm btn-outline-success" data-confirm="${record.id}" data-role="${role}">Xác nhận</button>`;
        return `<span class="app-status app-status-wait">Chờ ${label}</span>`;
    }

    function renderTable() {
        const config = {
            factoryLots: { data: data.factoryLots, headings: ['Ngày', 'Nhà máy', 'Số máy', 'Đơn hàng', 'Mã hàng', 'Số mã trục', 'Số lượng', 'Kiểm tra', 'QC', 'Tổ trưởng'], cells: (item) => [formatDate(item.date), escapeHtml(item.factory), escapeHtml(item.machine), escapeHtml(item.order), escapeHtml(item.itemCode), escapeHtml(item.cylinderCode), formatNumber(item.quantity), `${item.cylinderChecked ? 'Đúng mã trục' : 'Chưa kiểm tra mã trục'} · ${item.maquetteChecked ? 'Đúng maquette' : 'Chưa kiểm tra maquette'}`, confirmationCell(item, 'qc'), confirmationCell(item, 'leader')] },
            warrantyLots: { data: data.warrantyLots, headings: ['Ngày ghi nhận', 'Ngày đưa đi bảo hành', 'Nhà máy', 'Mã lô bảo hành', 'Sản phẩm', 'Nội dung', 'Trạng thái'], cells: (item) => [formatDate(item.date), formatDate(item.sentDate), escapeHtml(item.factory), escapeHtml(item.lot), escapeHtml(item.product), escapeHtml(item.issue), `<span class="app-status ${item.status === 'Hoàn tất' ? 'app-status-ok' : 'app-status-wait'}">${escapeHtml(item.status)}</span>`] },
            evaluations: { data: data.evaluations, headings: ['Ngày', 'Nhà máy', 'Tên mã', 'Số máy in', 'Màu mẫu cần đạt', 'Mã trục', 'Số lượng', 'Đơn vị', 'Công nhân đánh giá (%)'], cells: (item) => [formatDate(item.date), escapeHtml(item.factory), escapeHtml(item.nameCode), escapeHtml(item.machine), escapeHtml(item.targetColor), escapeHtml(item.cylinderCode), formatNumber(item.quantity), escapeHtml(item.unit), `${formatNumber(item.evaluationPercent)}%`] },
            inkUsage: { data: data.inkUsage, headings: ['Ngày', 'Nhà máy', 'Đơn hàng', 'Mã hàng', 'Pantone', 'Loại mực', 'Tồn đầu ca', 'Nhập trong ca', 'Sử dụng', 'Tồn cuối ca', 'Nguyên nhân tồn', 'Tổ trưởng'], cells: (item) => [formatDate(item.date), escapeHtml(item.factory), escapeHtml(item.order), escapeHtml(item.itemCode), escapeHtml(item.pantone), escapeHtml(item.inkType), `${formatNumber(item.openingStock)} kg`, `${formatNumber(item.receivedStock)} kg`, `${formatNumber(item.usedStock == null ? item.quantity : item.usedStock)} kg`, `${formatNumber(item.closingStock)} kg`, escapeHtml(item.remainingReason || '-'), confirmationCell(item, 'leader')] }
        }[currentPage];
        if (!config) return '';
        const headings = canManagePage(currentPage) ? [...config.headings, 'Thao tác'] : config.headings;
        return `<section class="app-panel"><div class="app-panel-header"><h3>Danh sách dữ liệu</h3><span class="small text-muted">${config.data.length} bản ghi</span></div>
            <div class="app-table-wrap"><table class="table app-table"><thead><tr>${headings.map((heading) => `<th>${heading}</th>`).join('')}</tr></thead><tbody>
            ${config.data.length ? config.data.slice().sort((a, b) => b.date.localeCompare(a.date)).map((item) => `<tr data-record-row="${escapeHtml(item.id)}">${config.cells(item).map((cell) => `<td>${cell}</td>`).join('')}${canManagePage(currentPage) ? `<td><button type="button" class="btn btn-sm btn-outline-secondary" data-edit-record="${escapeHtml(item.id)}"><i class="fas fa-edit mr-1"></i>Sửa</button></td>` : ''}</tr>`).join('') : `<tr><td class="app-empty" colspan="${headings.length}">Chưa có dữ liệu.</td></tr>`}
            </tbody></table></div></section>`;
    }

    function renderUsers() {
        if (!hasRole('admin')) return '<div class="app-note">Bạn không có quyền quản trị tài khoản.</div>';
        return `${renderForm()}<section class="app-panel"><div class="app-panel-header"><h3>Tài khoản và quyền xác nhận</h3><span class="small text-muted">${data.users.length} tài khoản</span></div>
            <div class="app-table-wrap"><table class="table app-table"><thead><tr><th>Họ và tên</th><th>Tên đăng nhập</th><th>Vai trò được cấp</th><th>Quyền thao tác</th><th></th></tr></thead><tbody>
                ${data.users.map((user) => `<tr><td>${escapeHtml(user.name)}${user.id === currentUserId ? ' <span class="app-status">Đang dùng</span>' : ''}</td><td>${escapeHtml(user.username || '-')}</td><td>${user.roles.map((role) => `<span class="app-status mr-1">${roleLabel(role)}</span>`).join('')}</td><td>${user.roles.map(rolePermission).join(' · ')}</td><td><div class="app-actions"><button type="button" class="btn btn-sm btn-outline-secondary" data-edit-user="${escapeHtml(user.id)}" aria-label="Sửa tài khoản ${escapeHtml(user.name)}"><i class="fas fa-edit"></i></button>${user.id !== 'user-admin' ? `<button type="button" class="btn btn-sm btn-outline-danger" data-delete-user="${escapeHtml(user.id)}" aria-label="Xóa tài khoản ${escapeHtml(user.name)}"><i class="fas fa-trash"></i></button>` : ''}</div></td></tr>`).join('')}
            </tbody></table></div></section>
            <div class="app-note">Tạo username và mật khẩu riêng cho từng user. Bản demo lưu tài khoản trên trình duyệt; triển khai thật cần backend xác thực.</div>`;
    }

    function notifyApprovers(page, record) {
        const roles = page === 'factoryLots' ? ['qc', 'leader'] : page === 'inkUsage' ? ['leader'] : [];
        const reference = record.lot || record.order || record.itemCode || 'Phiếu mới';
        roles.forEach((role) => {
            data.users.filter((user) => user.roles.includes(role)).forEach((user) => {
                data.notifications.push({
                    id: `notification-${Date.now()}-${user.id}-${record.id}`,
                    userId: user.id,
                    role,
                    page,
                    recordId: record.id,
                    message: `${reference} · ${record.factory} chờ ${role === 'qc' ? 'QC' : 'Tổ trưởng'} xác nhận`,
                    read: false
                });
            });
        });
    }

    function addRecord(form) {
        const values = Object.fromEntries(new FormData(form).entries());
        if (currentPage === 'users') {
            if (!hasRole('admin') || !values.role) return;
            const username = values.username.trim().toLowerCase();
            if (data.users.some((user) => user.username && user.username.toLowerCase() === username && user.id !== editingUserId)) {
                alert('Tên đăng nhập này đã được sử dụng.');
                return;
            }
            if (editingUserId) {
                const user = data.users.find((item) => item.id === editingUserId);
                if (!user) return;
                if (user.id === currentUserId && values.role !== 'admin') {
                    alert('Không thể tự hạ quyền của tài khoản đang đăng nhập.');
                    return;
                }
                user.name = values.name.trim();
                user.username = username;
                user.roles = [values.role];
                if (values.password) user.password = values.password;
            } else {
                data.users.push({ id: `user-${Date.now()}`, name: values.name.trim(), username, password: values.password, roles: [values.role] });
            }
        } else {
            if (!canManagePage(currentPage)) return;
            const record = { ...values };
            if (currentPage === 'factoryLots') {
                record.quantity = Number(values.quantity);
                record.lot = values.order;
                record.cylinderChecked = form.elements.cylinderChecked.checked;
                record.maquetteChecked = form.elements.maquetteChecked.checked;
                record.qcConfirmed = false;
                record.qcBy = '';
                record.leaderConfirmed = false;
                record.leaderBy = '';
            }
            if (currentPage === 'inkUsage') {
                ['openingStock', 'receivedStock', 'usedStock', 'closingStock'].forEach((field) => { record[field] = Number(values[field]); });
                record.leaderConfirmed = false;
                record.leaderBy = '';
                delete record.qcConfirmed;
                delete record.qcBy;
            }
            if (editingRecordId) {
                const recordIndex = data[currentPage].findIndex((item) => item.id === editingRecordId);
                if (recordIndex < 0) return;
                record.id = editingRecordId;
                data[currentPage][recordIndex] = { ...data[currentPage][recordIndex], ...record };
            } else {
                record.id = `${currentPage}-${Date.now()}`;
                data[currentPage].push(record);
            }
            if (currentPage === 'factoryLots' || currentPage === 'inkUsage') notifyApprovers(currentPage, record);
        }
        saveData();
        showForm = false;
        editingRecordId = null;
        editingUserId = null;
        renderShell();
    }

    wrapper.addEventListener('click', (event) => {
        const pageButton = event.target.closest('[data-page]');
        if (pageButton) {
            if (!canAccessPage(pageButton.dataset.page)) return;
            currentPage = pageButton.dataset.page;
            showForm = false;
            editingRecordId = null;
            editingUserId = null;
            renderShell();
            return;
        }
        if (event.target.closest('[data-action="logout"]')) {
            window.InkReportAuth.signOut();
            return;
        }
        const notificationToggle = event.target.closest('[data-action="toggle-notifications"]');
        if (notificationToggle) {
            showNotifications = !showNotifications;
            renderShell();
            return;
        }
        const notificationButton = event.target.closest('[data-open-notification]');
        if (notificationButton) {
            const notification = data.notifications.find((item) => item.id === notificationButton.dataset.openNotification && item.userId === currentUserId);
            if (!notification) return;
            notification.read = true;
            currentPage = notification.page;
            focusRecordId = notification.recordId;
            showNotifications = false;
            showForm = false;
            saveData();
            renderShell();
            setTimeout(() => {
                const row = Array.from(wrapper.querySelectorAll('[data-record-row]')).find((item) => item.dataset.recordRow === focusRecordId);
                if (row) {
                    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    row.classList.add('app-row-focus');
                }
                focusRecordId = null;
            }, 0);
            return;
        }
        const actionButton = event.target.closest('[data-action="toggle-form"]');
        if (actionButton) {
            if (currentPage === 'users' ? !hasRole('admin') : !canManagePage(currentPage)) return;
            showForm = !showForm;
            editingRecordId = null;
            editingUserId = null;
            renderShell();
            return;
        }
        const editUserButton = event.target.closest('[data-edit-user]');
        if (editUserButton && hasRole('admin')) {
            editingUserId = editUserButton.dataset.editUser;
            showForm = true;
            renderShell();
            return;
        }
        const editButton = event.target.closest('[data-edit-record]');
        if (editButton && canManagePage(currentPage)) {
            editingRecordId = editButton.dataset.editRecord;
            showForm = true;
            renderShell();
            return;
        }
        const confirmButton = event.target.closest('[data-confirm]');
        if (confirmButton) {
            const record = data[currentPage].find((item) => item.id === confirmButton.dataset.confirm);
            const role = confirmButton.dataset.role;
            if (!record || !['qc', 'leader'].includes(role) || !hasRole(role)) return;
            if (role === 'qc') {
                record.qcConfirmed = true;
                record.qcBy = currentUser().name;
            } else {
                record.leaderConfirmed = true;
                record.leaderBy = currentUser().name;
            }
            data.notifications.filter((item) => item.userId === currentUserId && item.recordId === record.id && item.role === role).forEach((item) => { item.read = true; });
            saveData();
            renderShell();
            return;
        }
        const deleteButton = event.target.closest('[data-delete-user]');
        if (deleteButton && hasRole('admin')) {
            data.users = data.users.filter((user) => user.id !== deleteButton.dataset.deleteUser);
            if (!data.users.some((user) => user.id === currentUserId)) currentUserId = data.users[0].id;
            saveData();
            renderShell();
        }
    });

    wrapper.addEventListener('change', (event) => {
        if (event.target.id === 'date-from') {
            dateFrom = event.target.value;
            if (dateFrom > dateTo) dateTo = dateFrom;
            renderShell();
        }
        if (event.target.id === 'date-to') {
            dateTo = event.target.value;
            if (dateTo < dateFrom) dateFrom = dateTo;
            renderShell();
        }
        if (event.target.id === 'factory-filter') {
            selectedFactory = event.target.value;
            renderShell();
        }
    });

    wrapper.addEventListener('submit', (event) => {
        if (event.target.id !== 'record-form') return;
        event.preventDefault();
        addRecord(event.target);
    });

    renderShell();
})();
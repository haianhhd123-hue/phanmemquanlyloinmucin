# Quản lý Lô in - mực in

Ứng dụng Node.js có đăng nhập, phân quyền và dữ liệu dùng chung trong PostgreSQL. Máy chủ phục vụ cả giao diện lẫn API trên cùng domain.

## Liên kết

GitHub Pages hiện tại: [https://haianhhd123-hue.github.io/phanmemquanlyloinmucin/](https://haianhhd123-hue.github.io/phanmemquanlyloinmucin/)

Link GitHub Pages chỉ lưu tài khoản và dữ liệu trong từng trình duyệt, không đồng bộ giữa người dùng. Bản dùng chung cần chạy trên Node.js và PostgreSQL; sau khi triển khai, mọi người dùng URL `onrender.com` của máy chủ thay cho link Pages.

## Chạy thử trên máy

Yêu cầu Node.js LTS và Docker Desktop.

1. Chạy `docker compose up -d database` để mở PostgreSQL.
2. Sao chép `.env.example` thành `.env`; đặt `ADMIN_USERNAME`, `ADMIN_PASSWORD` riêng biệt và tạo `SESSION_SECRET` bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Chạy `npm ci --omit=dev`, sau đó `npm start`.
4. Mở `http://localhost:3000/`.

Tài khoản quản trị đầu tiên được tạo từ `ADMIN_USERNAME`, `ADMIN_PASSWORD` và `ADMIN_NAME`. Không có mật khẩu mặc định trong mã nguồn. Sau khi đăng nhập, quản trị viên có thể tạo tài khoản Công nghệ, QC và Tổ trưởng.

Chạy kiểm tra bằng `npm test`.

## Triển khai cho người dùng ngoài mạng

1. Tạo project PostgreSQL miễn phí trên Neon, chọn vùng gần Singapore và sao chép connection string có SSL. Giữ URL này bí mật.
2. Đẩy mã nguồn lên repository GitHub.
3. Tạo Blueprint trong Render từ repository này. `render.yaml` tạo Node web service miễn phí; không tạo Render PostgreSQL vì gói PostgreSQL miễn phí hết hạn sau 30 ngày.
4. Nhập Neon connection string vào `DATABASE_URL` trên Render. Đặt `ADMIN_USERNAME` và `ADMIN_PASSWORD` mạnh (ít nhất 12 ký tự); `SESSION_SECRET` được Render tạo tự động.
5. Đợi deploy thành công, mở `/health` trên domain Render để kiểm tra, rồi chia sẻ cùng domain đó cho mọi người.

Gói Render miễn phí tự ngủ sau 15 phút không hoạt động và thường mất khoảng một phút để khởi động lại. Neon Free không hết hạn theo thời gian nhưng giới hạn 1 GB lưu trữ và 100 compute-hours mỗi project; compute tự tắt sau 5 phút không hoạt động. Chỉ dùng để thử nghiệm/nhóm nhỏ, không đảm bảo sẵn sàng liên tục. Xem [giới hạn Render Free](https://render.com/docs/free) và [giới hạn Neon Free](https://neon.com/pricing).

## Lưu ý dữ liệu

Dữ liệu và tài khoản cũ từng lưu trong `localStorage` không tự chuyển sang PostgreSQL. Sao lưu/export dữ liệu hiện có trước khi chuyển sang server. Sau khi triển khai, PostgreSQL là nguồn dữ liệu chung; admin cập nhật tài khoản hoặc bản ghi thì mọi người dùng sẽ nhận cùng dữ liệu khi tải lại.

Đã khôi phục được bản sao lưu trình duyệt ngày 3/12/2026 vào `local-data/recovered-state-2026-12-03.json`. Tệp này bị loại khỏi Git vì chứa dữ liệu sản xuất. Sau khi tạo database Neon trống, cấu hình `DATABASE_URL` cục bộ rồi chạy `npm run restore-data` để nhập các bản ghi và tài khoản cũ. Lệnh sẽ từ chối ghi đè database đã có dữ liệu. Mật khẩu cũ không được khôi phục; quản trị viên cần đặt lại mật khẩu các tài khoản sau khi nhập.

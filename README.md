# FormSnap Pro

> Extension trình duyệt (Chrome / Edge / Brave — Manifest V3) tự động điền biểu mẫu đa hồ sơ, nhận diện trường thông minh tiếng Anh & tiếng Việt, tương thích React/Vue và mã hóa dữ liệu cục bộ bằng **AES-256-GCM**.

## Tính năng chính
- **Multi-Profile:** Chuyển đổi nhanh giữa hồ sơ Cá nhân, Công ty, QA Test, Tuyển dụng...
- **Smart Field Matcher (EN + VI):** Tự động nhận diện `name`, `id`, `autocomplete`, `placeholder`, `aria-label` và `<label>` bằng cả tiếng Anh lẫn tiếng Việt (không dấu & có dấu).
- **React / Vue / Angular Safe:** Sử dụng native property setter + phát sự kiện `input`, `change`, `blur` chuẩn để framework cập nhật state ngay lập tức.
- **1-Click Capture:** Đang điền dở hoặc vừa điền xong một form bất kỳ? Bấm **Quét Form** để lưu toàn bộ trường thành Profile mới trong 1 giây.
- **Local Encrypted Vault (AES-256-GCM):** Khóa toàn bộ dữ liệu hồ sơ bằng mật khẩu riêng (PBKDF2-SHA256 120.000 vòng + AES-256-GCM), 100% cục bộ, không gửi dữ liệu ra ngoài.

## Cài đặt nhanh (Load Unpacked)
1. Mở Chrome/Edge/Brave, truy cập `chrome://extensions/`.
2. Bật **Developer mode** (Chế độ dành cho nhà phát triển) ở góc trên bên phải.
3. Bấm **Load unpacked** (Tải tiện ích đã giải nén) và chọn thư mục `extension/`.
4. Nhấn biểu tượng **FormSnap Pro** trên thanh công cụ (hoặc phím tắt `Alt+Shift+F`) để điền form.

## Chạy kiểm thử lõi (Node.js 18+)
```powershell
node --test d:\skills\ventures\formsnap-pro\tests\core.test.mjs
```

## Xem Landing Page cục bộ
Mở trực tiếp file `docs/index.html` trên trình duyệt hoặc bật **GitHub Pages** trỏ vào thư mục `/docs`.

# FormSnap Pro — Đặc tả MVP & Kế hoạch Doanh thu (Ngày 1/14)

- **Ngày chốt:** `2026-12-05`
- **Ngân sách hạ tầng / vận hành:** `0đ` (100% chạy cục bộ trên trình duyệt + Landing Page tĩnh trên GitHub Pages).
- **Trạng thái hiện tại:** `Đang build MVP (Pha 1 -> Pha 2)`

---

## 1. Tại sao chọn FormSnap Pro cho thử thách 14 ngày?

1. **Khớp 100% thế mạnh sẵn có (`profile/ho-so.md`):** Auto Fill Form + Web/UI Design + Mã hóa dữ liệu (AES-256-GCM).
2. **Chi phí duy trì = `0đ`:** Không cần VPS, không cần database cloud, không cần API LLM trả phí.
3. **Nỗi đau có thật, sẵn sàng trả tiền một lần (Impulse Buy `$9` / `199.000đ`):**
   - QA Tester / Dev phải điền đi điền lại hàng chục form đăng ký, checkout, KYC mỗi ngày.
   - Người tìm việc / Freelancer / Nhân sự / Chủ shop điền lặp lại hồ sơ công ty, địa chỉ, thông tin hóa đơn trên nhiều site khác nhau (cả tiếng Anh lẫn tiếng Việt).
   - Các trình điền sẵn của Chrome chỉ giữ 1 hồ sơ phẳng, không hỗ trợ chuyển nhanh nhiều profile (Cá nhân / Công ty / QA Test), không mã hóa bằng mật khẩu riêng, và hay lỗi trên form React/Vue.

---

## 2. Tính năng MVP (Bản v1.0.0)

| Tính năng | Bản Free (`$0`) | Bản Pro (`$9` trọn đời / `199k`) |
|---|---|---|
| Điền nhanh form đa ngôn ngữ (EN + VI) | Có | Có |
| Tương thích React / Vue / Angular / HTML chuẩn | Có | Có |
| Quét ngược form đang điền thành Profile (1-click Capture) | Có | Có |
| Số lượng Profile (Cá nhân, Công ty, QA, Tuyển dụng...) | Tối đa `2` | **Không giới hạn** |
| Kho mã hóa cục bộ `PBKDF2 + AES-256-GCM` | Có | Có |
| Xuất / Nhập file backup mã hóa `.fsnap.json` | Không | **Có** |
| Phím tắt điền nhanh (`Alt+Shift+F`) & Menu chuột phải | Có | Có |
| **Module SPSS + SmartPLS + Formatting** *(bắt buộc cho gói Auto Fill Form khảo sát)* | Bản cơ bản (CSV) | **Đầy đủ** (mã hóa biến thang đo, xuất bảng chuẩn SPSS/SmartPLS & formatting báo cáo) |

---

## 3. Bài toán hòa vốn (Break-even)

- **Chi phí vận hành hằng tháng:** `0đ` (GitHub Pages miễn phí; Extension phát hành trực tiếp qua GitHub Releases `.zip` miễn phí; nếu sau này đăng Chrome Web Store chỉ tốn `$5` một lần khi đã có doanh thu).
- **Giá bán đề xuất:**
  - Thị trường quốc tế (Gumroad / LemonSqueezy): `$9` (Early Bird) / `$15` (Standard) — thanh toán 1 lần.
  - Thị trường Việt Nam (VietQR / Chuyển khoản trực tiếp): `149.000đ` (Early Bird) / `199.000đ` (Standard).
- **Điểm hòa vốn:** Ngay từ **đơn hàng đầu tiên (`1 sale`)** đã có lãi ròng `100%` (trừ phí sàn nếu qua Gumroad/LemonSqueezy).

---

## 4. Kiến trúc kỹ thuật

```text
ventures/formsnap-pro/
├── SPEC.md                    # Đặc tả sản phẩm & bài toán tài chính
├── README.md                  # Hướng dẫn cài đặt & sử dụng
├── extension/                 # Chrome/Edge Extension (Manifest V3)
│   ├── manifest.json
│   ├── background.js          # Service worker, phím tắt, context menu
│   ├── content.js             # Quét DOM, điền form React/Vue-safe, 1-click capture, toast
│   ├── popup.html / .css / .js# Giao diện quản lý profile, khóa AES-256, kích hoạt Pro
│   └── core/
│       ├── matcher.js         # Bộ khớp trường thông minh EN/VI theo điểm trọng số
│       └── vault.js           # Mã hóa/giải mã PBKDF2 + AES-256-GCM (Web Crypto API)
├── docs/                      # Landing Page tĩnh deploy thẳng lên GitHub Pages
│   └── index.html             # Trang giới thiệu + Live Demo Form + Bảng giá
└── tests/
    └── core.test.mjs          # Unit test cho vault.js và matcher.js (Node.js built-in)
```

---

## 5. Điểm chạm cần chủ sở hữu (`[CẦN_XÁC_NHẬN_CHỦ_SỞ_HỮU]`)

Để chuyển từ **Đã build** sang **Thu tiền thực**, chủ sở hữu (`Em Hưng`) cần chọn 1 trong các kênh nhận tiền sau (mất ~5 phút tạo tài khoản):
1. **Quốc tế (nhận thẻ Visa/Master/PayPal tự động giao file + license key):** Tạo tài khoản **Gumroad** hoặc **LemonSqueezy** miễn phí (chỉ thu % khi có đơn).
2. **Việt Nam (nhận tiền ngay về tài khoản ngân hàng):** Gắn mã **VietQR** hoặc link chuyển khoản + tự động cấp key qua email/Zalo/Telegram.
3. **GitHub Pages:** Xác nhận tên repo public trên `https://github.com/emHung` (ví dụ `formsnap-pro`) để đẩy `docs/index.html` lên làm trang chủ sản phẩm.

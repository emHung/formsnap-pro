# Bộ bài đăng ra mắt FormSnap Pro v1.0.0 (Ngày 1–3)

## 1. Tiếng Việt (Facebook Group Dev/QA, Group Nghiên cứu/SPSS/SmartPLS, VOZ)
**Tiêu đề:** Mình vừa release miễn phí Extension Auto Fill Form EN/VI + Pipeline xuất SPSS, SmartPLS & Bảng APA (100% cục bộ, mã hóa AES-256)

Chào anh em,
Mình vừa đóng gói xong **FormSnap Pro v1.0.0** — Extension cho Chrome/Edge (Manifest V3) giải quyết 2 việc hay tốn thời gian nhất:
1. **Điền form nhanh đa hồ sơ (Cá nhân / Công ty / QA Test):** Tự khớp trường cả tiếng Anh lẫn tiếng Việt (có dấu & không dấu), chạy mượt trên React/Vue/Angular, có nút **Quét Form 1-Click** và khóa toàn bộ dữ liệu cục bộ bằng **AES-256-GCM** (không gửi dữ liệu lên server).
2. **Xử lý khảo sát SPSS + SmartPLS + Formatting APA:** Tự động mã hóa thang đo Likert 1–5, tính Cronbach's Alpha, xuất sẵn `.csv` + syntax `.sps` cho IBM SPSS, ma trận số chuẩn SmartPLS 3/4 và bảng APA (Times New Roman) dán thẳng vào Word.

- Live Demo & Tải bản Free (.zip): https://emhung.github.io/formsnap-pro/
- Mã nguồn & Release: https://github.com/emHung/formsnap-pro

Bản Free dùng thoải mái không giới hạn lượt điền. Bản Pro trọn đời đang mở Early Bird `149k` (hoặc anh em cần xử lý nhanh bộ dữ liệu SPSS + SmartPLS + Formatting APA trong 24h có thể đặt trực tiếp trên trang). Mời anh em test thử và góp ý!

---

## 2. English (Reddit r/SideProject, r/QualityAssurance, Show HN, Dev.to)
**Title:** Show HN: FormSnap Pro – Local-first MV3 Auto-Fill Extension (AES-256-GCM) with SPSS, SmartPLS & APA Export

I built **FormSnap Pro**, a zero-backend Chromium extension (Manifest V3) for QA engineers, developers, and survey researchers:
- **Multi-profile smart auto-fill** (React/Vue/Angular-safe native setter + `input`/`change`/`blur` dispatch).
- **1-Click Capture** to turn any filled form into a reusable profile.
- **Local-only AES-256-GCM Vault** (`PBKDF2-SHA256`, 120k iterations) — zero telemetry, zero cloud storage.
- **Survey Research Pipeline CLI** that encodes Likert scales, computes Cronbach's Alpha, and exports IBM SPSS (`.csv` + `.sps`), SmartPLS numeric `.csv`, and Word-ready APA HTML/Markdown tables.

- Live Demo & Download: https://emhung.github.io/formsnap-pro/
- Repo & v1.0.0 Release: https://github.com/emHung/formsnap-pro

Free tier includes unlimited fills and 2 profiles; Lifetime Pro is $9 Early Bird. Feedback welcome!

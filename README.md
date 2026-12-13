# 🪖 HelmetHub Web OMS — Hệ thống Điều hành Kho Combo, Đối soát Đa sàn & Trợ lý Bán hàng Thông minh

> **Omnichannel BOM Inventory, Marketplace Reconciliation & Smart Seller Assistant (100% Client-Side / Zero-Backend)**

---

## 🇻🇳 Giới thiệu Bài toán Thực tế / 🇬🇧 Real-World Business Problem

### Tiếng Việt
Các shop kinh doanh **Mũ bảo hiểm & Phụ kiện đa kênh** (Shopee, TikTok Shop, Lazada và ship COD ngoài qua Xanh SM Express / Viettel Post) thường xuyên gặp 5 điểm nghẽn lớn:
1. **Bán Combo nhưng quản lý kho rời rạc:** Một chiếc Mũ HCKT bán lẻ, nhưng cũng nằm trong Combo Mũ HCKT + Kính khói + Chốt kính. Nếu chỉ trừ tồn kho ảo trên sàn, rất dễ **bán âm hàng** khi Kính khói hết trước Mũ.
2. **Lỗ ngầm vì Phí sàn & Flash Sale:** Phí cố định, phí thanh toán, Freeship Xtra và Voucher khiến nhiều đơn tưởng có lãi nhưng thực tế **lãi ròng âm** sau khi đối soát sao kê từ sàn.
3. **Bom hàng COD ngoài:** Khách quen uy tín và khách từng hoàn đơn không được phân loại ngay lúc tạo đơn Zalo/COD.
4. **Đóng gói thủ công dễ nhầm & lộ giá vốn:** Nhân viên kho cần biết chính xác từng món vật tư trong Combo để nhặt bỏ thùng, đồng thời chủ shop cần **ẩn giá vốn và lợi nhuận ròng** khi giao máy cho nhân viên đóng gói.
5. **Khóa bài đăng vì từ khóa nhạy cảm:** Mô tả/tiêu đề chứa các từ nhạy cảm trên Shopee/TikTok dễ bị ẩn hoặc khóa sản phẩm.

### English
Omnichannel helmet & accessory merchants selling across **Shopee, TikTok Shop, Lazada, and direct COD (Xanh SM Express, Viettel Post)** face five operational bottlenecks:
1. **Overselling Bundles:** Shared physical components (helmets, visors, visor clips, cleaning solutions) across multiple SKUs cause overselling without dynamic Bill-of-Materials (BOM) calculation.
2. **Hidden Margin Erosion:** Marketplace commissions, payment fees, and shipping subsidies often turn promotional Flash Sale orders unprofitable.
3. **COD Return Fraud:** Lack of instant phone-number reputation checks before dispatching external COD shipments.
4. **Picking Errors & Cost Privacy:** Warehouse packers need exploded BOM pick-lists and barcode verification without seeing wholesale cost prices or net profit margins (**Staff / Stealth Mode**).
5. **Marketplace Listing Takedowns:** Sensitive keywords trigger automated delisting on Shopee and TikTok Shop.

**HelmetHub Web OMS** solves all five directly in the browser with **zero backend required** (`LocalStorage` persistence + JSON Backup/Restore).

---

## 🔄 Kiến trúc Luồng xử lý BOM Inventory & Đối soát (Mermaid.js)

```mermaid
flowchart TD
    A[Kho Vật Tư Gốc<br/>Mũ HCKT, P7, 19-5, Kính, Chốt, SUMI] -->|Công thức BOM| B[Tính Tồn Kho Combo Khả Dụng<br/>Available = MIN Floor Stock / Required]
    B -->|Đồng bộ số lượng lên sàn| C[Đơn Hàng Đa Kênh<br/>Shopee · TikTok · Lazada · COD Ngoài]

    C -->|Kiểm tra SĐT COD| D{Lịch sử Khách hàng}
    D -->|Từng hoàn / bom| E[Cảnh báo Đỏ: Yêu cầu cọc ship]
    D -->|Nhận thành công| F[Nhãn Xanh: Khách quen uy tín]

    C -->|Trạng thái Chờ đóng gói| G[Gom Phiếu Nhặt Hàng<br/>Smart Pick-List]
    G --> H[Trạm Quét Mã Vận Đơn<br/>html5-qrcode / Barcode]

    H -->|Pack Mode| I[Phân rã BOM & Trừ Kho Vật Tư]
    H -->|Return Mode| J[Cộng Lại Kho & Ghi nhận Phí Hoàn]

    C -->|Import Excel / CSV Sàn| K[Đối Soát Phí Thực Tế<br/>SheetJS xlsx]
    K --> L{Lãi Ròng < 0?}
    L -->|Có| M[Tô Đỏ Đơn Lỗ & Cảnh báo Dashboard]
    L -->|Không| N[Cập nhật Lợi Nhuận Ròng & Biểu Đồ Kênh]
```

---

## ✨ 6 Module Nghiệp vụ Cốt lõi / Core Modules

1. **Auto-Seed Engine (`src/data/seedData.ts`):** Tự động nạp 9 vật tư thực tế (`Mũ HCKT`, `Mũ P7`, `Mũ 19-5`, `Kính trong`, `Kính khói`, `Chốt kính`, `Nước giặt SUMI`, `Lót kháng khuẩn`, `Hộp carton`), 8 Combo BOM và 30 đơn hàng mẫu đa kênh (bao gồm lịch sử khách uy tín và khách từng hoàn đơn).
2. **Dashboard Tài chính & Phân tích Lợi nhuận:** 4 thẻ KPI (Tổng Doanh thu, Tổng Phí sàn & Vận chuyển, Lợi nhuận Ròng thực tế, Tỷ suất lợi nhuận %), biểu đồ cột Recharts so sánh Doanh thu & Lãi ròng theo kênh, và widget Cảnh báo Tồn kho thấp (`< 15`).
3. **Kho Vật tư & BOM Inventory:** Quản lý vật tư gốc (+10/+50 nhập nhanh, sửa giá vốn), định nghĩa công thức Combo BOM và tự động tính `MIN(Floor(Stock / Required))` kèm chỉ báo vật tư giới hạn (bottleneck).
4. **Đơn hàng, Camera Scanner & Chống Bom Hàng:**
   - Tra cứu SĐT thời gian thực khi tạo đơn để phát hiện **Khách quen uy tín** hoặc **Rủi ro hoàn cao**.
   - Quét mã vận đơn qua Webcam/Camera (`html5-qrcode`) hoặc nhập/mô phỏng nhanh cho cả **Pack Mode** (trừ kho BOM) và **Return Mode** (cộng kho & ghi nhận lỗ hoàn).
   - Gom **Phiếu Nhặt Hàng Tổng Hợp** cho toàn bộ đơn `Chờ đóng gói` (hỗ trợ in phiếu).
   - **Import Excel/CSV Đối soát Sàn** (`xlsx` / SheetJS) kèm nút tải file CSV mẫu để test ngay.
5. **Bộ Tính Giá Bán Ngược & Điểm Hòa Vốn:** Tính giá niêm yết tối thiểu và giá Flash Sale thấp nhất được phép chạy cho Shopee (`14.5%`), TikTok (`13.5%`), Lazada (`12%`) và COD ngoài (`0%`).
6. **Trợ lý Kiểm duyệt & Chuẩn hóa Nội dung Đăng Sàn:** Quét và bôi đỏ từ khóa nhạy cảm, tự động thay thế sang ký hiệu viết tắt an toàn (`HCKT`, `P7`, `19-5`), chấm điểm An Toàn & Chuẩn SEO kèm Copy nhanh.

### 🔒 Bảo mật Nội bộ (Stealth / Staff Mode) & Zero-Backend
- Nút gạt **"Chế độ Nhân viên Đóng gói (Ẩn giá vốn)"** ngay trên Header giúp ẩn toàn bộ Giá vốn nhập hàng, Lợi nhuận ròng và Biểu đồ doanh thu.
- Toàn bộ dữ liệu lưu tự động vào `LocalStorage`, hỗ trợ **Export/Import Backup JSON** và **Reset dữ liệu mẫu**.

---

## 🛠️ Tech Stack

- **Frontend:** React 18 + TypeScript + Vite
- **Styling:** TailwindCSS + Lucide-React Icons
- **Charts:** Recharts
- **Excel / CSV Processing:** SheetJS (`xlsx`)
- **Camera Barcode / QR Scanner:** `html5-qrcode`

---

## 🚀 Cài đặt & Chạy Local / Local Setup

```bash
# 1. Cài đặt thư viện / Install dependencies
npm install

# 2. Chạy môi trường phát triển / Start dev server
npm run dev

# 3. Kiểm tra TypeScript & Build Production
npm run build
```

---

## ☁️ Hướng dẫn Deploy lên Vercel (1-Click)

Dự án đã được cấu hình sẵn file [`vercel.json`](./vercel.json) cho Vite SPA:

1. Đẩy source code lên GitHub repository của bạn.
2. Truy cập [Vercel Dashboard](https://vercel.com/new) và chọn **Import Project** từ repository GitHub.
3. Giữ nguyên cấu hình mặc định:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Nhấn **Deploy** — ứng dụng sẽ hoạt động ngay lập tức trên cả Desktop và Mobile mà không cần cấu hình Database hay Backend!

## Architecture Overview

Built with **React**, **TypeScript**, **Vite**, and **Tailwind CSS** (`src/`, `vite.config.ts`, `tailwind.config.js`), configured for deployment on Vercel (`vercel.json`).

## Local Setup & Verification

```bash
npm install
npm run dev
npm run build
```

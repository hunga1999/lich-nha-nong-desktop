# Lịch Nhà Nông cho máy tính

Lịch âm dương, lịch bloc và thời tiết cho Windows, macOS, Linux, làm lại từ [bản Android](https://github.com/hunga1999/lich-nha-nong). App chạy nền ở khay hệ thống, đặt được widget lên màn hình và khởi động cùng máy nếu bạn cho phép.

![Widget trên màn hình](anh/widget.webp)

## Có gì

- **6 widget**: Thời tiết, Lịch âm dương, Lịch bloc (xé từng tờ), Lịch bloc nhỏ, Tờ lịch đỏ, Lịch ảnh nhỏ. Kéo để đổi chỗ, kéo mép để đổi cỡ, chuột phải để gỡ hoặc cho nổi lên trên.
- **Lịch**: âm lịch, tiết khí, ngày lễ, giờ hoàng đạo, ngày cần nhớ (giỗ, sinh nhật, hẹn) theo lịch âm hoặc dương, nhật thực, nguyệt thực nhìn thấy ở nơi bạn xem và mưa sao băng.
- **Thời tiết**: hiện tại, 24 giờ kèm biểu đồ, 7 ngày, chất lượng không khí, lời nhắc đổi theo thời tiết và theo buổi. Mất mạng vẫn xem được dự báo đã tải.
- **Thông báo**: sắp mưa, sắp có tuyết, bản tin sáng, mùng 1, rằm, ngày cần nhớ, nhật thực, nguyệt thực và sao băng; mỗi ý một tin ngắn.
- **Tùy chỉnh như bản điện thoại**: sáu kiểu giao diện (Giấy dó, Toàn cảnh, Sơn mài, Bình thường, Kính trong, Kính mờ), hiệu ứng trời như thật ở cả ba tab và widget (mưa đọng và nhỏ giọt trên khung kính, sét, bão, tuyết phủ, sương giá, nồm, cầu vồng khi vừa tạnh mưa; mặt trời và trăng chạy theo giờ, trăng đúng pha), hình nền tự đổi cảnh ngày đêm, 51 hình nền, kho 348 tranh (vẽ và dựng 3D), ảnh của bạn, đổi ảnh mỗi ngày, màu chữ, hiệu ứng chữ, màu lịch, cỡ chữ.

Dữ liệu cài đặt và ngày cần nhớ chỉ nằm trên máy. App chỉ gọi open-meteo.com để lấy thời tiết và tìm địa điểm.

![Cửa sổ app](anh/app.webp)

## Cài đặt

| Máy | Tệp | Lưu ý |
|---|---|---|
| Windows 10/11 | `.exe` | App chưa ký số: nếu hiện cảnh báo SmartScreen, chọn “Thông tin thêm” → “Vẫn chạy”. |
| macOS | `.dmg` | App chưa ký với Apple: lần đầu mở, vào Cài đặt hệ thống → Quyền riêng tư & Bảo mật → “Vẫn mở”. |
| Linux | `.AppImage`, `.deb`, `.rpm` | Nên dùng phiên X11. Wayland không cho app tự đặt vị trí hay giữ widget nằm dưới cửa sổ khác. GNOME cần tiện ích AppIndicator để hiện biểu tượng khay. |

Đóng cửa sổ thì app vẫn chạy nền. Muốn tắt hẳn: chuột phải vào biểu tượng ở khay hệ thống → **Thoát hẳn**.

## Phát triển

Cần [Node 22+](https://nodejs.org), [Rust](https://rustup.rs) và [các gói của Tauri 2](https://v2.tauri.app/start/prerequisites/).

```bash
npm ci
npm test            # kiểm tra lịch, thời tiết, thông báo
npm run dev         # chạy thử
npm run build       # tạo bộ cài cho hệ điều hành đang dùng
```

- `src/`: giao diện, HTML/CSS/JS thuần, không cần đóng gói. `app.js` là cửa sổ chính, `widget.js` là cả sáu widget; các tệp còn lại dùng chung.
- `src-tauri/`: phần nền bằng Rust: khay hệ thống, cửa sổ widget, lưu dữ liệu, thông báo, khởi động cùng máy.
- `src/js/du-lieu.js`, `den-tranh.js` và `troi-shader.js` do `npm run du-lieu` tạo ra từ mã nguồn bản Android đặt ở thư mục `../untitled`.

Bản cho cả ba hệ điều hành được build bằng GitHub Actions (tab Actions → Build → Run workflow).

## Nguồn

- Thời tiết: [open-meteo.com](https://open-meteo.com)
- Thuật toán âm lịch: Hồ Ngọc Đức
- Tác giả: Nguyễn Đức Hưng. Miễn phí cho mọi người dùng, **không được dùng để kiếm tiền**. Dùng lại mã nguồn phải ghi công khai tên tác giả. Xem [giấy phép](GIAY-PHEP.md).

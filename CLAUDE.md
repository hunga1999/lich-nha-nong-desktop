# CLAUDE.md

Hướng dẫn cho Claude Code (claude.ai/code) khi làm việc với mã nguồn trong repo này.

"Lịch Nhà Nông" cho Windows, macOS và Linux: app Tauri 2 làm theo bản Android (repo `lich-nha-nong`, đặt ở `../untitled`). Bản Android là chuẩn về câu chữ, bố cục, màu sắc và cách tính.

## Lệnh

```bash
npm ci
npm test                                        # node --test, chỉ thử phần logic
node --test --test-name-pattern "tiết khí"      # chạy một test
cargo test --manifest-path src-tauri/Cargo.toml
npm run dev                                     # chạy app
npm run build                                   # tạo bộ cài cho hệ điều hành đang dùng
npm run du-lieu                                 # sinh lại du-lieu.js, den-tranh.js, troi-shader.js từ mã nguồn Android
```

Giao diện cũng chạy được trong trình duyệt thường, từ bất kỳ máy chủ tệp tĩnh nào có gốc là `src/`: `index.html#weather`, `widget.html#bloc`. Khi đó dữ liệu nằm trong `localStorage` thay vì Rust.

Đẩy tag `v*` lên GitHub thì Actions tự build cả ba hệ điều hành.

## Quy ước

- Ghi chú trong code viết tiếng Việt không dấu; chữ hiện cho người dùng viết tiếng Việt có dấu.
- Không đóng gói và không có thư viện npm lúc chạy: `src/` được dùng nguyên như vậy, gọi Tauri qua `window.__TAURI__`.
- Không sửa tay `src/js/du-lieu.js`, `den-tranh.js`, `troi-shader.js`.
- Phiên bản ghi ở hai chỗ, phải khớp nhau: `src-tauri/Cargo.toml` và `src-tauri/tauri.conf.json`.

## Kiến trúc

- **Trạng thái**: `src/js/kho.js` giữ mọi cài đặt và khóa dữ liệu. Lưu qua lệnh Rust `state_save` (mỗi khóa trong danh sách cho phép ở `src-tauri/src/kho.rs` là một tệp JSON), lệnh này phát sự kiện `state` tới mọi cửa sổ; cửa sổ vừa lưu tự bỏ qua sự kiện của chính nó. Khóa mới phải thêm vào `KEYS` ở cả hai tệp.
- **Chỉ cửa sổ chính** tải thời tiết và gửi thông báo, kể cả khi đang ẩn. Rust phát `tick` mỗi 20 giây vì trang bị ẩn thì đồng hồ của nó chạy chậm lại. Widget chỉ đọc dữ liệu.
- **Thời tiết**: lưu nguyên JSON của Open-Meteo; `parseWeather()` đọc theo giờ hiện tại, nên mất mạng vẫn hiện đúng giờ.
- **Widget** (`src-tauri/src/widget.rs`): mỗi widget là một cửa sổ trong suốt không viền, nhãn `w-<loại>-<số>`; `src/js/widget.js` vẽ cả sáu loại. Trên Windows, cửa sổ nhận Progman làm chủ để bấm Win+D vẫn còn. Có vòng lặp dựng lại cửa sổ widget nào bị mất, nên muốn gỡ thì phải bỏ nó khỏi danh sách trước.
- Chỉ tạo cửa sổ từ lệnh async hoặc luồng khác: tạo ngay trên luồng chính thì Windows bị treo.
- **Hình thức**: `src/js/hinh-nen.js` chọn hình nền (`chosen` áp dụng ngày lễ, `effective` xử lý thêm ảnh ngẫu nhiên), rồi suy ra màu chữ và nền widget.
- **Hiệu ứng trời**: `troi.js` tính (theo `Sky.kt`), `hieu-ung.js` chạy ở tab đang mở, `kinh-mua.js` vẽ bằng WebGL2 với shader của Android; máy không có GPU thì `hieu-ung.js` vẽ nét đơn giản. Sửa hiệu ứng phải xem cả hai đường. Mỗi loại trời dịch một shader riêng, lần đầu mất vài giây nên chụp thử phải chờ.
- **Nước, tuyết trên khung**: `vat-ly.js` tính (theo `RimPhysics.kt`), `khung-kinh.js` vẽ (theo `RimView.kt`), chỉ cho ba kiểu không có `skin`.
- `nhat-thuc.js` (theo `Eclipse.kt`, `SkyEvents.kt`) tính nhật thực, nguyệt thực, sao băng; `doi-sang.js` (theo `Relight.kt`) đổi tranh ngày thành đêm và ngược lại, trả về ảnh `blob:`; `bieu-do.js` vẽ biểu đồ 24 giờ.
- Bản web (`../lich-nha-nong-web`) chép nguyên các tệp trên bằng `tools/sinh-du-lieu.mjs` của nó: sửa ở đây rồi chạy lại script bên đó.
- Không dùng `image.decode()` mà thiếu giới hạn thời gian: cửa sổ bị che thì nó không bao giờ xong.

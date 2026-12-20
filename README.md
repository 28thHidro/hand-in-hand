# Hand in Hand – web sự kiện

Có 3 trang:

| Trang | Ai dùng | Link |
|---|---|---|
| `index.html` | Khán giả. Đây là link ghi vào chip NFC và mã QR | `https://handinhand-hutech.web.app/` |
| `led.html` | Máy tính nối màn LED (4224×1600) | `.../led.html` (dùng màn chiếu 16:9 thì thêm `?r=16x9`) |
| `control.html` | Người điều khiển (BTC) | `.../control.html` |

## Chạy thử ngay (chưa cần Firebase)
Khi `js/config.js` chưa có `apiKey`, web chạy ở **chế độ thử**. Mở 3 trang trong cùng một trình duyệt, trên cùng một máy, các trang sẽ tự nói chuyện với nhau.

## Nối Firebase
1. Dán `firebaseConfig` vào `js/config.js`, rồi ghi email tài khoản điều khiển vào `adminEmails`.
2. Vào Firebase → Firestore → **Rules**, dán nội dung file `firestore.rules`, sửa email trong `isAdmin()`, rồi bấm **Publish**.
3. Vào Firebase → Authentication → Settings → **Authorized domains** và thêm `<tên>.github.io`.

## Ngày sự kiện
- **Máy LED:** mở `led.html`, đăng nhập, bấm phím **F** để toàn màn hình. Nhớ cắm sạc và tắt chế độ ngủ.
- **Máy điều khiển:** mở `control.html`.
  - Trước giờ mở cửa, bấm **Chạy lại từ đầu** để xoá dữ liệu thử.
  - Chuyển giữa các màn: Màn chờ → Đang nhận lời nhắn → khi MC ra tín hiệu thì bấm **Ghép bàn tay**.
  - Gặp lời không phù hợp thì bấm **Ẩn**.
- **Tải lại trang LED giữa chừng vẫn an toàn:** bàn tay và bộ đếm được giữ, các lời cũ không chạy lại.
- Ghi link vào chip NFC bằng app NFC Tools. Chỉ **khoá chip** sau khi đã chạy thử xong.

## Chống spam và bộ lọc
- Mỗi điện thoại gửi tối đa 5 lời. Đổi con số này ở `maxPerDevice` trong `js/config.js`.
- Mỗi lời tối đa 500 ký tự. Firestore cũng chặn lời dài hơn 500 ký tự.
- Bộ lọc từ ngữ nằm ở `js/filter.js` và chạy 2 lớp: trên điện thoại và trên màn LED.

## Đăng web lên Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase deploy --only hosting
```
Link: https://handinhand-hutech.web.app (màn LED: `/led`, điều khiển: `/control`)

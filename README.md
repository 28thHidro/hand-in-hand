# Hand in Hand – Interactive Message Wall

> **“DÁM NÓI – DÁM NGHE – DÁM CHỞ CHE”**
> Hệ thống tương tác thời gian thực cho sự kiện văn hoá – nghệ thuật **Hand in Hand** về phòng chống quấy rối tình dục.

🔗 **Live:** https://handinhand-hutech.web.app  
📣 **Fanpage sự kiện:** https://www.facebook.com/handinhandevent  
📅 Thứ Bảy, 26/12/2026, 17:00 · Hội trường Sáng tạo A08.20, Saigon Campus (HUTECH)

---

## Ý tưởng
Khán giả (~300 người) chạm vòng tay NFC vào điện thoại. Một trang web mở ra để họ gửi **lời nhắn ẩn danh**. Lời nhắn trôi ngang trên màn LED 4224×1600, tan thành đốm sáng rồi bay đi. Ở cao trào chương trình, tất cả đốm sáng hội tụ và ghép thành **bàn tay phát sáng từ hàng trăm mảnh ghép**: mỗi mảnh ghép là một tiếng nói.

```
Vòng NFC ──► Điện thoại (gửi lời ẩn danh) ──► Cloud Firestore (realtime)
                                                   │
                     Trang điều khiển (BTC) ◄──────┼──────► Màn LED (Canvas 2D)
                 chuyển cảnh · ẩn lời · tốc độ      │        chữ trôi → đốm sáng → bàn tay
```

## Gồm 3 trang
| Trang | Vai trò |
|---|---|
| `/` | Điện thoại khán giả: viết lời nhắn (≤ 500 ký tự), bộ lọc từ ngữ, màn cảm ơn, khung **Hỗ trợ 24/7** với các đường dây nóng đã xác minh |
| `/led` | Màn LED: hiệu ứng chữ trôi chậm có easing, tối đa 3 lời cùng lúc, chữ tan thành hạt sáng, cao trào ghép bàn tay theo 5 giai đoạn |
| `/control` | Bảng điều khiển của BTC: Màn chờ / Đang nhận / **Ghép bàn tay**, chỉnh tốc độ chữ, ẩn lời không phù hợp, mã QR dự phòng |

## Điểm kỹ thuật
- **Vanilla JS (ES modules), không cần build.** Chạy trực tiếp trên Firebase Hosting.
- **Realtime** bằng Cloud Firestore `onSnapshot`. **Firebase Auth** bảo vệ trang LED và trang điều khiển.
- **Firestore Security Rules:** khán giả chỉ được *tạo* lời nhắn đúng schema (≤ 500 ký tự, `createdAt == request.time`). Chỉ tài khoản BTC được đọc và ẩn lời nhắn. Bộ đếm chỉ được cộng thêm 1 mỗi lần.
- **Canvas 2D engine** (`js/ledfx.js`):
  - Dùng hệ toạ độ nội bộ cố định, nên chạy được với mọi tỉ lệ màn hình.
  - Sprite được vẽ sẵn một lần, đỡ tốn tài nguyên khi chạy.
  - Mặt nạ mờ dần ở hai mép bằng `destination-in`.
  - Mảnh ghép được cắt theo đường viền logo.
  - Có **sổ đóng góp** theo id: mỗi lời nhắn sinh đúng một đốm sáng và không bao giờ bị đếm hai lần.
- **Bền khi sự cố:**
  - Tải lại trang LED giữa chừng vẫn giữ nguyên bàn tay và bộ đếm, lời cũ không chạy lại.
  - Mạng yếu thì giữ bản nháp và báo người gửi thử lại.
  - Mỗi máy được gửi tối đa 5 lời.
- **Bộ lọc tiếng Việt 2 lớp** (`js/filter.js`), chạy ở điện thoại và ở màn LED:
  - Chuẩn hoá dấu và kiểu viết leet.
  - Chặn số điện thoại, email, link.
  - Nhận diện nội dung tự hại để mở khung hỗ trợ thay vì chiếu công khai.
- Có chế độ **thử offline**: chưa cấu hình Firebase thì 3 trang trao đổi với nhau qua `BroadcastChannel`.

## Chạy & triển khai
```bash
# chạy thử tại máy (chế độ thử nếu để trống apiKey trong js/config.js)
npx serve .

# đăng lên Firebase Hosting
npm install -g firebase-tools
firebase login
firebase deploy --only hosting
```
Quy tắc bảo mật nằm trong `firestore.rules` (dán vào Firestore → Rules → Publish).

> `apiKey` trong `js/config.js` là khoá web công khai của Firebase. Dữ liệu được bảo vệ bằng Security Rules và Authentication, không phải bằng việc giấu khoá.

## Ngày sự kiện
1. Máy LED: mở `/led`, đăng nhập, bấm **F** để toàn màn hình.
2. Máy điều khiển: mở `/control`, bấm **Chạy lại từ đầu** trước giờ mở cửa.
3. Khi MC ra tín hiệu, bấm **Ghép bàn tay**.

---
Thiết kế & lập trình: **Phạm Duy Hải** ([@28thHidro](https://github.com/28thHidro)), Software Engineering, FPT University.

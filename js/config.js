// ======================= CẤU HÌNH HAND IN HAND =======================
// 1) Dán cấu hình Firebase (Project settings → Your apps → Web) vào đây.
//    Để trống apiKey = CHẾ ĐỘ THỬ: chạy được ngay trên 1 máy, các tab (điện thoại / LED / điều khiển) nói chuyện với nhau.
export const CONFIG = {
  firebase: {
    apiKey: "AIzaSyDgJccn4iX-Sznr19keUgoFGK8hc2M9bvI",
    authDomain: "hand-in-hand-d1dad.firebaseapp.com",
    projectId: "hand-in-hand-d1dad",
    storageBucket: "hand-in-hand-d1dad.firebasestorage.app",
    messagingSenderId: "431302439273",
    appId: "1:431302439273:web:cb9ebc826483191d544df8",
  },
  // 2) Email tài khoản điều khiển (tạo trong Firebase → Authentication → Users). Nhớ ghi giống trong firestore.rules.
  adminEmails: ["dieukhien@handinhand.vn"],

  maxChars: 500,        // độ dài tối đa một lời nhắn
  maxPerDevice: 5,      // mỗi điện thoại gửi tối đa bao nhiêu lời (chống spam)
  sendTimeoutMs: 12000, // mạng chậm quá thì báo người gửi thử lại

  led: {
    speed: "medium",    // tốc độ chữ mặc định: "slow" (12 s) · "medium" (9,5 s) · "fast" (7 s)
    pieces: 620,        // số mảnh ghép của bàn tay
  },
};
export const SPEEDS = { slow: 12, medium: 9.5, fast: 7 };
export const isDemo = () => !CONFIG.firebase.apiKey;

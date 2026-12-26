# 💖 MiLove

---

## 📂 Cấu Trúc Project

```
milove/
│
├── index.html              # HTML5 Semantic Layout & CDN References
├── encrypt-tool.html       # Công cụ mã hóa ảnh & nội dung lá thư offline
├── favicon.ico             # Favicon SVG Icon
├── README.md               # Hướng dẫn chi tiết project
│
├── css/
│   ├── style.css           # Token màu sắc, Glassmorphic & CSS Variables
│   ├── loading.css         # Màn hình chờ & Vòng xoay orbital
│   ├── intro.css           # Intro điện ảnh & Chữ mờ nhòe phát sáng
│   ├── galaxy.css          # Container Three.js & Tiêu đề dải ngân hà
│   ├── letter.css          # Phong bì 3D, Con dấu sáp & Giấy thư cuộn độc lập
│   ├── memory-book.css     # Album kỷ niệm 3D, Floating Utilities Dock & Controls
│   ├── special-events.css  # Ngày đặc biệt: layout chung + theme màu
│   ├── share.css           # Nút Chia sẻ ở khối kết & cửa sổ thẻ QR
│   ├── gallery.css         # Bộ sưu tập ảnh 3D & Lightbox Popup
│   ├── timeline.css        # Trục thời gian cuộn trang & Nút mốc kỷ niệm
│   ├── effects.css         # Con trỏ phát sáng, Đếm thời gian & Pháo hoa
│   └── responsive.css     # Tối ưu giao diện cho Mobile, Tablet & Desktop
│
├── js/
│   ├── app.js                    # Khởi tạo & Điều phối toàn bộ ứng dụng
│   ├── audio.js                  # Engine âm thanh (HTML5 + Web Audio Synth paper/click)
│   ├── crypto.js                 # Module mã hóa/giải mã dùng chung cho ảnh (`*Bytes`) và chữ (`*Text`)
│   ├── encrypted-data.js         # Dữ liệu đã mã hóa luôn tải: ảnh album/gallery (`ImageData`) và nội dung & chữ ký lá thư (`LetterData`)
│   ├── encrypted-special-data.js # Ảnh Ngày đặc biệt (thêm vào `ImageData`), chỉ tải vào đúng ngày đặc biệt
│   ├── image-decoder.js          # Giải mã ảnh (qua `AppCrypto`) thành Blob ObjectURL để hiển thị
│   ├── image-provider.js         # Giải mã đúng ảnh được hỏi (cache-first), tải file ảnh Ngày đặc biệt khi cần, preload nền
│   ├── cursor.js                 # Con trỏ glowing & Hiệu ứng sóng nước
│   ├── ambient-loop.js           # Một vòng lặp theo thời gian thực cho hiệu ứng nền; tạm nghỉ khi mở thư
│   ├── galaxy.js                 # Engine Three.js 3D Starfield & Nebula
│   ├── hearts.js                 # Canvas particle trái tim lơ lửng
│   ├── sakura.js                 # Canvas cánh hoa anh đào rơi 3D
│   ├── meteor.js                 # Engine vệt sao băng lướt qua bầu trời
│   ├── fireworks.js              # Engine pháo hoa & Bão confetti trái tim
│   ├── loading.js                # Preloader % mượt mà
│   ├── intro.js                  # Chuỗi GSAP reveal lời dẫn Intro
│   ├── typing.js                 # Typewriter gõ chữ lá thư & Auto-scroll thông minh
│   ├── memory-book-storage.js    # Quản lý sessionStorage trạng thái Album (đóng tab là về trang bìa)
│   ├── memory-book-state.js      # Lưu trữ runtime state của Album
│   ├── memory-book-renderer.js   # Render DOM 3D Album, Bìa Trước/Sau & Preloading
│   ├── memory-book-navigation.js # Phím mũi tên, phím Esc, cử chỉ vuốt touch & button
│   ├── memory-book-animation.js  # GSAP timelines mở/đóng Album & hiệu ứng Dock
│   ├── memory-book-entry.js      # Giao diện Floating Utilities Dock (Audio + Book)
│   ├── memory-book-controller.js # Điều phối chính của Album & Tiếng lật trang
│   ├── lunar-calendar.js            # Đổi dương lịch → âm lịch Việt Nam (Tết, Trung thu)
│   ├── special-events-data.js       # ✏️ Cấu hình ngày đặc biệt (nơi duy nhất cần sửa)
│   ├── special-events-detector.js   # Nhận biết hôm nay là ngày gì (giờ máy người xem) + debug
│   ├── special-events-renderer.js   # Dựng giao diện từ cấu hình
│   ├── special-events-animation.js  # Chuỗi chuyển động GSAP (có bản reduced-motion)
│   ├── special-events-effects.js    # Hạt tim / hoa / lấp lánh / tuyết / bánh kem bóng bay (1 canvas, tự hủy)
│   ├── special-events-heart.js      # Trái tim hạt sáng 3D + vòng ảnh, kéo để xoay
│   ├── special-events-tree.js       # Cây thông Noel hạt sáng 3D + tuyết + hộp quà (centerpiece: 'tree'), kéo để xoay
│   ├── special-events-bouquet.js    # Bó hoa 3D 8/3 và 20/10 (centerpiece: 'bouquet', Three.js), kéo để xoay
│   ├── special-events-journey.js    # Sinh nhật em & anh, 8/5: bay qua thiên hà ảnh, kết ở bánh kem thổi nến hoặc trái tim (centerpiece: 'journey', Three.js)
│   ├── special-events-controller.js # Vòng đời: khóa trang, nhạc, dọn dẹp
│   ├── share.js                  # Cửa sổ Chia sẻ: thẻ QR, sao chép link, Web Share API
│   ├── countdown.js              # Bộ đếm ngày yêu nhau realtime
│   ├── gallery.js                # Hiệu ứng card tilt 3D & Lightbox modal
│   ├── timeline.js               # IntersectionObserver hiện mốc kỷ niệm khi cuộn tới
│   ├── quotes.js                 # Bộ tạo trích dẫn lãng mạn
│   └── scroll.js                 # Cuộn mượt Lenis (chạy bằng gsap.ticker, một đồng hồ duy nhất) & ScrollTrigger
│
├── assets/
│   ├── images/             # Chỉ còn ảnh xem trước khi chia sẻ link (anh-va-em-chibi.png); ảnh kỷ niệm nằm mã hóa trong js/encrypted-*.js
│   ├── qr-milove-heart.png # Thẻ QR hình trái tim: hiện trong cửa sổ Chia sẻ và là file được tải về (gửi/in)
│   └── qr-milove.png       # Thẻ QR chấm tròn (bản dự phòng, tạo bằng tools/make-qr-card.js)
│
├── tools/
│   └── make-qr-card.js     # Script tạo lại thẻ QR (chạy trên máy, không thuộc website)
│
└── sounds/
    ├── don-gian-anh-yeu-em.mp3  # Nhạc nền chính
    ├── happy-birthday.mp3       # Sinh nhật em & anh
    ├── vay-cuoi.mp3             # Kỷ niệm ngày yêu
    ├── a_thousand_years.mp3     # Mốc ngày yêu
    ├── perfect.mp3              # Valentine
    ├── just_the_way_you_are.mp3 # 8/3 & 20/10
    ├── happy_new_year.mp3       # Tết Dương lịch & Tết Nguyên Đán
    ├── chiec_den_ong_sao.mp3    # Rằm Trung thu
    ├── cho_toi_xin_mot_ve_di_tuoi_tho.mp3 # Quốc tế Thiếu nhi
    └── all_i_want_for_christmas_is_you.mp3 # Giáng sinh (24 & 25/12)
```

---

## 🚀 Cách Chạy Trực Tiếp Ở Máy Local

Website **không cần NodeJS**, **không cần npm**, **không cần build**.

1. Tải source code hoặc clone repository về máy:
   ```bash
   git clone https://github.com/ngimnee/milove.git
   ```
2. Mở trực tiếp file `index.html` bằng bất kỳ trình duyệt nào (Chrome, Edge, Safari, Firefox) hoặc dùng extension **Live Server** trong VS Code.

---

## 🖼️ Tùy Chỉnh Ảnh Preview Khi Chia Sẻ Link (Open Graph)

Để hiển thị ảnh xem trước khi gửi link qua Zalo, Messenger, Facebook, iMessage:

1. Đặt ảnh preview tại đường dẫn: `assets/images/anh-va-em-chibi.png` (Kích thước đề xuất: **1200 x 630 px**).

2. **Cách xóa cache khi ảnh preview không hiện:**
   - Facebook/Messenger: Dán link vào [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) và chọn **Scrape Again**.
   - Zalo: Dán link vào [Zalo Debugger](https://developers.zalo.me/tools/debug-sharing) và chọn **Xóa Cache**.

---

### Link được chia sẻ nằm ở đâu

Link chia sẻ luôn là link công khai cố định, không phụ thuộc link người xem đang mở (kể cả khi đang thử `?specialEvent=...`). Link được khai báo ở hằng `SHARE_URL` đầu file `js/share.js`:

```javascript
const SHARE_URL = 'https://ngimnee.github.io/milove/';
```

---

## ✏️ Hướng Dẫn Tùy Chỉnh Nội Dung

### 1. Thay Đổi Nội Dung Lá Thư & Chữ Ký
Nội dung thư **không** nằm trong code dạng văn bản thường mà được mã hóa (biến `LetterData` ở cuối `js/encrypted-data.js`, gồm `body` và `signature` mã hóa riêng) và tự giải mã khi mở thư:
1. Mở `encrypt-tool.html` bằng trình duyệt (offline, không cần server), chọn tab **Lá thư**.
2. Dán nội dung thư và chữ ký, bấm **Mã hóa** (có nút **Giải mã thử** để kiểm tra).
3. Bấm **Copy** rồi thay khối `const LetterData = {…};` ở cuối `js/encrypted-data.js` bằng kết quả.

### 2. Thay Đổi Nội Dung & Ảnh Trong Album Kỷ Niệm
Mở file `js/memory-book-renderer.js`, cập nhật danh sách `PAGES_DATA`:
```javascript
const PAGES_DATA = [
  { type: 'cover-front', title: 'MiLove', subtitle: 'Album Kỷ Niệm Tình Yêu' },
  { type: 'memory', title: 'Khoảnh Khắc Đầu Tiên', date: '17 Tháng 03', image: 'khoanh-khac-dau-tien', description: '...' },   // image = key trong ImageData (js/encrypted-data.js), không phải đường dẫn
  // Thêm các trang kỷ niệm tùy thích...
  { type: 'cover-back', title: 'Trái Tim Anh Luôn Có Em', subtitle: 'Cảm Ơn Em Vì Tất Cả' }
];
```

### 3. Thay Đổi Ngày Bắt Đầu Yêu Nhau (Đồng Hồ Đếm)
Mở file `js/countdown.js`, thay đổi biến `START_DATE`:
```javascript
const START_DATE = new Date('2026-05-08T00:00:00');   // cũng là ngày kỷ niệm và gốc đếm mốc ngày yêu của Ngày đặc biệt
```

### 4. Mã Hóa & Cập Nhật Hình Ảnh Mới (`encrypt-tool.html`)
Công cụ mã hóa ảnh chạy hoàn toàn offline:
1. Mở file `encrypt-tool.html` bằng trình duyệt web, chọn **Ảnh** ở ô **Loại dữ liệu**.
2. Chọn/kéo thả từng ảnh kỷ niệm mới. Ô **Key** tự rút gọn thành chữ thường, số và dấu gạch ngang (key là tên bạn gọi ảnh trong album, gallery và Ngày đặc biệt). Bấm **Encrypt** rồi **Thêm vào JSON**.
3. Bấm **Download JSON** và chép các cặp key/chuỗi vào `ImageData`: trong `js/encrypted-data.js` nếu là ảnh album hoặc gallery, hoặc trong khối `Object.assign(ImageData, {…})` của `js/encrypted-special-data.js` nếu là ảnh chỉ dùng cho Ngày đặc biệt (file này chỉ được tải vào đúng ngày đặc biệt).

---

## 🎁 Ngày Đặc Biệt (Special Days)

Mỗi ngày đặc biệt là một "chương" chỉ mở **đúng ngày đó theo giờ trên máy người xem** (không lưu trạng thái, không cần server). Thứ tự: Loading (chờ ảnh của ngày đó tải xong) → **Ngày đặc biệt** → "Có những lời…" → phong thư. Ngày thường website chạy y như cũ. Nếu nhiều sự kiện trùng ngày, sự kiện có `priority` cao nhất được chọn (sinh nhật 100 > mốc ngày yêu 90 > kỷ niệm 80 > tuỳ chỉnh 60 > ngày lễ 40).

Mọi thứ chỉnh ở **một file**: `js/special-events-data.js`. Nếu lỡ gõ sai cú pháp trong file này, hoặc trình duyệt quá cũ để dựng được màn hình này, website vẫn chạy bình thường (chỉ bỏ qua ngày đặc biệt, vào thẳng "Có những lời…") và Console sẽ báo lỗi.

**Sinh nhật** — điền tháng/ngày ở đầu file (để `null` là tắt).

**Ngày kỷ niệm** tự lấy từ `START_DATE` trong `js/countdown.js` (bộ đếm ngày yêu), không cần nhập lại. Trong chữ có thể dùng `{years}` (1) hoặc `{years2}` (01) → số năm bên nhau.

**Mốc ngày yêu** (`love-days`) — hiện vào đúng ngày thứ 200, 500, 1000, 1500, 2000, 2500, 3000, 3650, 4000, 5000, 6000, 10000 kể từ `START_DATE`, đếm y như bộ đếm trên trang (ngày yêu nhau là ngày 0). Sửa danh sách `milestones` trong `LOVE_DAYS` để thêm/bớt mốc; trong chữ dùng `{days}` (tự định dạng 1.000, 2.000…). Ngày tròn năm đã có trải nghiệm riêng (kỷ niệm), nên 365 không nằm trong danh sách; nếu bạn thêm một mốc trùng ngày kỷ niệm thì hôm đó hiện mốc ngày (ưu tiên 90 > kỷ niệm 80).

**Ngày âm lịch** — `date: { lunar: { month: 8, day: 15 } }` (lặp lại mỗi năm). Đang dùng cho Tết Nguyên Đán (mùng 1 tháng Giêng) và Rằm Trung thu; thêm ngày âm khác chỉ cần đổi tháng/ngày. Đổi âm ↔ dương theo lịch Việt Nam (UTC+7) trong `js/lunar-calendar.js`; tháng nhuận không tính. Thử nhanh bằng `?specialDate=2027-02-06` hoặc `?specialEvent=mid-autumn`.

**Thêm sự kiện mới** — thêm một object vào `events`:
```javascript
{
  id: 'first-date',
  priority: PRIORITY.CUSTOM,
  date: { since: new Date(2026, 2, 17) },   // hoặc { month: 12, day: 24 } / { year: 2027, month: 1, day: 1 }
  theme: 'cosmos',                          // rose | rosegold | aurora | cosmos | blossom | lilac | noel | noel-ice
  particles: ['hearts', 'sparkles'],        // một hoặc nhiều: hearts | petals | sparkles | snow | birthday (bánh kem, bóng bay, hộp quà)
  burst: 'hearts',                          // bùng lúc con dấu vỡ: fireworks | hearts | null
  feature: PHOTOS.toTinh,                              // ảnh nổi bật của ngày (tuỳ chọn, bỏ dòng này nếu không cần)
  images: featuring(PHOTOS.lanDauGap, PHOTOS.hoTay),   // 2 ảnh này trước, rồi mọi ảnh còn lại
  duration: 135000,                         // ms trước khi tự sang phần tiếp (null = chờ bấm)
  music: null,
  content: {
    gate: 'Hôm nay là ngày mình hẹn hò lần đầu…',   // dòng chữ trên con dấu
    label: 'Buổi hẹn đầu tiên',
    prelude: ['Câu thì thầm thứ nhất…'],
    title: '…',
    message: 'Dòng 1\nDòng 2'
  }
}
```

**Test không cần chờ đúng ngày** (chỉ có tác dụng khi thêm vào URL, không lưu lại):
- `?specialEvent=valentine` — mở thẳng một sự kiện theo `id` (kể cả khi chưa điền ngày).
- `?specialDate=2027-05-08` (hoặc `05-08`) — giả lập hôm nay là ngày đó, chạy đúng logic nhận diện + priority.

Ví dụ: `index.html?specialEvent=birthday-em`, hoặc sau khi deploy: `https://ngimnee.github.io/milove/?specialDate=02-14`.

---

## 📄 Giấy Phép (License)

Dự án được phát triển bởi [ngimnee]. Vui lòng không sao chép, chỉnh sửa hoặc sử dụng lại dưới bất kỳ hình thức nào khi chưa có sự cho phép của tác giả.

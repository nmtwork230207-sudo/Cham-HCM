# CHẠM · Hướng dẫn sử dụng

Trên máy Windows đã cài Node.js từ 22.15, nhấp đúp **Mo-CHAM.cmd**. Lần đầu mở bản giải nén, máy cần Internet để cài thư viện. Giữ cửa sổ chạy máy chủ mở trong lúc sử dụng. Sau khi mở lại máy, nhấp đúp tệp này lần nữa.

**[Quản trị trên Vercel](https://chamhcm.vercel.app/admin/)** dùng mật khẩu quản trị đã cấu hình khi bàn giao. Chỉ chia sẻ mật khẩu qua kênh riêng với người có toàn quyền, kể cả quyền đăng bài, xem hộp thư và cấp quyền cho ChatGPT. Không có đăng ký công khai. Bấm **Đăng xuất** khi dùng xong. Phiên hết hạn sau 4 giờ. Khi nhiều người dùng cùng một mật khẩu, lịch sử không phân biệt được từng người.

Trên máy đã cấu hình cổng 4318, mở [quản trị](http://127.0.0.1:4318/admin/), [thuyết minh logo](http://127.0.0.1:4318/admin/#logo), [trích dẫn](http://127.0.0.1:4318/admin/#trich-dan) hoặc [mô hình 3D](http://127.0.0.1:4318/admin/#studio). Dùng mật khẩu đã tạo trước đây.

Bản ZIP cài mới dùng cổng 4317 theo mặc định. Mở [quản trị](http://127.0.0.1:4317/admin/) hoặc [trang CHẠM](http://127.0.0.1:4317/). Nếu đã đổi cổng, dùng địa chỉ hiện trong cửa sổ máy chủ.

Khi cài mới, tự tạo mật khẩu từ 12 ký tự. Máy dùng Supabase sẽ cập nhật [website](https://chamhcm.vercel.app) sau khi chọn **Đăng lên web**. Máy dùng SQLite chỉ cập nhật trang cục bộ.

## Hệ thống

- Chọn **Hệ thống → Dữ liệu** để xem thời gian đọc, phiên bản đang đăng, tổng số phiên bản, tệp và bài gửi. Số liệu tự cập nhật sau mỗi 10 giây khi mở bảng.
- Chọn **Hệ thống → MCP AI** để chép URL, duyệt hoặc thu hồi quyền ChatGPT. Xem [hướng dẫn OAuth](MCP.md).
- **Ket-noi-CHAM.cmd** hỗ trợ thiết lập Supabase, tạo cấu hình MCP cục bộ và chuyển lại SQLite. Sao lưu trước khi đổi kho. Việc đổi cấu hình không chuyển dữ liệu. Khởi động lại máy chủ sau khi đổi.

## Chỉnh sửa và đăng bài

1. Chọn phân khu ở cột trái. Dùng ô ngay dưới tên phân khu để chọn dải. Trên điện thoại, chạm nút menu ở góc trái.
2. Chọn mục cần sửa hoặc bấm **Viết bài mới**, chọn loại nội dung và nơi đăng. Bấm **Chọn ảnh** để dùng ảnh có sẵn hoặc tải ảnh JPG, PNG hay WebP tối đa 10 MB. Bỏ trống ảnh sẽ có khung sọc ở vị trí ảnh.
3. Xem kết quả bên phải khi nhập. Chọn biểu tượng điện thoại hoặc mở rộng để đọc rõ hơn. Trên điện thoại bấm **Xem trước** rồi **Sửa tiếp**.
4. Bấm **Lưu nháp** hoặc Ctrl+S. Khách đọc vẫn thấy bản đã đăng. Nháp dùng chung cho cả website và cả những lần AI sửa. Nếu ai đó đã lưu trước, tải phần đang sửa về trước khi tải lại.
5. Khi đã xem kỹ, bấm **Đăng lên web**, đọc danh sách dải thay đổi rồi bấm **Xác nhận đăng**. Tải lại trang CHẠM đang mở để thấy bản mới.

Dùng nút mũi tên để chuyển vị trí bài hoặc dải trong bốn phân khu nội dung. Mã của bài được giữ khi đổi tên và chuyển vị trí trong dải. Dùng **Tạm ẩn dải này** khi chưa muốn cho khách xem. Cấu trúc dải gốc được giữ theo bố cục đã duyệt.

- **Video và podcast** nhận liên kết HTTPS hoặc mã iframe của YouTube, Google Drive, Vimeo, TikTok và Spotify. Dán vào **Liên kết hoặc mã nhúng**, rồi chọn **Phát thử**. Tệp phải cho phép người đọc xem và cho phép nhúng. Khi thiếu nguồn phát, trang báo rõ. Mục video hoặc podcast mới cần đường dẫn phát hợp lệ hoặc bản thu trước khi đăng.
- **Bài gửi đến** nhận tác phẩm và cảm nhận. Mở từng bài để đọc, tải tệp, chuyển thành nháp hoặc lưu trữ. Kiểm tra lại nội dung công bố. Email, lớp và tệp gốc không tự chuyển sang bài công khai.
- **Giao diện và menu** cho phép điều chỉnh màu nhấn, cỡ thơ, số sách mỗi hàng, tự lướt và thời gian nghỉ. Khi nhiều mục, dùng nút trước/sau, vuốt ngang hoặc **Xem tất cả**.
- **Lịch sử chỉnh sửa** cho phép tải bản nội dung JSON, nhập lại hoặc khôi phục. Khôi phục tạo một bản nháp. Đăng sau khi đã kiểm tra. Bản số 1 lưu nội dung ban đầu.
- **Ctrl+K** tìm nhanh theo tên bài, sách hoặc dải. **Ctrl+Z** hoàn tác trong ô đang nhập. Dùng mũi tên hoàn tác trên thanh công cụ để lùi thao tác thêm, xóa hoặc đổi thứ tự.

## Âm thanh

- **Trang chủ → Biểu trưng và thuyết minh** cho phép thay bản thu, sửa tiêu đề, lời giới thiệu, tên nút và từng ý chính. Bỏ chọn **Tự phát khi mở thuyết minh logo** nếu muốn người đọc tự bấm nghe. Bản gốc nằm trong **Thư viện âm thanh**.
- **Lời Bác sáng đời ta → Dải 2 → Nhóm lời dạy**. Mở nhóm, chọn từng câu và bấm **Tải âm thanh** hoặc **Thư viện**. Nghe thử trước khi đăng. Nút **Nghe đọc** và chế độ đọc tự động ưu tiên bản thu. Câu chưa có tệp sẽ dùng giọng đọc của thiết bị nếu được hỗ trợ.
- Có thể đính kèm bản thu cho trích dẫn, tác phẩm, sách, thơ, bài viết, podcast và mô hình. Chọn MP3, WAV (PCM) hoặc M4A (AAC) tối đa 20 MB mỗi tệp, hoặc dán đường dẫn HTTPS trực tiếp đến âm thanh. MP3 thường tương thích với nhiều trình duyệt nhất. Nút **Bỏ bản thu** gỡ âm thanh khỏi mục đang sửa và giữ tệp trong thư viện.

## Mô hình 3D

1. Mở **Mô hình 3D** trong thanh bên, chọn tên công trình. Kéo trong khung xem thử để xoay. Trên điện thoại, mở **Xem trước** và chọn **Chạm xoay 3D**.
2. Chỉnh góc ngang, góc nghiêng, phóng đại, ánh sáng, tốc độ xoay và chế độ tự xoay. Nút **Đặt lại** phục hồi các thông số mặc định. Máy bật chế độ giảm chuyển động sẽ khởi đầu ở trạng thái dừng.
3. **Thêm mô hình** tạo một mục mới từ thư viện hoặc tệp GLB 2.0 tối đa 20 MB, có ảnh nhúng PNG/JPEG, tối đa một triệu tam giác. Xuất mô hình tĩnh không nén Draco hay Meshopt. **Thay tệp GLB** đổi hình khối của mục đang chọn. Với bảy công trình dựng sẵn, bấm **Dùng bản gốc** để quay lại.
4. Chọn nơi hiển thị và bấm **Đặt mở đầu** để ưu tiên mô hình tại từng nơi. Mô hình mới mặc định nằm ở trang chủ trong bản nháp. Chọn liên kết cho từng địa danh ở **Điểm chạm thành phố → Các điểm chạm**. Sửa mô tả, gắn thuyết minh, lưu nháp rồi kiểm tra trước khi đăng.
5. Để xóa một mô hình tự thêm, gỡ liên kết ở các điểm chạm và bảo đảm mỗi khu còn ít nhất một mô hình khác. Tệp GLB vẫn nằm trong thư viện để có thể dùng lại.

## Dữ liệu và cấu hình

Chạy bằng lệnh từ thư mục dự án nếu không dùng tệp Windows.

```sh
npm ci
npm start
```

Mở trang bằng địa chỉ máy chủ ở trên. Mở riêng `index.html` chỉ dùng để xem bản gốc tĩnh. Không đặt dữ liệu riêng trong thư mục công khai.

- Mặc định SQLite tự tạo `.cham/cham.sqlite` lưu phiên bản, ảnh, âm thanh, mô hình và hộp thư. Tệp `.cham/account.json` chứa thông tin xác thực cục bộ. Sao lưu toàn bộ thư mục `.cham` khi máy chủ và MCP đã dừng. Bản JSON từ dashboard chỉ chứa nội dung và đường dẫn, không kèm ảnh, bản thu, mô hình, tài khoản hoặc hộp thư.
- Khi cài mới có thể sao chép `.env.example` thành `.env`. Dùng `DATA_DIR` để đổi nơi lưu. Thư mục cần ghi được và được giữ lại giữa các lần khởi động.
- Nếu đã dùng Supabase từ bản cũ, chạy lại tệp SQL để bổ sung cột định dạng tệp. Muốn dùng Supabase, chạy [supabase/schema.sql](supabase/schema.sql) trong SQL Editor của dự án, đặt `STORAGE=supabase`, `SUPABASE_URL` và `SUPABASE_SECRET_KEY` trong `.env`, rồi khởi động lại. Khóa anon và publishable là tùy chọn dành cho tích hợp riêng. Web hiện chỉ truy cập dữ liệu qua máy chủ. Không đưa khóa bí mật vào mã giao diện, Git hoặc nội dung chat. Đổi nơi lưu không tự di chuyển nội dung, tệp và hộp thư từ SQLite.
- Trên Vercel, đặt biến Production cho STORAGE, SUPABASE_URL, SUPABASE_SECRET_KEY, PUBLIC_URL và CHAM_OAUTH_KEY như [hướng dẫn MCP](MCP.md). Chỉ đặt hai khóa bí mật ở phía máy chủ. Bản Preview dùng dữ liệu mẫu, không nhận bài và không mở MCP. Bản Production dùng dữ liệu đã đăng trên Supabase. Bản Production có trang quản trị tại `/admin/`. Tệp tải lên qua Vercel tối đa 4 MB. Với âm thanh và GLB lớn hơn, dùng trang quản trị trên máy riêng.

### Bảo mật trang quản trị trên Vercel

Chỉ đặt `CHAM_ADMIN_AUTH` ở Production dưới dạng Sensitive. Giá trị là JSON gồm hai trường `salt` và `hash` theo định dạng scrypt của `.cham/account.json` trên máy đã tạo tài khoản. Không đưa tệp này vào Git, trang web hoặc tin nhắn. Dùng một mật khẩu riêng, dài và khó đoán. Khi đổi người quản lý, thay giá trị bằng bản băm của mật khẩu mới rồi triển khai lại. Thay đổi trên máy cá nhân không tự đồng bộ lên Vercel.

Máy chủ kiểm tra đúng tên miền `PUBLIC_URL`. Thư mục riêng `cham-private/admin-v1` chỉ lưu hạn phiên và bộ đếm đăng nhập sai theo mã định danh đã băm. Đăng xuất thu hồi phiên trên máy chủ. Hạn chế nhập sai trong 10 phút. Không dùng cookie quản trị thay cho OAuth của MCP. Không cần thay đổi bảng dữ liệu hoặc chạy lại SQL.

## Tệp gốc của website

Trong **Hệ thống → Dữ liệu**, số tệp gốc lấy từ danh sách `server/assets.json` của bản cài đặt. Tệp người dùng tải lên được đếm riêng. Để kiểm tra trực tiếp kho riêng `cham-private/assets` trên Supabase, chạy `npm run assets:verify`. Lệnh này chỉ đọc và đối chiếu từng tệp.

Khi thay ảnh, âm thanh hoặc thư viện trong `assets/`, thêm các tệp cần phát hành vào Git, chạy `npm run assets:sync` trên máy đã kết nối Supabase rồi đưa `server/assets.json` vào cùng lần cập nhật. Hãy kiểm tra nội dung trước khi đồng bộ vì các tệp trong danh sách sẽ được phục vụ công khai trên website. Lệnh chỉ thêm phiên bản còn thiếu, giữ các tệp cũ để có thể quay lại và không sửa bài viết, bản nháp hoặc hộp thư.

Khi dựng bản chính thức, Vercel tải các tệp từ Supabase, kiểm tra SHA-256 rồi phục vụ qua tên miền website. Nếu tệp thiếu hoặc sai nội dung, bản dựng dừng. Máy cá nhân và bản xem trước dùng bản sao trong Git, không cần khóa Supabase.

## Kiểm tra kỹ thuật

```sh
npm test
npx playwright install chromium
npm run test:ui
```

Các bài kiểm tra dùng cơ sở dữ liệu tạm. Kiểm tra giao diện chạy Chromium, chặn yêu cầu tới dịch vụ bên ngoài và kiểm tra địa chỉ iframe. Việc phát từ tài khoản của bên cung cấp cần thử với link thật. Bộ kiểm tra tự động không thay thế việc đánh giá trải nghiệm bằng người dùng thực tế.

Dữ liệu gốc ở `js/data.js`. Nội dung chung và cấu hình ban đầu ở `js/site.js`. Máy chủ tạo phiên bản đầu tiên từ hai tệp này khi kho trống. Những thay đổi sau đó lưu qua dashboard hoặc MCP. Các phông chữ và Three.js đi kèm giấy phép tại `assets/vendor` và có thể tạo lại bằng `node scripts/assets.mjs` sau khi cài đủ thư viện.

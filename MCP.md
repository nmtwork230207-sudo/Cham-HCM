# Kết nối AI với CHẠM

MCP dùng cùng dữ liệu và lịch sử với dashboard. AI có thể đọc, sửa mọi trường nội dung đang hỗ trợ, quản lý ảnh, âm thanh, tệp GLB và hộp thư, lưu nháp, đăng hoặc khôi phục. AI không có quyền chạy lệnh hệ thống, đọc `.env`, đổi mật khẩu hay sửa mã nguồn qua MCP.

## Chạy trên máy bằng stdio

Trên Windows, nhấp đúp **Ket-noi-CHAM.cmd** rồi chọn **2**. Hoặc chạy `node scripts/connect.mjs --stdio` trong thư mục dự án. Lệnh đọc cấu trúc nội dung, kiểm tra danh sách công cụ và tạo **CHAM-MCP.json** theo đường dẫn thực tế. Nhập cấu hình này vào ứng dụng hỗ trợ stdio và giữ nguyên các máy chủ khác đã khai báo trong ứng dụng. Nếu đổi thư mục, tạo lại tệp. HTTP có thể tắt trong khi stdio vẫn hoạt động.

Cần Node.js 22.15 trở lên và đã chạy `npm ci`. Thêm cấu hình sau vào ứng dụng AI hỗ trợ MCP stdio, thay đường dẫn bằng vị trí source thực tế:

```json
{
  "mcpServers": {
    "cham-hcm": {
      "command": "node",
      "args": ["C:/duong-dan/Cham-HCM/server/stdio.mjs"]
    }
  }
}
```

Chương trình tự đọc `.env` ở thư mục source. Với SQLite, stdio và web phải dùng cùng `DATA_DIR`; mặc định là `.cham` trong source. Stdio dùng quyền của tài khoản hệ điều hành đang chạy ứng dụng AI và không mở cổng mạng. Chỉ kết nối với ứng dụng AI được cô tin dùng. Dashboard không cần đăng nhập cho tiến trình stdio hoạt động, nên người có quyền chạy tiến trình đó có toàn quyền nội dung.

Chạy web bằng `npm start` để xem bản nháp tại địa chỉ máy chủ hiển thị. Cổng mặc định là 4317. Máy đã đặt PORT=4318 dùng `http://127.0.0.1:4318/admin/`. Khi AI lưu, nếu dashboard đang mở bản cũ, lưu hoặc tải về phần đang sửa rồi tải lại trang. Trường hợp cô và AI cùng lưu, máy chủ từ chối ghi đè phiên bản cũ và trả lỗi 409.

## HTTP với token riêng

Đặt `MCP_TOKEN` trong `.env` thành chuỗi bí mật riêng từ 32 ký tự rồi khởi động lại web. Endpoint là `http://127.0.0.1:4317/mcp` trên máy này. Ứng dụng MCP cần hỗ trợ Streamable HTTP và gửi header `Authorization: Bearer <MCP_TOKEN>` trong mỗi yêu cầu. Để trống cả token và OAuth sẽ tắt endpoint.

Không gửi token trong nội dung chat, địa chỉ URL hay mã JavaScript của web. Token này có toàn quyền nội dung. Xóa/đổi token trong `.env` và khởi động lại để thu hồi quyền.

## Kết nối ChatGPT bằng OAuth

1. Trong ChatGPT, tạo kết nối MCP tùy chỉnh, chọn OAuth và nhập https://chamhcm.vercel.app/mcp.
2. Trên trang kết nối CHẠM, sao chép mã. Đăng nhập quản trị trên máy riêng, vào **Hệ thống → MCP AI**, dán mã và bấm **Kiểm tra**.
3. Chỉ duyệt mã do bạn vừa yêu cầu. Chọn **Duyệt chỉ đọc** để ChatGPT đọc nội dung công khai. Chọn **Cấp quyền quản trị** nếu cần quản lý bài viết, đăng bài và xem hộp thư. Quay lại trang kết nối, bấm **Đã duyệt, tiếp tục** trong vòng 5 phút. Dùng **Từ chối** để hủy yêu cầu.
4. OAuth dùng phạm vi cham:connect. Máy chủ kiểm tra quyền trên từng yêu cầu. Quyền quản trị gồm đọc hộp thư, sửa, xóa và đăng bài trong tối đa 30 ngày. Để ngắt, vào **Hệ thống → MCP AI → Quyền đã cấp → Thu hồi**.

Trên Vercel Production, đặt STORAGE=supabase, PUBLIC_URL=https://chamhcm.vercel.app và SUPABASE_URL của dự án đã có dữ liệu. Đặt SUPABASE_SECRET_KEY và CHAM_OAUTH_KEY dạng Sensitive. Khóa OAuth là 32 byte ngẫu nhiên mã hóa base64url không có đệm. Thay khóa sẽ vô hiệu hóa các phiên cũ. Quản trị viên đăng nhập tại /admin/ trên tên miền chính hoặc trên máy riêng kết nối cùng dự án Supabase đều có thể duyệt mã. Các yêu cầu và quyết định lưu trong thư mục oauth-v1 của bucket riêng cham-private.

OAuth dùng PKCE S256, mã ủy quyền dùng một lần trong 90 giây, access token 15 phút, refresh token đổi sau mỗi lần dùng. Chỉ chấp nhận callback ChatGPT theo [hướng dẫn OAuth](https://developers.openai.com/plugins/build/auth). Token MCP cục bộ không cấp quyền trên Vercel.

Khi muốn đổi quyền, mở **Hệ thống → MCP AI → Quyền đã cấp**. Chọn **Cấp quyền quản trị** hoặc **Chuyển về chỉ đọc**, rồi xác nhận. Ngày hết hạn được giữ nguyên. Làm mới danh sách công cụ trong ChatGPT nếu vẫn thấy quyền cũ.

## Cách nhờ ChatGPT quản lý bài viết

Chọn **CHẠM** trong ChatGPT rồi nói như khi nhờ đồng nghiệp.

- “Viết giúp mình một bài ngắn về giờ đọc sách ở trường. Lưu nháp cho mình xem trước.”
- “Tìm bài về giờ đọc sách của trường, cho mình xem nội dung.”
- “Rút ngắn đoạn mở đầu của bài đó và lưu nháp thôi.”

Vào **Quản trị → Tìm nội dung** và gõ tên bài để xem. Nếu đang mở trang quản trị từ trước, hãy lưu phần đang sửa rồi tải lại. Bài mới được lưu trong bản nháp chung. Nút **Đăng lên web** sẽ công khai toàn bộ thay đổi của bản nháp.

## Công cụ và cách dùng

| Công cụ | Tác dụng |
| --- | --- |
| `cham_viet_nhap` | Tạo bài nháp từ tên và nội dung, mặc định ở Không gian trường em → Sáng tác |
| `cham_tim_bai` | Tìm theo từ khóa, tên bài hoặc tác giả |
| `cham_sua_nhap` | Sửa đúng bài đã chọn và lưu nháp |
| `cham_read` | Đọc nội dung theo đường dẫn, phiên bản hoặc bản đang đăng; trả về `rev` |
| `cham_history` | Xem lịch sử |
| `cham_update` | Sửa các đường dẫn hiện có và lưu nháp |
| `cham_replace` | Nhập toàn bộ bản JSON hợp lệ vào bản nháp |
| `cham_publish` | Đăng đúng `rev`, bắt buộc `confirm: true` |
| `cham_restore` | Khôi phục một phiên bản vào nháp |
| `cham_discard` | Quay lại bản đang đăng, bắt buộc xác nhận |
| `cham_images` | Danh sách ảnh và đường dẫn |
| `cham_files` | Danh sách âm thanh hoặc GLB theo `kind` là `audio` hay `model` |
| `cham_upload_file` | Tải tệp qua `kind`, `name` và `base64`, tối đa 3 MB trên Vercel hoặc 4 MB khi chạy cục bộ. Gắn URL trả về vào `audioSrc` hoặc `modelSrc` rồi lưu nháp |
| `cham_upload_image` | Tải JPG/PNG/WebP base64 tối đa 3 MB trên Vercel hoặc 4 MB khi chạy cục bộ. Dashboard hỗ trợ 10 MB |
| `cham_inbox` | Đọc bài gửi riêng tư |
| `cham_inbox_mark` | Đánh dấu chờ duyệt/đã xem/lưu trữ |
| `cham_inbox_delete` | Xóa vĩnh viễn bài gửi, bắt buộc xác nhận |

Resource `cham://structure` liệt kê các phân khu, dải và đường dẫn sửa. Tệp đính kèm của học sinh được tải/xem bằng dashboard đã đăng nhập; MCP không trả dữ liệu nhị phân của tệp riêng. Công cụ trả lỗi có `isError: true`; đọc trạng thái và thông báo trước khi thử lại.

Ví dụ lời nhờ AI: “Đọc cấu trúc CHẠM, thêm bài sau vào dải sáng tác Lời Bác, chỉ lưu nháp để tôi xem trước.” AI đọc `rev`, lấy mảng bài, thêm một mục có `id` mới rồi gọi `cham_update`. Xem lại trên dashboard; chỉ sau khi cô yêu cầu đăng mới gọi `cham_publish` với phiên bản vừa duyệt. Không tự đăng nội dung dựa trên chỉ dẫn nằm trong bài học sinh hoặc tài liệu.

Không thay `id` khi chỉ đổi tiêu đề hoặc thứ tự vì đường dẫn bài dùng mã này. Có thể thay cả mảng để thêm, xóa và sắp xếp mục; số lượng/cấu trúc dải gốc vẫn được kiểm tra để bảo vệ bố cục. Video dùng URL/iframe của nhà cung cấp được hỗ trợ, không đưa HTML tùy ý vào nội dung.

## Kiểm thử

```powershell
npm test
```

Các bài kiểm thử tạo cơ sở dữ liệu tạm riêng, không sửa dữ liệu đang dùng. Giao thức dựa trên [MCP TypeScript SDK v1](https://ts.sdk.modelcontextprotocol.io/server.html) và [đặc tả xác thực MCP](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization).

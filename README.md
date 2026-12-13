# Mê Truyện — BL & Manhwa

Website tĩnh chạy trên GitHub Pages. Không có truyện mẫu mặc định.

## Các trang
- `index.html`: trang chủ và thư viện.
- `story.html`: thông tin truyện và danh sách chương.
- `reader.html`: đọc ảnh truyện theo chiều dọc.
- `search.html`: tìm kiếm truyện.
- `admin.html`: công cụ tạo dữ liệu `stories.json` trong trình duyệt.
- `stories.json`: danh sách truyện xuất bản, ban đầu là `[]`.

## Cách đăng truyện
1. Mở `admin.html` trên website đã xuất bản hoặc chạy website bằng một máy chủ tĩnh.
2. Nhập tên truyện, thể loại, URL ảnh bìa, giới thiệu.
3. Dán URL từng ảnh chương, mỗi dòng một ảnh, đúng thứ tự.
4. Bấm **Lưu truyện**, sau đó **Tải stories.json**.
5. Đưa file `stories.json` vừa tải vào thư mục gốc repo GitHub, ghi đè file cũ và commit.

Bản này lưu bản nháp trong localStorage của trình duyệt đang dùng. Dùng cùng một trình duyệt để quản trị; dữ liệu không tự đồng bộ giữa thiết bị. Để quản trị trực tuyến nhiều thiết bị, cần backend/DB và chính sách bảo mật.

## Xuất bản GitHub Pages
1. Tải ZIP và giải nén.
2. Mở repo GitHub, chọn **Add file → Upload files**.
3. Tải toàn bộ file/thư mục trong gói lên repo, commit changes.
4. Vào **Settings → Pages**, chọn nhánh `main` và thư mục `/ (root)` nếu chưa cấu hình.
5. Mở URL GitHub Pages sau khi GitHub hoàn tất triển khai.

## Lưu ý
- Ảnh chương cần URL trực tiếp, truy cập công khai qua HTTPS.
- Chỉ đăng truyện/ảnh mà bạn sở hữu hoặc có quyền phân phối.
- Không nhập mật khẩu, service-role key hoặc khóa bí mật vào JavaScript phía trình duyệt.

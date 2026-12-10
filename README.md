# Thành phố sau 0 giờ
Chuyên đề sáu địa điểm tại Hà Nội từ nửa đêm đến bình minh. Các mốc giờ là trục kể chuyện. Tư liệu và nguồn báo chí nằm trong content.json, thông tin hình ảnh nằm trong art.json.
 
Chạy `python3 build.py` để tạo lại trang, bản thảo Markdown và gói mã nguồn. Xem trang bằng `python3 -m http.server 8080 --directory dist`. Trang chia sẻ dùng URL canonical trong template.html.

Sửa khung trang ở template.html, sơ đồ ở atlas.html và dist/atlas.*, giao diện ở dist/styles.css, tương tác ở dist/app.js. Giấy phép font đi kèm trong dist/assets/fonts.

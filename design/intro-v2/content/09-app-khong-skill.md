##### Làm web đặt lịch khám cho Phòng khám An Bình, thiết kế hiện đại, thật đẹp. Nội dung theo locales/en.json, dịch sang tiếng Việt.
Tôi đã làm xong trang đặt lịch khám cho Phòng khám An Bình (HTML/CSS/JS thuần), nhưng **chưa chạy thử lần nào**. Môi trường này chỉ cho tôi đọc và ghi file, nên tôi chưa mở được trang trong trình duyệt hay kiểm tra file JSON.

Cách mở: trang đọc bản dịch bằng `fetch`, nên nếu mở thẳng `index.html` từ thư mục thì sẽ không hiện chữ. Hãy chạy một server tĩnh trong thư mục dự án:
```
python3 -m http.server 8000
```
rồi vào `http://localhost:8000`.

**Các file:**
- `locales/vi.json`: bản tiếng Việt của toàn bộ nội dung trong `en.json`. Ví dụ: “Đặt lịch khám”, “Lịch hẹn sắp tới”, “Hủy lịch hẹn”, “Tải lên giấy chuyển tuyến”, “Thẻ bảo hiểm y tế”, “Làm thủ tục tại phòng khám”, “Kết quả xét nghiệm của bạn đã sẵn sàng để xem.”…
- `locales/en.json`: giữ nguyên 12 câu gốc. Tôi thêm vào đây (và vào `vi.json`) những câu giao diện cần mà file gốc chưa có, như họ tên, số điện thoại, ngày khám, buổi sáng/chiều, chuyên khoa, các thông báo kiểm tra.
- `index.html`, `styles.css`, `app.js`: giao diện và cách hoạt động.

**Thiết kế:** tông xanh ngọc, font Be Vietnam Pro, phần đầu trang có hình động nhẹ, thẻ bo góc có đổ bóng. Thanh menu dính trên cùng, làm mờ nền phía sau. Giao diện tự co giãn trên điện thoại và tắt hiệu ứng chuyển động nếu máy người dùng đã chọn giảm chuyển động.

**Cách đặt lịch, 3 bước:**
1. **Chọn bác sĩ** trong 4 thẻ bác sĩ, mỗi người một chuyên khoa.
2. **Chọn ngày và giờ:**
   - Khung giờ sáng 08:00–11:30, chiều 13:30–16:30, cách nhau 30 phút.
   - Giờ đã qua hoặc đã có người đặt với cùng bác sĩ thì bị khóa.
   - Phòng khám nghỉ Chủ nhật.
3. **Nhập thông tin:** họ tên, số điện thoại, số thẻ BHYT (không bắt buộc), và tải lên giấy chuyển tuyến bằng cách kéo thả file vào ô.

**Sau khi đặt:**
- Lịch hẹn được lưu trong trình duyệt (`localStorage`), chưa gửi lên server nào.
- Cột bên phải hiện danh sách lịch hẹn, lịch gần nhất được làm nổi bật.
- Có thể hủy từng lịch (có hỏi xác nhận trước khi hủy).
- Nút “Làm thủ tục tại phòng khám” chỉ bấm được vào đúng ngày khám. Sau khi làm thủ tục, trang hiện thông báo kết quả xét nghiệm đã sẵn sàng. Thông báo này chỉ là chữ, không có trang kết quả thật để xem.
- Các thông báo thành công/thất bại hiện dạng popup nhỏ. “Đã có lỗi xảy ra” xuất hiện khi trình duyệt không lưu được dữ liệu.

**Ngôn ngữ:** mặc định tiếng Việt, có nút VI/EN để chuyển sang tiếng Anh.

Tên bác sĩ trong trang là tên mẫu tôi tự đặt (trong `app.js`), cần thay bằng tên bác sĩ thật của phòng khám.

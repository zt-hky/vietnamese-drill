Nguyên nhân nằm ở cách giữ chỗ (hold) trong `createBooking` và cron `releaseHolds`. Hai chỗ này phối hợp với nhau kém. Mình mới chỉ đọc code, chưa chạy thử gì.

**Cơ chế gây lỗi**

1. `createBooking` (`src/booking.ts`) đặt `taken: true` cho slot **trước khi** thanh toán. Hold chỉ có hiệu lực 5 phút (`heldUntil`).
2. Nếu `payments.charge` ném lỗi (comment trong code ghi là có thể timeout) hoặc request bị ngắt giữa chừng, slot vẫn `taken: true`. Không có `try/catch` hay rollback nào, nên hold không bao giờ được nhả ngay.
3. Việc nhả hold chỉ do `releaseHolds` (`src/cron.ts`) làm, và cron này chạy **30 phút một lần**. Hold lại chỉ kéo dài 5 phút. Vì vậy slot bị khoá "ảo" tới 30 phút, hoặc lâu hơn nếu cron bị lỡ hay chết.
4. Kiểm tra ở đầu hàm chỉ xem `slot.taken`. Nó không so `heldUntil` với giờ hiện tại, nên hold đã hết hạn vẫn bị coi là đã có người đặt. Cron lại chỉ nhả slot có `booking: null`. Slot nào đã có booking bị lỗi một phần thì không bao giờ được nhả.

**Vì sao "giờ nào cũng đã có người đặt"**

Khách thử đặt, thanh toán timeout, slot bị khoá. Khách thử lại sang giờ khác thì lặp lại y như vậy. Nếu cổng thanh toán đang chậm hoặc lỗi, hầu hết slot sẽ rơi vào trạng thái "taken" mà không có booking thật. Giả thuyết này khớp với triệu chứng. Để chắc chắn, hãy kiểm tra DB: các slot có `taken = true`, `heldUntil` đã quá hạn và không có booking. Nếu có nhiều slot như vậy thì đúng là nguyên nhân này.

Ngoài ra còn một lỗi race condition. Đoạn find rồi update không atomic, nên hai người đặt cùng lúc có thể cùng vượt qua bước kiểm tra.

**Hướng sửa**

- Trong `createBooking`, coi slot là bận chỉ khi `taken && heldUntil > now`. Hold hết hạn thì cho đặt tiếp.
- Bọc `payments.charge` trong `try/catch`. Nếu lỗi thì nhả slot ngay (`taken: false, heldUntil: null`).
- Dùng update có điều kiện (kiểu `updateMany where taken=false OR heldUntil < now`) và kiểm tra số bản ghi được cập nhật, để tránh race condition.
- Cho cron chạy 1–5 phút một lần để dọn các hold bị bỏ sót.
- Nhả ngay các slot đang bị kẹt trong DB.

Bạn có muốn mình sửa luôn `booking.ts` và `cron.ts` theo hướng trên không?

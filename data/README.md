# Bộ dữ liệu en–vi

Cặp câu Anh–Việt và tài liệu tiếng Việt dùng để đo và cải thiện bản dịch UI, câu, đoạn văn và tài liệu. Số liệu chính xác nằm trong `stats.json`.

## Cấu trúc

| Đường dẫn | Nội dung | Commit |
|---|---|---|
| `sources.json` | Danh sách nguồn: repo/URL, giấy phép (SPDX, đã đối chiếu với tệp giấy phép), `tier`, miền, định dạng, đường dẫn, kết quả duyệt tay (`review`) | có |
| `harvest.mjs` | Tải về `cache/`, kiểm tra giấy phép, trích cặp thô vào `cache/extract/` | có |
| `build.mjs` | Lọc, khử trùng, chia train/dev/test, ghi `pairs/`, `docs/`, `local/`, `stats.json` | có |
| `pairs/*.jsonl` | Cặp của nguồn `open`, mỗi miền một tệp; `cc-by-sa.jsonl` riêng cho CC-BY-SA | có |
| `docs/*.jsonl` | Tài liệu tiếng Việt đơn ngữ (luật, tài liệu kỹ thuật, bài Wikipedia chọn lọc) | có |
| `sft.mjs` | Xuất `train/dev/test.jsonl` dạng chat để fine-tune (tùy chọn giấy phép) | có |
| `LICENSE.md` | Giấy phép của văn bản trong `pairs/` và `docs/` | có |
| `stats.json` | Số lượng theo nguồn, giấy phép, miền, loại, cỡ, split và từng bộ lọc | có |
| `local/`, `cache/` | Văn bản của nguồn `local` và dữ liệu tải về | không (`.gitignore`) |

## Chạy lại

```sh
node data/harvest.mjs        # tải (bỏ qua tệp đã có trong cache/) rồi trích; thêm --offline để chỉ trích lại từ cache
node data/build.mjs          # ghi pairs/, docs/, local/, stats.json
node data/build.mjs --sample id1,id2 30            # in 30 cặp ngẫu nhiên (hạt giống cố định) của nguồn để duyệt tay
node data/build.mjs --ui-ext [--write]             # đề xuất (hoặc thêm) hàng đồng thuận cho glossary/ui-ext.tsv
```

Chỉ cần Node >= 18, không phụ thuộc gói ngoài. `gh` (nếu có) chỉ dùng để liệt kê cây tệp GitHub; không có thì dùng REST API công khai.

## Xuất file huấn luyện

```sh
node data/sft.mjs                       # MIT, BSD, Apache, MPL, CC BY; bỏ CC BY-SA
node data/sft.mjs --licence open        # thêm CC BY-SA
node data/sft.mjs --licence all         # thêm data/local, chỉ dùng thử nghiệm riêng trên máy bạn
```

Kết quả nằm ở `data/local/sft/` (không commit), mỗi dòng có `messages` và `meta` (việc, giấy phép, nguồn). Repo này chưa huấn luyện model nào trên bộ dữ liệu.

## Hai tầng giấy phép

- `open`: MIT, BSD, ISC, Apache-2.0, MPL-2.0, CC-BY, CC0 và văn bản pháp luật/hành chính Việt Nam. Được commit. Nguồn CC-BY-SA vẫn thuộc `open` nhưng chỉ ghi vào `pairs/cc-by-sa.jsonl` và `docs/cc-by-sa.jsonl`.
- `local`: GPL/AGPL/LGPL, NC/ND, chưa có giấy phép, bản quyền bảo lưu, kho song ngữ và trang tin/blog/công ty. Vẫn được thu thập, nhưng văn bản chỉ nằm ở `local/` (không commit). Chỉ số liệu tổng hợp trong `stats.json` và các ánh xạ ngắn (1–4 từ, quy tắc đồng thuận bên dưới) đi vào tệp được commit.

Giấy phép không bao giờ được đổi nhãn: `harvest.mjs` đọc tệp giấy phép của repo (hoặc phần đầu tệp `strings.xml` với AOSP, hoặc README gói OPUS, hoặc `rightsinfo` của wiki) và khớp với `licenceRe`; không khớp thì nguồn bị bỏ qua. Tatoeba là CC BY 2.0 FR (bản Pháp), không phải mã SPDX.

Không vượt đăng nhập, paywall, captcha, giới hạn tốc độ hay robots.txt. PhoMT (HuggingFace yêu cầu tài khoản và chấp nhận điều khoản) và MTet (chỉ phát hành dạng TFRecord subword 3,8 GB) không được thu thập.

## Bản ghi

Cặp (`pairs/*.jsonl`): `id`, `en`, `vi`, `src`, `licence`, `domain` (một trong 21 ngành hoặc `general`), `kind` (`ui`, `sentence`, `paragraph`, `doc`), `key` (nếu có), `words` (số chữ tiếng Việt, tách theo khoảng trắng), `size`, `split`.
Cỡ cặp: xs ≤ 4, s 5–15, m 16–40, l 41–120, xl > 120 chữ.

Tài liệu (`docs/*.jsonl`): `id`, `title`, `vi`, `src`, `url`, `licence`, `format` (`text` hoặc `markdown`), `words`, `sentences`, `paragraphs`, `size`, `split`.
Cỡ tài liệu: xs ≤ 60, s 61–200, m 201–600, l 601–1500, xl > 1500 chữ.

`domain` lấy từ nguồn hoặc đường dẫn (ví dụ Odoo `hr` → `hr`). Chuỗi giao diện của nguồn `general` có từ khóa ngành rõ trong câu tiếng Anh thì được gán ngành bằng quy tắc từ khóa (đếm trong `stats.json` → `fixes.domain_inferred_from_keywords`). Câu từ Wikipedia và Tatoeba luôn là `general`, vì từ khóa ở đó gán sai quá nhiều.

## Bộ lọc (mỗi bộ lọc có bộ đếm trong `stats.json`)

Chuẩn hóa: NFC, ký tự vô hình, khoảng trắng, đặt dấu thanh kiểu cũ (hòa, thủy, hủy, khỏe; không đụng `hoạt`, `ngoài`, `quý`).
Câu Wikipedia: bỏ số chú thích `[12]`, loại hộp thông tin (infobox).
Loại bỏ: rỗng, mojibake, chữ viết lạ trong `vi` hoặc `en`, `en` có dấu tiếng Việt, `vi` = `en`, `vi` từ 3 chữ trở lên không có dấu, tỷ lệ độ dài ngoài giới hạn, placeholder không khớp (`{x}`, `{{x}}`, `${x}`, `%s`, `%1$s`, `<0>`), ICU plural/select, thẻ HTML mất cân đối, thực thể HTML còn sót, `\n` còn sót, khóa i18n thay cho câu, chuỗi định dạng, URL trần, mã ngôn ngữ, viết tắt bằng dấu chấm (`đ.chỉ`), `vi` Title Case, `vi` còn nhiều tiếng Anh, lỗi trích dẫn Wikipedia (`^`, `Retrieved`), khác số đoạn mã trong Markdown, trùng (`en`+`vi` đã chuẩn hóa), trùng với `evals/*.json`/`*.txt`.
Mỗi nguồn tối đa 300.000 cặp (lấy mẫu cố định theo băm).

## Chia tập

`split` = băm SHA-1 của tiếng Anh đã chuẩn hóa: 90% train, 5% dev, 5% test. Cùng một câu tiếng Anh luôn ở cùng một tập. Tài liệu chia theo băm của URL và tiêu đề.

## Duyệt nguồn

Mỗi nguồn có `review` trong `sources.json`: 30 cặp ngẫu nhiên (hạt giống cố định) được đọc tay để phát hiện dịch máy, lệch hàng và lỗi thuật ngữ. `reject` bị loại, `weak` chỉ được lấp tối đa 20% ngân sách dung lượng, `ok` dùng bình thường. `read` ghi số cặp thật sự đã đọc (nguồn `local` đọc 12).

## Giới hạn dung lượng

`pairs/` + `docs/` ≤ 40 MB, không tệp nào > 20 MB. Nếu dữ liệu đạt bộ lọc nhiều hơn, `build.mjs` chia đều theo (miền, cỡ) và đưa phần dư vào `local/overflow-*.jsonl`.

## Khóa nguồn trong ui-ext.tsv

Cột `src` của hàng đồng thuận dùng khóa ngắn trong `sources.json` (`key`). Các nguồn cùng nhóm dịch được tính một nguồn độc lập: `A` (mọi ứng dụng AOSP), `DH` (DHIS2), `OMR` (OpenMRS), `FP` (Frappe, ERPNext, HRMS), `MOZ` (Firefox, www, pdf.js), `WIKI` (Wikipedia, Wikimedia, translatewiki). Quy tắc: nhãn 1–4 chữ, cùng một bản dịch ≥ 70% số lần xuất hiện, và (≥ 2 nhóm độc lập hoặc ≥ 3 lần xuất hiện); không có trong core, ui-ext hoặc gói ngành; không thương hiệu, placeholder, chữ số; không chỉ có trong Wikimedia.

## Hạn chế

- Ngành `insurance`, `realestate`, `legal`, `gov`, `hr`, `accounting`, `logistics`, `food`, `transport` gần như không có nguồn mở (mỗi ngành dưới 50 cặp). Chuỗi thật của các ngành này nằm ở `local/` (Odoo, ERPNext, GnuCash). `sft.mjs` bù bằng thuật ngữ trong `skills/vietnamese/glossary/domains/`.
- Nguồn CC-BY-SA (WikiMatrix, wikimedia, ELRC) căn hàng tự động, còn lệch hàng và câu diễn giải tự do.
- Cặp UI không có ngữ cảnh bề mặt: cùng một nhãn tiếng Anh có thể cần nhiều bản dịch.
- `docs/` thiên về văn bản pháp luật (Wikisource) và tài liệu kỹ thuật; ít văn bản hành chính, biểu mẫu, thư từ.

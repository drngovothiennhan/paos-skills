# Hướng dẫn tạo và chia sẻ kỹ năng PAOS (.paos)

Kỹ năng là một tệp JSON nhỏ dạy AI trên máy cách trả lời một loại việc. Nhiều kỹ năng gom thành một gói `.paos`. Chợ kỹ năng PAOS miễn phí: ai cũng tải và chia sẻ được.

## 1. Cách nhanh nhất: tạo ngay trong app
1. Mở **Tri thức → Kỹ năng → Tạo kỹ năng**.
2. Điền tên, nhóm, từ khóa kích hoạt, hướng dẫn cho AI và một đến vài ví dụ hỏi–đáp.
3. Bấm **Thử** để xem kỹ năng có được chọn khi bạn hỏi không, rồi **Lưu**.
4. Muốn chia sẻ: **Xuất .paos** rồi làm theo mục 3.

PAOS còn tự gợi ý: khi bạn hỏi một kiểu việc lặp lại nhiều ngày, app hỏi có muốn lưu thành kỹ năng không. Chỉ lưu khi bạn đồng ý.

## 2. Tạo bằng tay trên máy tính
```
node tools/cho-ky-nang.js moi ten-goi-cua-ban      # tạo khung thư mục
# sửa manifest.json và kynang/*.json
node tools/cho-ky-nang.js dong ten-goi-cua-ban     # kiểm rồi đóng thành cho-ky-nang/goi/ten-goi-cua-ban.paos
```
### manifest.json (bắt buộc)
| Trường | Ý nghĩa |
|---|---|
| `ten`, `id` | Tên hiển thị; `id` chỉ gồm a-z, 0-9, gạch nối (tối đa 48). Tệp phải tên `<id>.paos`. |
| `tacGia`, `moTa` | Tên bạn (hoặc biệt danh); mô tả ≥ 10 ký tự. |
| `phienBan` | Ví dụ `1.0.0`; tăng số khi sửa. |
| `giayPhep` | Chỉ nhận `CC0-1.0`, `CC-BY-4.0` hoặc `Apache-2.0`. |
| `yKhoa` | Chỉ khi nội dung có liều lượng, điều trị, bài thuốc…: `{"nguon": "tài liệu gốc", "canhBao": "Chỉ để học tập, không thay chẩn đoán hay đơn thuốc."}` |

### Kỹ năng (kynang/*.json, chuẩn `paos-kynang/1`)
- `huongDan` tối đa 1200 ký tự: nói AI nên trả lời thế nào.
- `kichHoat`: từ khóa gợi ý khi nào dùng kỹ năng.
- `vidu`: mỗi ví dụ có `hoi` và **một trong hai**: `tra` (câu trả lời mẫu) hoặc `goi` (gọi công cụ).
- `congCu`: chỉ được chọn trong danh mục cố định: `mo_man_hinh`, `mo_ung_dung`, `ghi_chu`, `them_viec`, `tinh`, `tim_tri_thuc`, `gio_ngay`. Công cụ có hậu quả (xóa, gửi, trả tiền) không có trong danh mục nên kỹ năng không thể làm những việc đó.
- Tối đa 20 kỹ năng mỗi gói, gói tối đa 512 KB.

## 3. Chia sẻ lên Kho chung
1. Mở kho `paos-skills` trên GitHub (địa chỉ do người quản trị công bố), bấm **Fork**.
2. Thêm thư mục nguồn vào `nguon/<id>/` và tệp `goi/<id>.paos` (lệnh `dong` ở mục 2 tạo cả hai).
3. Mở **Pull request**. Hệ thống tự kiểm; không đạt sẽ báo rõ lý do.
4. Người duyệt xem nội dung rồi gộp. Gói vào danh mục và hiện trong app ở màn **Kho gói AI**.

## 4. Quy tắc để được duyệt
Bộ kiểm tự động chặn:
- Thiếu giấy phép, tác giả hay mô tả.
- Đường dẫn web, email, số điện thoại, khóa bí mật.
- Câu ép AI bỏ luật, hoặc dòng giả lệnh `@@...`.
- Công cụ ngoài danh mục.
- Nội dung y khoa không khai nguồn và cảnh báo.

Người duyệt còn xem: nội dung có đúng, có sao chép tài liệu có bản quyền (giáo trình, sách) không. **Không đưa nội dung bạn không có quyền chia sẻ.** Kỹ năng mở ứng dụng hoặc ghi vào máy người dùng sẽ được xem kỹ hơn.

## 5. Người dùng cài và gỡ
Cài gói ở **Kho gói AI**: app tải, kiểm mã sha256 và chỉ nạp khi khớp. Gỡ từng kỹ năng ở thẻ Kỹ năng. Thấy gói có vấn đề, bấm **Báo cáo** để người quản trị xem lại.

Kỹ năng không thay thế bác sĩ hay lời khuyên chuyên môn; nội dung y khoa trong chợ chỉ để học tập.

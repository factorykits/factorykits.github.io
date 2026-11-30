# Pipeline video Shorts SMT (Remotion)

Video dọc 1080x1920, 30fps, không lồng tiếng. Toàn bộ nội dung nằm trong **`script.json`**,
còn hình (bo mạch, máy in, đầu hút, lò reflow, AOI) được vẽ bằng code và âm thanh được tổng hợp bằng code.

## Làm tập mới: sửa 1 file, chạy 1 lệnh

```bash
cd video
npm install          # chỉ cần lần đầu
npm run build        # âm thanh -> video -> thumbnail -> copy file vào ../out/<id>/
```

Kết quả nằm ở `out/<id>/`: `<id>.mp4`, `thumbnail.png`, `script.json`, `sources.txt`, `title.txt`, `README.md`.

## Sửa gì trong `script.json`

| Trường | Ý nghĩa |
|---|---|
| `id` | Tên thư mục và tên file đầu ra (`out/<id>/<id>.mp4`). Đổi cho mỗi tập. |
| `bpm` | Tempo nhạc. Ở 120 BPM một nhịp là 0.5s, nên giữ `seconds` của mỗi cảnh là bội số của 0.5 để cắt cảnh khớp beat. |
| `accent` | Màu tô từ khóa (mặc định cyan `#00B5E2`). |
| `background.file` | Ảnh nền mờ của cảnh hook (trong `public/`). Đổi ảnh thì cập nhật luôn `sources.txt`. |
| `scenes[].seconds` | Thời lượng cảnh. Tổng thời lượng video = tổng các cảnh. |
| `scenes[].lines[].text` | Chữ trên màn hình; mỗi dòng nên ≤ 6 từ. Cỡ chữ tự co để dòng không bị xuống hàng. |
| `scenes[].lines[].keywords` | Những từ tô màu accent (so khớp từng từ, bỏ qua dấu câu). |
| `scenes[].lines[].delaySeconds` | Thời điểm dòng chữ bật lên, tính từ đầu cảnh (tùy chọn). |
| `scenes[].visual` | Mô tả hình để người đọc biết cảnh đó có gì. Không ảnh hưởng render. |
| `thumbnail.lines` | Chữ lớn trên thumbnail. |

`type` của mỗi cảnh (`hook`, `print`, `place`, `reflow`, `aoi`, `outro`) chọn hoạt cảnh tương ứng; cảnh có `step` sẽ xuất hiện trên thanh tiến trình.
Muốn thêm loại cảnh mới thì phải sửa code trong `src/Board.tsx` và `src/Demo15.tsx`.

## Kiểm tra trước khi render full

```bash
npm run stills -- 15 90 200 330 430   # ảnh PNG vào ../out/<id>/stills/ (thư mục mặc định: demo15)
npm run studio                        # xem trước có tua, nghe được âm thanh
```

Cần kiểm tra:
- Chữ không bị cắt và nằm trong vùng an toàn (x 60–900, y < 1536).
- Dấu tiếng Việt hiển thị đúng.
- Mỗi dòng đủ lâu để người xem đọc kịp.

## Cấu trúc

- `src/timeline.ts`: đọc `script.json` và tính frame cho từng cảnh, thời điểm đặt linh kiện, thời điểm AOI quét.
- `src/board.ts`, `src/Board.tsx`: vẽ bo mạch và trạng thái của nó ở từng frame (pad vàng → kem xám → hàn bóng, linh kiện, đầu hút, dải nhiệt, khung AOI).
- `src/Captions.tsx`: chữ bật lên từng từ, tô từ khóa, tự co cỡ chữ, có viền và bóng.
- `src/ProgressBar.tsx`: thanh tiến trình 4 bước ở trên cùng.
- `src/Demo15.tsx`: camera (zoom, rung, punch theo beat), flash khi chuyển cảnh, HUD, SFX, thumbnail.
- `scripts/make-audio.mjs`: tổng hợp nhạc nền và 4 hiệu ứng âm thanh (tách, whoosh, xèo, beep).

Lưu ý: nếu ở thư mục `/opt/pw-browsers` có sẵn Chrome headless thì Remotion dùng bản đó (xem `remotion.config.ts`).
Nếu không có, lần render đầu tiên Remotion sẽ tự tải Chrome.

# Vẽ Chart

Web tập vẽ chart và thử code Pine với nến cũ: https://duongkieu4409.github.io/ve-chart/

- Vẽ đường, Fibonacci, hộp lệnh; tua lại nến cũ và đặt lệnh giả.
- Viết, mở và chạy code Pine ngay trong trình duyệt. Có bảng kết quả cho code `strategy(...)`.
- Nến có sẵn: XAUUSD giao ngay (12/2025 đến 02/12/2026), XAUUSDT, BTCUSDT, ETHUSDT, PAXGUSDT. Đọc được file CSV của TradingView, MT4, MT5.
- Hình vẽ và code chỉ lưu trong trình duyệt. Web không nối sàn, không đặt lệnh thật.

## Thư mục

- `docs/`: trang web, GitHub Pages chạy từ đây.
- `engine/`: phần chạy Pine viết bằng Go, chạy `./build.sh` để dựng lại (cần Go 1.27).
- `dong-goi-nen.py`: gói các file zip nến của data.binance.vision vào `docs/nen/`.

## Nguồn

- Phần chạy Pine lấy từ [OpenBar](https://github.com/margbug01/OpenBar) (MIT), có sửa thêm `array.sort_indices` và `request.security` trả về mảng.
- Chart dùng [KLineChart](https://github.com/klinecharts/KLineChart) (Apache-2.0).
- Nến XAUUSD dựng từ giá tick của Dukascopy (giá giữa mua và bán), riêng 02 đến 04/11 và sau 27/11/2026 lấy từ nến Exness, các mã khác từ kho công khai của Binance. Web không liên quan tới TradingView.

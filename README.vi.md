<div align="center">

<a href="https://ledgerling-ten.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-wordmark-dark.svg">
    <img src="docs/assets/logo-wordmark-light.svg" alt="Ledgerling logo: a round coin made of two gold and two jade L shapes, next to the name Ledgerling" height="64">
  </picture>
</a>

### Ứng dụng quản lý chi tiêu cá nhân, dùng được trên web, trên điện thoại và cả khi mất mạng.

[![CI](https://github.com/minhtriqn05/ledgerling/actions/workflows/ci.yml/badge.svg)](https://github.com/minhtriqn05/ledgerling/actions/workflows/ci.yml)
[![Live smoke](https://github.com/minhtriqn05/ledgerling/actions/workflows/live-smoke.yml/badge.svg)](https://github.com/minhtriqn05/ledgerling/actions/workflows/live-smoke.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2fc79c.svg)](LICENSE)
<!-- facts:versions -->
[![Node.js 24](https://img.shields.io/badge/node-24.x-5fa04e?logo=nodedotjs&logoColor=white)](.nvmrc)
[![React 19](https://img.shields.io/badge/react-19-61dafb?logo=react&logoColor=black)](client/package.json)
[![Express 5](https://img.shields.io/badge/express-5-000000?logo=express&logoColor=white)](server/package.json)
[![MongoDB](https://img.shields.io/badge/mongodb-atlas-47a248?logo=mongodb&logoColor=white)](docs/database.md)
[![Languages: 8](https://img.shields.io/badge/languages-8-4f9ff0)](#đa-ngôn-ngữ)
<!-- /facts -->

**[Dùng thử](https://ledgerling-ten.vercel.app)** ·
**[Tài liệu API (Swagger)](https://ledgerling-api.onrender.com/api-docs)** ·
**[API base URL](https://ledgerling-api.onrender.com/api)** ·
**[Mã nguồn (GitHub)](https://github.com/minhtriqn05/ledgerling)** ·
**[English](README.md)**

</div>

<br>

[![The Ledgerling landing page at night: the headline "Where did all the money go?" over rice terraces, with a glass coin in the place of the moon](docs/screenshots/welcome-1440.jpg)](https://ledgerling-ten.vercel.app/welcome)

Ledgerling là đồ án cuối kỳ cá nhân của Nguyễn Minh Trí. Tên gọi ghép từ *ledger* (cuốn sổ ghi thu chi) và *-ling* (nhỏ
nhắn, như trong *duckling*): một cuốn sổ nhỏ giúp giữ tiền bạc gọn gàng. REST API, thiết kế cơ sở dữ liệu và ứng dụng
React đều được viết từ đầu, rồi triển khai lên Render, MongoDB Atlas và Vercel.

## Mục lục

- [Dùng thử trong 30 giây](#dùng-thử-trong-30-giây)
- [Điểm nổi bật](#điểm-nổi-bật)
- [Tính năng](#tính-năng)
- [Công nghệ](#công-nghệ)
- [Kiến trúc](#kiến-trúc)
- [Tổng quan API](#tổng-quan-api)
- [Cài đặt và chạy](#cài-đặt-và-chạy)
- [Kiểm thử](#kiểm-thử)
- [Hiệu năng](#hiệu-năng) · [Khả năng truy cập](#khả-năng-truy-cập) · [Bảo mật](#bảo-mật) · [Đa ngôn ngữ](#đa-ngôn-ngữ)
- [Triển khai](#triển-khai) · [CI/CD](#cicd)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Giới hạn hiện tại](#giới-hạn-hiện-tại)
- [Tác giả](#tác-giả) · [Ghi nhận](#ghi-nhận) · [Giấy phép](#giấy-phép)

Tài liệu chi tiết (tiếng Anh) nằm trong [docs/](docs/README.md): kiến trúc, cơ sở dữ liệu, API, kiểm thử và triển khai.

## Dùng thử trong 30 giây

1. Mở **https://ledgerling-ten.vercel.app**.
2. Bấm **Try the demo**. Không cần đăng ký: bạn vào thẳng một tài khoản dùng chung có sẵn dữ liệu mẫu của bốn tháng
   (giao dịch, ngân sách, tiết kiệm, vay nợ, ví, giao dịch định kỳ, thông báo).
3. Thử vài thứ: ghi một khoản bằng phím `N`, mở ô tìm bằng `Ctrl+K`, đổi ánh sáng trên thung lũng, giao diện
   sáng/tối hoặc ngôn ngữ.

> [!NOTE]
> API chạy trên gói miễn phí của Render, gói này cho server "ngủ" sau 15 phút không có ai truy cập. Lần truy cập đầu
> tiên sau đó có thể mất khoảng **30–60 giây** để server thức dậy; ứng dụng sẽ báo trong lúc chờ, và trên máy đã từng dùng
> thì các con số lần trước hiện sẵn ngay. Sau đó mọi thứ chạy nhanh.

Tài khoản demo là tài khoản chung và thỉnh thoảng được làm mới, nên đừng ghi gì riêng tư vào đó. Muốn giữ dữ liệu của
riêng mình thì bấm **Tạo tài khoản miễn phí** và tạo tài khoản (chỉ cần tên, email và mật khẩu).

## Điểm nổi bật

- **Đồng bộ thời gian thực.** Sửa gì trên laptop thì điện thoại tự cập nhật, không cần tải lại trang (Socket.IO, mỗi
  người dùng một phòng riêng; sự kiện không chứa dữ liệu, client gọi lại API có bảo vệ).
- **Không phải chờ.** Ứng dụng mở ra là có ngay các con số lần trước, kể cả khi server còn đang ngủ. Trang đã xem thì hiện
  tức thì, giao dịch mới có trong danh sách trước khi server trả lời (server từ chối thì dòng đó được rút lại và có báo lý
  do), và mỗi trang chỉ hỏi API nhiều nhất hai lần.
- **Dùng được khi mất mạng.** Ledgerling là PWA cài được: những gì đã mở trong bảy ngày gần nhất vẫn xem được khi không có
  mạng. Giao dịch vẫn thêm, sửa, xoá được: số liệu tính ngay, thay đổi nằm chờ trên máy và được gửi khi server trả lời, mỗi
  thay đổi đúng một lần.
- **<!-- facts:languages -->8<!-- /facts --> ngôn ngữ.** <!-- facts:languages.names -->English, Tiếng Việt, Français, Deutsch, Español, 中文（简体）, 日本語, 한국어<!-- /facts -->. Ngày và số hiển thị theo
  ngôn ngữ qua `Intl`; API trả về mã lỗi cố định và ứng dụng tự dịch.
- **Tự báo cho bạn.** Thông báo hiện trên điện thoại hay máy tính cả khi không mở ứng dụng (Web Push, không cần dịch vụ trả
  tiền nào): hạn mức sắp hết, khoản nợ tới hẹn, một tối chưa ghi gì. Có tám công tắc, có giờ yên lặng, và chữ theo ngôn ngữ của
  từng máy.
- **Ngân sách và gợi ý.** Ngân sách theo tháng cho từng danh mục chi, nhắc từ mức 80% và cảnh báo khi vượt 100%, báo cáo
  tháng và năm, lịch chi tiêu theo ngày và các gợi ý theo quy tắc đơn giản (không phải hộp đen).
- **Giao dịch định kỳ.** Quy tắc hằng tuần hoặc hằng tháng tự tạo giao dịch thật khi đến hạn, và một partial unique
  index bảo đảm một quy tắc không bao giờ tạo hai giao dịch cho cùng một ngày, kể cả khi hai request chạy cùng lúc.
- **Ví và chuyển tiền.** Số dư của ví tiền mặt, ngân hàng, ví điện tử được tính lại từ giao dịch và lần chuyển tiền mỗi
  khi đọc, nên không bao giờ lệch với lịch sử.
- **Tiết kiệm và vay nợ.** Tiền để dành cho một khoản tiết kiệm vẫn nằm trong ví nhưng không còn tính là tiêu được, nên
  ví nào cũng cho thấy số dư thực tế và số có thể sử dụng. Mỗi quỹ là một phong cảnh lớn dần theo số tiền trong đó. Tiền đi vay hay cho vay cũng làm số dư của ví thay đổi, nhưng
  không bao giờ tính là thu nhập hay chi tiêu.
- **Không mất tài khoản.** Quên mật khẩu thì đặt lại bằng mã khôi phục, không cần dịch vụ email nào; phiên đăng nhập dài 90
  ngày và tự gia hạn; cả cuốn sổ nằm gọn trong một file, nhập lại được, và đã nhập là đủ hết hoặc không đổi gì.
- **Quản trị có giới hạn.** Chủ trang và những quản trị viên do chủ trao quyền trông coi tài khoản và cả trang. Việc nào cũng vào
  nhật ký không ai sửa được, và không ai xem được từng khoản tiền của người khác.
- **Kiểm thử đầu cuối.** <!-- facts:unit.tests -->3.442<!-- /facts --> test đơn vị và API, <!-- facts:chrome.tests -->606<!-- /facts --> test Playwright trên Chrome (máy tính và điện thoại), các luồng
  chính chạy lại trên Firefox và Safari của iPhone, kiểm tra khả năng truy cập bằng axe ở cả hai giao diện, CI cho mỗi
  pull request và mỗi lần push lên `main`, test trên site thật sau mỗi lần deploy.

## Tính năng

### Tiền: giao dịch, danh mục và ví

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/transactions-dark-1440.jpg">
  <img src="docs/screenshots/transactions-1440.jpg" alt="Transactions page: the valley with a village behind the title, what was spent in the month, a search box and filters, and the transactions under the name of their day with a picture, a note, tags and an amount">
</picture>

- Một tấm ghi cho mọi việc của đồng tiền: chi, thu, để dành, rút ra, đi vay, cho vay, trả nợ và thu nợ. Có danh mục, ví, ghi
  chú, tối đa 5 thẻ (tag) và ngày. "Tháng" tính theo giờ Việt Nam (UTC+7); số tiền là VND nguyên.
- Tìm kiếm, sắp xếp, lọc (tháng, khoảng ngày, danh mục, ví, thẻ) và phân trang; bộ lọc được giữ trên URL.
- Danh mục chia thành ba nhóm (chi tiêu, thu nhập và vay nợ), mỗi danh mục có hình riêng. Tài khoản mới có sẵn
  19 danh mục, đặt tên theo ngôn ngữ của ứng dụng. Danh mục còn giao dịch hoặc quy tắc định kỳ thì không xoá được; bốn
  danh mục vay nợ mặc định đổi tên được nhưng không xoá được.
- Ví (tiền mặt, ngân hàng, ví điện tử) có số dư trực tiếp, chuyển tiền giữa các ví và lưu trữ ví. Mỗi ví cho thấy số có
  thể sử dụng, số dư thực tế và số đã để dành.
- Xuất và nhập CSV (tối đa 500 dòng: dòng đúng được lưu, dòng sai được liệt kê kèm lý do).

<details>
<summary>Thêm ảnh: tấm ghi, chi tiết giao dịch, danh mục, ví</summary>

<br>

![The entry sheet over the Dashboard: a large amount, eight kinds of entry to choose from, and chips for the category, the wallet and the day](docs/screenshots/new-entry-1440.jpg)

![The details of a transaction on a sheet: amount, category, wallet, day, tags and note, with the buttons to edit and delete it](docs/screenshots/transaction-details-1440.jpg)

![Categories page: the expense, income and debt categories, each with a picture of its own](docs/screenshots/categories-1440.jpg)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/wallets-dark-1440.jpg">
  <img src="docs/screenshots/wallets-1440.jpg" alt="Wallets page: the cash, bank and e-wallet, each on a picture of its own with what can be used, what is set aside and the actual balance, and the transfers between them">
</picture>

</details>

### Lập kế hoạch: ngân sách, tiết kiệm, vay nợ và giao dịch định kỳ

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/budgets-dark-1440.jpg">
  <img src="docs/screenshots/budgets-1440.jpg" alt="Budgets page: what is left of the month's budget, and one row per category with a bar in green, gold or coral, the fullest first">
</picture>

- Ngân sách theo danh mục chi và theo tháng, nhắc từ 80% hạn mức và cảnh báo khi vượt 100%; chép ngân sách tháng trước
  chỉ với một cú bấm.
- Quỹ tiết kiệm: thêm tiền, rút tiền và xem lịch sử; mỗi quỹ là một trong mười bốn phong cảnh, tiền càng nhiều cảnh càng tươi. Tiền vẫn nằm trong ví nhưng không còn dùng được ở đó: nhiều nhất chỉ
  trích được số có thể sử dụng, và khoản tiết kiệm không bao giờ âm. Mỗi lần trích cũng là một dòng tiết kiệm trong chi
  tiêu, tách riêng với phần chi thực tế. Vẫn chi được quá số có thể sử dụng, nhưng form cảnh báo trước.
- Vay nợ: tiền đi vay hoặc cho vay, kèm tên người, hạn trả và số còn phải trả hay còn phải thu. Khoản nợ làm số dư của ví
  thay đổi nhưng không phải thu nhập hay chi tiêu; tiền lãi là một giao dịch riêng.
- Quy tắc định kỳ (hằng tuần hoặc hằng tháng) tự tạo giao dịch thật khi đến hạn; tắt hoặc xoá quy tắc vẫn giữ các giao
  dịch nó đã tạo.

<details>
<summary>Thêm ảnh: giao dịch định kỳ, tiết kiệm, vay nợ</summary>

<br>

![Recurring page: the rules with their amount, how often they run, the next day and a switch](docs/screenshots/recurring-1440.jpg)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/goals-dark-1440.jpg">
  <img src="docs/screenshots/goals-1440.jpg" alt="Savings page: each goal is a landscape that grows with the money in it, with the saved and the target amount">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/debts-dark-1440.jpg">
  <img src="docs/screenshots/debts-1440.jpg" alt="Debts page: two columns, what is to pay back and what is to collect, with a card per person that shows what is left, what is paid and the due date">
</picture>

</details>

### Hiểu tiền của mình: tổng quan, báo cáo và thông báo

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark-1440.jpg">
  <img src="docs/screenshots/dashboard-1440.jpg" alt="Dashboard: rice terraces in the light of the hour, a glass coin beside the money that can be used, then the income and expense of the month, what is to pay and to collect, and the spending of each day">
</picture>

- Tổng quan: số tiền có thể sử dụng ngay lúc này, thu nhập và chi tiêu của tháng, số còn phải trả và còn phải thu, tình trạng
  của mọi ngân sách, các khoản vừa ghi, các quỹ tiết kiệm và các ví.
- Biểu đồ chi tiêu theo tháng hoặc theo ngày: biểu đồ theo ngày tách phần chi thực tế và phần tiết kiệm, bấm vào một ngày
  để xem các giao dịch của ngày đó.
- Báo cáo: báo cáo tháng so với cùng kỳ tháng trước kèm gợi ý theo quy tắc đơn giản, báo cáo năm và lịch chi tiêu theo ngày; in được.
- Thông báo trong ứng dụng và trên máy, cả khi không mở ứng dụng: ngân sách, quỹ đã đủ, khoản định kỳ (tối hôm trước và lúc vừa
  ghi), khoản nợ (trước ba ngày và đúng hẹn), tối chưa ghi gì, tổng kết tuần và tháng. Mỗi loại một công tắc, từ 22:00 đến 7:00
  thì yên lặng.

<details>
<summary>Thêm ảnh: báo cáo, lịch, thông báo</summary>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/reports-monthly-dark-1440.jpg">
  <img src="docs/screenshots/reports-monthly-1440.jpg" alt="Monthly report: income, expense and what is left of the month, the spending of each day over a thin line of the month before, and the categories">
</picture>

![Yearly report: income and expense of the twelve months as pairs of columns](docs/screenshots/reports-yearly-1440.jpg)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/reports-calendar-dark-1440.jpg">
  <img src="docs/screenshots/reports-calendar-1440.jpg" alt="Spending calendar: the days of the month, a deeper green the more was spent on a day">
</picture>

![Notifications page: the new ones, the earlier ones, and the switch for messages on this device](docs/screenshots/notifications-1440.jpg)

</details>

### Thao tác nhanh

- Nhập nhanh hiểu được câu như `coffee 35k #work` hay `salary 15tr yesterday`, và mẫu giao dịch (template).
- Chọn nhiều dòng để chuyển sang danh mục khác hoặc xoá (ứng dụng hỏi lại trước). Xoá riêng một giao dịch thì có nút
  **Undo** trong 5 giây.
- Trang Giao dịch là một cuốn sổ: các dòng nằm dưới tên ngày, có tổng của ngày đó. Sửa ghi chú, số tiền, danh mục ngay trên
  dòng, giữ Shift để chọn nhiều dòng.
- Một ô tìm (`Ctrl+K`): trang, thao tác, giao dịch, danh mục và người. Gõ `coffee 35k` là thêm được, `350000/3` là tính ra; ô
  số tiền nào cũng hiểu `45k+30k`.
- Làm mọi việc bằng bàn phím: `N` thêm giao dịch, `J` `K` lên xuống trong danh sách, `E` sửa, `G` rồi một chữ để sang trang
  khác, `?` để xem tất cả. Bấm chuột phải vào một dòng hay một thẻ để xem làm được gì với nó.

<details>
<summary>Ảnh: ô tìm</summary>

<br>

![The search opened with Ctrl+K over the Dashboard: a field, the kinds of entry and the latest transactions](docs/screenshots/search-1440.jpg)

</details>

### Tài khoản, thiết bị và quản trị

- Hồ sơ với hình có sẵn hoặc ảnh của bạn (kéo, phóng và cắt ngay trên trình duyệt), đổi mật khẩu, đăng xuất mọi thiết bị khác,
  giao diện (sáng, tối, theo hệ thống), ánh sáng trên thung lũng, ngày đầu tuần, ngôn ngữ và xoá tài khoản.
- Mã khôi phục: 16 chữ và số, chỉ hiện một lần. Quên mật khẩu thì dùng mã này để đặt mật khẩu mới; máy chủ chỉ giữ bản băm. Mất
  luôn mã thì quản trị viên cấp được một link dùng một lần, có hạn 30 phút.
- Sao lưu: cả cuốn sổ trong một file JSON. Khi nhập lại, bạn xem trước trong file có gì, rồi chọn gộp vào sổ hay thay thế.
- Đồng bộ thời gian thực giữa các thiết bị; cài như ứng dụng thì mở được và ghi giao dịch được khi không có mạng. Nút quay lại
  của điện thoại đóng tấm đang mở trước, rồi mới lùi trang.
- Trang giới thiệu công khai `/welcome` kể một ngày của đồng tiền, từ đêm đến đêm, trên thung lũng ruộng bậc thang. Nút **Dùng thử bản demo** mở ứng dụng
  ngay với số liệu mẫu, kể cả khi máy chủ miễn phí còn đang ngủ.
- Trang Quản trị (vai trò `admin`): thống kê toàn trang và kho dữ liệu đầy bao nhiêu, danh sách tài khoản (khoá, đăng xuất mọi
  nơi, cấp link đặt lại mật khẩu, xoá, trao quyền quản trị), mở hay đóng việc nhận người mới, nhắn cho mọi người, và nhật ký.

<details>
<summary>Thêm ảnh: cài đặt, admin, ngôn ngữ khác</summary>

<br>

![Settings page: the photo and the name, then the theme, the light over the valley, the language, the notifications and the data on one page](docs/screenshots/settings-1440.jpg)

![Admin page: how many people and transactions there are, how full the database is, the list of accounts, the switches for the whole site and the log](docs/screenshots/admin-1440.jpg)

![The Dashboard in German](docs/screenshots/dashboard-de-1440.jpg)

![The Dashboard in Japanese](docs/screenshots/dashboard-ja-1440.jpg)

</details>

### Trên điện thoại

Những chỗ ngón cái cần nằm ở thanh dưới. Các tấm đi theo ngón tay, vuốt ngang một dòng để sửa hoặc xoá, nhấn giữ để chọn, và
xoay ngang máy thì biểu đồ phủ kín màn hình.

<p>
  <img src="docs/screenshots/dashboard-dark-390.jpg" alt="Dashboard on a phone, dark theme" width="180">
  <img src="docs/screenshots/transactions-dark-390.jpg" alt="Transactions on a phone, dark theme" width="180">
  <img src="docs/screenshots/budgets-390.jpg" alt="Budgets on a phone, light theme" width="180">
  <img src="docs/screenshots/reports-calendar-390.jpg" alt="Spending calendar on a phone, light theme" width="180">
</p>

Các ảnh khác ở khổ 390 px nằm trong [docs/screenshots](docs/screenshots/README.md), các trang chính có thêm bản giao diện
tối.

## Công nghệ

<!-- facts:versions -->

| Phần | Công nghệ |
|------|-----------|
| **Frontend** | ![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb) ![Vite](https://img.shields.io/badge/Vite_8-646cff?logo=vite&logoColor=white) ![React Router](https://img.shields.io/badge/React_Router_7-ca4245?logo=reactrouter&logoColor=white) ![TanStack Query](https://img.shields.io/badge/TanStack_Query_5-ff4154?logo=reactquery&logoColor=white) <br> CSS Modules với design token, React Compiler, i18next, motion, vite-plugin-pwa |
| **Backend** | ![Node.js](https://img.shields.io/badge/Node.js_24-5fa04e?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white) ![Swagger](https://img.shields.io/badge/Swagger-85ea2d?logo=swagger&logoColor=black) <br> TypeScript do Node.js chạy thẳng, REST API, zod, JWT + bcryptjs, helmet, express-rate-limit, compression, pino, swagger-ui-express |
| **Cơ sở dữ liệu** | ![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-47a248?logo=mongodb&logoColor=white) ![Mongoose](https://img.shields.io/badge/Mongoose_9-880000?logo=mongoose&logoColor=white) |
| **Thời gian thực** | ![Socket.IO](https://img.shields.io/badge/Socket.IO_4-010101?logo=socketdotio&logoColor=white) chạy chung server với API |
| **Kiểm thử** | ![Vitest](https://img.shields.io/badge/Vitest_5-6e9f18?logo=vitest&logoColor=white) ![Testing Library](https://img.shields.io/badge/Testing_Library-e33332?logo=testinglibrary&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2ead33?logo=playwright&logoColor=white) <br> Supertest, mongodb-memory-server, axe-core, ESLint |
| **CI/CD** | ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088ff?logo=githubactions&logoColor=white) `ci.yml` cho mỗi pull request và mỗi lần push lên `main`, `live-smoke.yml` sau mỗi lần deploy `main` |
| **Hosting** | ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white) ứng dụng · ![Render](https://img.shields.io/badge/Render-46e3b7?logo=render&logoColor=black) API · ![MongoDB Atlas](https://img.shields.io/badge/Atlas-47a248?logo=mongodb&logoColor=white) cơ sở dữ liệu |

<!-- /facts -->

## Kiến trúc

```mermaid
flowchart LR
    subgraph Browser["Trình duyệt"]
        App["Ứng dụng React (PWA)<br/>pages, context, src/api"]
        SW["Service worker<br/>các file của ứng dụng"]
        IDB[("IndexedDB<br/>các câu trả lời gần nhất, 7 ngày")]
    end
    Vercel["Vercel<br/>bản build tĩnh, SPA rewrite,<br/>security headers"]
    subgraph Render["Render (Node.js 24)"]
        MW["Middleware Express<br/>helmet, CORS, rate limit,<br/>giới hạn JSON, chặn toán tử"]
        Layers["modules: routes + zod →<br/>services → models"]
        Ledger["sổ cái<br/>tổng của từng tháng"]
        Socket["Socket.IO<br/>data:changed, notification:new"]
        Docs["Swagger UI /api-docs"]
    end
    Atlas[("MongoDB Atlas")]

    Vercel -->|HTML, JS, CSS| App
    App -->|"HTTPS + Bearer JWT"| MW
    MW --> Layers
    Layers -->|"Mongoose, mỗi lần ghi một transaction"| Atlas
    Layers --> Ledger --> Atlas
    Layers -->|sau mỗi lần ghi| Socket
    Socket <-->|"WebSocket + JWT"| App
    App -.- SW
    App <-.-> IDB
```

Server viết bằng TypeScript và chia theo tính năng. Trong mỗi tính năng, **route** được viết ra như dữ liệu (đường dẫn, schema zod
của những gì vào và ra, các lỗi có thể có), **service** chứa nghiệp vụ, **model** là schema Mongoose; Swagger UI được tạo từ chính
các route đó. Mỗi lần ghi là một transaction của MongoDB, và tổng của từng tháng được lưu cạnh các giao dịch, nên không trang nào
phải cộng lại hàng nghìn dòng. Client chỉ gọi API
qua `client/src/api` (một lớp mỏng trên `fetch`, gắn token và đổi mã lỗi của API thành thông báo đã dịch) và giữ mọi câu trả lời ở
`client/src/data`. Đường đi đầy đủ của một request, vì sao không phải chờ, luồng thời gian thực, chế độ offline và i18n được
giải thích trong [docs/architecture.md](docs/architecture.md).

### Mô hình dữ liệu

Cơ sở dữ liệu có <!-- facts:collections -->22<!-- /facts --> collection; mọi document (trừ user) thuộc về một người dùng qua `userId`. Field, index và lý do thiết kế:
[docs/database.md](docs/database.md).

<!-- facts:erd-short -->

```mermaid
erDiagram
    USER ||--o{ CATEGORY : owns
    USER ||--o{ TRANSACTION : records
    USER ||--o{ WALLET : holds
    USER ||--o{ TRANSFER : makes
    USER ||--o{ BUDGET : sets
    USER ||--o{ RECURRING_RULE : schedules
    USER ||--o{ GOAL : saves
    USER ||--o{ DEBT : "borrows / lends"
    USER ||--o{ TRANSACTION_TEMPLATE : keeps
    USER ||--o{ NOTIFICATION : receives
    CATEGORY ||--o{ TRANSACTION : classifies
    CATEGORY ||--o{ BUDGET : limits
    CATEGORY ||--o{ RECURRING_RULE : classifies
    CATEGORY ||--o{ TRANSACTION_TEMPLATE : prefills
    WALLET |o--o{ TRANSACTION : keeps
    WALLET ||--o{ TRANSFER : "sends / receives"
    RECURRING_RULE |o--o{ TRANSACTION : creates
    DEBT |o--o{ TRANSACTION : "opened and paid back by"
    GOAL |o--o{ TRANSACTION : "savings lines"
    GOAL ||--o{ CONTRIBUTION : "holds (embedded)"
    WALLET |o--o{ CONTRIBUTION : "sets money aside"
    WALLET |o--o{ RECURRING_RULE : "trả hoặc nhận"
    USER ||--o{ ADMIN_LOG : does
    USER |o--o{ USER : "makes an admin"

    ADMIN_LOG {
        ObjectId adminId FK
        string action "disabled | enabled | signedOut | linkMade | deleted | madeAdmin | madeUser | opened | closed | announced | demoRefreshed"
        string admin
        string person
    }
    BUDGET {
        ObjectId userId FK
        ObjectId categoryId FK
        string month "YYYY-MM"
        number amount
        number version
    }
    CATEGORY {
        ObjectId userId FK
        string name "unique per user and type"
        string type "income | expense | debt | saving"
        string debtKind "lend | borrow | collect | repay"
        boolean system "cannot be deleted"
        string color
        string icon
        number version
    }
    DEBT {
        ObjectId userId FK
        string kind "borrow | lend"
        string person
        date dueDate
        number version
    }
    GOAL {
        ObjectId userId FK
        string name
        number targetAmount
        number savedAmount
        date deadline
        string color
        string scene "beach | bay | blossom | tea | snow | lavender | city | autumn | aurora | pines | balloons | terraces | hillside | farmhouse"
        number version
    }
    CONTRIBUTION {
        number amount "+ deposit, - withdrawal"
        string note
        date date
        ObjectId walletId FK
    }
    NOTIFICATION {
        ObjectId userId FK
        string type "budget_warning | budget_over | goal_completed | recurring_created | weekly_summary | entry_reminder | recurring_due | debt_due | monthly_summary | password_reset | announcement"
        string title
        string message
        string link
        object params
        boolean read
        string dedupeKey "unique per user"
        number version
    }
    RECURRING_RULE {
        ObjectId userId FK
        ObjectId categoryId FK
        ObjectId walletId FK
        number amount
        string note
        string frequency "weekly | monthly"
        date startDate
        date nextRunDate
        date endDate
        boolean active
        number version
    }
    TRANSACTION {
        ObjectId userId FK
        ObjectId categoryId FK
        ObjectId walletId FK
        string type "income | expense | debt"
        number amount "whole VND"
        string currency
        string note
        date date
        string_array tags
        ObjectId recurringRuleId FK
        string debtKind "lend | borrow | collect | repay"
        ObjectId debtId FK
        ObjectId goalId FK
        string clientId
        number version
    }
    TRANSACTION_TEMPLATE {
        ObjectId userId FK
        string name
        ObjectId categoryId FK
        number amount
        string note
        number version
    }
    TRANSFER {
        ObjectId userId FK
        ObjectId fromWalletId FK
        ObjectId toWalletId FK
        number amount
        string note
        date date
        number version
    }
    USER {
        string name
        string email UK
        string passwordHash
        string recoveryHash
        object avatar
        number tokenVersion
        string role "user | admin"
        ObjectId adminBy FK
        string status "active | disabled"
        number dataVersion
        string seenOn
        date lastBackupAt
        object preferences
    }
    WALLET {
        ObjectId userId FK
        string name
        string type "cash | bank | ewallet"
        string color
        number initialBalance
        boolean archived
        boolean isDefault
        number version
    }
```

<!-- /facts -->

## Tổng quan API

Base URL **[https://ledgerling-api.onrender.com/api](https://ledgerling-api.onrender.com/api)** (mở bằng trình duyệt sẽ thấy link tới tài liệu và health check). Mọi response có dạng `{ success: true, data }` hoặc
`{ success: false, message, code }`; riêng xuất CSV trả về một file. **JWT** nghĩa là cần header `Authorization: Bearer <token>`; **Admin** là JWT của
tài khoản có vai trò `admin`. Thử mọi route trong **[Swagger UI](https://ledgerling-api.onrender.com/api-docs)**; quy
ước, mã lỗi, phân trang và ví dụ `curl` nằm ở [docs/api.md](docs/api.md), từng request và response ở
[docs/api-plan.md](docs/api-plan.md).

<details>
<summary><b>Toàn bộ <!-- facts:endpoints.count -->97<!-- /facts --> endpoint</b> (bấm để mở)</summary>

<!-- facts:endpoints -->

| Method | Path | Auth | Mô tả |
|--------|------|------|-------|
| GET | `/` | – | Trang đầu của API: link tới tài liệu, health check và mã nguồn |
| GET | `/health` | – | API có đang chạy không, và commit nào đang trả lời |
| POST | `/auth/register` | – | Tạo tài khoản và nhận token |
| POST | `/auth/login` | – | Đăng nhập và nhận token |
| POST | `/auth/demo` | – | Đăng nhập vào tài khoản demo dùng chung |
| GET | `/auth/me` | JWT | Người dùng hiện tại |
| POST | `/auth/logout-all` | JWT | Đăng xuất mọi thiết bị (không áp dụng cho demo) |
| POST | `/auth/reset-password` | – | Đặt mật khẩu mới bằng mã khôi phục |
| POST | `/auth/reset-with-link` | – | Đặt mật khẩu mới bằng link của quản trị viên |
| GET | `/categories` | JWT | Danh sách danh mục (`?type=`) |
| POST | `/categories` | JWT | Tạo danh mục |
| GET | `/categories/:id` | JWT | Một danh mục |
| PATCH | `/categories/:id` | JWT | Đổi tên, màu hoặc biểu tượng |
| DELETE | `/categories/:id` | JWT | Xoá (409 khi còn giao dịch hoặc quy tắc định kỳ dùng nó, hoặc với danh mục vay nợ mặc định) |
| GET | `/transactions` | JWT | Danh sách có tìm kiếm, lọc, sắp xếp và phân trang |
| POST | `/transactions` | JWT | Tạo giao dịch hoặc một lần trả nợ, thu nợ (loại lấy theo danh mục) |
| GET | `/transactions/export` | JWT | Tải về CSV (cùng bộ lọc, không phân trang) |
| POST | `/transactions/import` | JWT | Nhập các dòng CSV (tối đa 500) |
| POST | `/transactions/bulk-delete` | JWT | Xoá 1–200 giao dịch một lần |
| PATCH | `/transactions/bulk-category` | JWT | Chuyển 1–200 giao dịch sang danh mục khác |
| GET | `/transactions/:id` | JWT | Một giao dịch |
| PATCH | `/transactions/:id` | JWT | Sửa giao dịch |
| DELETE | `/transactions/:id` | JWT | Xoá giao dịch |
| GET | `/tags` | JWT | Các thẻ đã dùng và số giao dịch mang mỗi thẻ |
| GET | `/wallets` | JWT | Danh sách ví: số dư thực tế, đã để dành và có thể sử dụng |
| POST | `/wallets` | JWT | Tạo ví |
| GET | `/wallets/:id` | JWT | Một ví với cùng ba con số đó |
| PATCH | `/wallets/:id` | JWT | Sửa, lưu trữ hoặc khôi phục ví |
| DELETE | `/wallets/:id` | JWT | Xoá (409 với ví mặc định hoặc ví đã có lịch sử) |
| GET | `/transfers` | JWT | Các lần chuyển tiền, mới nhất trước, một trang |
| POST | `/transfers` | JWT | Chuyển tiền giữa hai ví của mình |
| DELETE | `/transfers/:id` | JWT | Xoá lần chuyển (tiền quay về ví cũ) |
| GET | `/stats/summary` | JWT | Số liệu Dashboard của một tháng |
| GET | `/stats/daily` | JWT | Chi tiêu từng ngày của một tháng, phần đã chi và phần để dành |
| GET | `/budgets` | JWT | Ngân sách của một tháng, kèm số đã chi |
| POST | `/budgets` | JWT | Tạo ngân sách cho một danh mục chi |
| POST | `/budgets/copy` | JWT | Chép ngân sách từ tháng này sang tháng khác |
| PATCH | `/budgets/:id` | JWT | Đổi số tiền |
| DELETE | `/budgets/:id` | JWT | Xoá ngân sách |
| GET | `/recurring` | JWT | Danh sách quy tắc định kỳ |
| POST | `/recurring` | JWT | Tạo quy tắc |
| PUT | `/recurring/:id` | JWT | Thay toàn bộ một quy tắc |
| PATCH | `/recurring/:id/toggle` | JWT | Bật hoặc tắt quy tắc |
| DELETE | `/recurring/:id` | JWT | Xoá quy tắc (giữ các giao dịch đã tạo) |
| GET | `/goals` | JWT | Danh sách khoản tiết kiệm |
| POST | `/goals` | JWT | Tạo khoản tiết kiệm |
| GET | `/goals/:id` | JWT | Một khoản tiết kiệm kèm lịch sử |
| PUT | `/goals/:id` | JWT | Thay toàn bộ một khoản tiết kiệm |
| DELETE | `/goals/:id` | JWT | Xoá khoản tiết kiệm, lịch sử và các dòng tiết kiệm của nó |
| POST | `/goals/:id/contributions` | JWT | Trích tiền từ một ví để dành, hoặc rút lại |
| DELETE | `/goals/:id/contributions/:contributionId` | JWT | Xoá một lần trích hoặc rút cùng dòng tiết kiệm của nó |
| GET | `/debts` | JWT | Danh sách khoản nợ kèm số còn lại (`?status=&kind=`) |
| POST | `/debts` | JWT | Đi vay hoặc cho vay: khoản nợ mới và giao dịch đầu tiên của nó |
| GET | `/debts/:id` | JWT | Một khoản nợ kèm lịch sử |
| PATCH | `/debts/:id` | JWT | Sửa khoản nợ: tên người, số tiền, ví, ngày, hạn trả, ghi chú |
| DELETE | `/debts/:id` | JWT | Xoá khoản nợ và mọi giao dịch của nó |
| GET | `/reports/monthly` | JWT | Một tháng so với tháng trước |
| GET | `/reports/yearly` | JWT | Thu và chi của 12 tháng |
| GET | `/insights` | JWT | Tối đa 6 gợi ý về một tháng, theo quy tắc đơn giản |
| GET | `/templates` | JWT | Danh sách mẫu giao dịch |
| POST | `/templates` | JWT | Tạo mẫu |
| GET | `/templates/:id` | JWT | Một mẫu |
| PATCH | `/templates/:id` | JWT | Sửa mẫu |
| DELETE | `/templates/:id` | JWT | Xoá mẫu |
| GET | `/notifications` | JWT | Thông báo, mới nhất trước |
| GET | `/notifications/unread-count` | JWT | Số thông báo chưa đọc |
| PATCH | `/notifications/read-all` | JWT | Đánh dấu tất cả là đã đọc |
| PATCH | `/notifications/:id/read` | JWT | Đánh dấu một thông báo là đã đọc |
| DELETE | `/notifications/:id` | JWT | Xoá thông báo |
| PATCH | `/users/me` | JWT | Đổi tên |
| DELETE | `/users/me` | JWT | Xoá tài khoản và toàn bộ dữ liệu (không áp dụng cho demo) |
| PATCH | `/users/me/password` | JWT | Đổi mật khẩu (không áp dụng cho demo) |
| PATCH | `/users/me/avatar` | JWT | Chọn avatar có sẵn hoặc tải ảnh lên (không áp dụng cho demo) |
| DELETE | `/users/me/avatar` | JWT | Bỏ avatar (không áp dụng cho demo) |
| PATCH | `/users/me/preferences` | JWT | Giao diện, ngày đầu tuần, ngôn ngữ, thông báo |
| GET | `/users/me/export` | JWT | Tải toàn bộ dữ liệu dạng JSON |
| POST | `/users/me/recovery-code` | JWT | Tạo mã khôi phục mới (cần mật khẩu) |
| POST | `/users/me/import` | JWT | Khôi phục từ bản sao: xem trước, rồi gộp hoặc thay thế |
| GET | `/admin/stats` | Admin | Số liệu cho trang Admin |
| GET | `/admin/users` | Admin | Danh sách tài khoản, mới nhất trước |
| PATCH | `/admin/users/:id/status` | Admin | Khoá hoặc mở khoá tài khoản |
| GET | `/admin/log` | Admin | Nhật ký việc của quản trị viên |
| POST | `/admin/users/:id/logout` | Admin | Đăng xuất một người khỏi mọi máy |
| POST | `/admin/users/:id/reset-link` | Admin | Cấp link đặt lại mật khẩu (cần mật khẩu) |
| PATCH | `/admin/users/:id/role` | Admin | Trao hoặc gỡ quyền quản trị (chỉ chủ, cần mật khẩu) |
| DELETE | `/admin/users/:id` | Admin | Xoá hẳn một tài khoản cùng cả sổ (cần mật khẩu) |
| GET | `/admin/site` | Admin | Cài đặt của trang web và chỗ còn trống trong kho dữ liệu |
| PATCH | `/admin/site` | Admin | Bật tắt nhận người mới |
| POST | `/admin/announcements` | Admin | Nhắn cho mọi người (tối đa ba tin một ngày) |
| POST | `/admin/demo` | Admin | Làm mới tài khoản demo |
| GET | `/lookups` | JWT | Các danh sách để chọn trong form và bộ lọc (danh mục, ví, mẫu, nhãn), gộp vào một request |
| GET | `/dashboard` | JWT | Mọi thứ trang Tổng quan cần của một tháng, trong một request |
| GET | `/ready` | – | Server đã nối được với cơ sở dữ liệu chưa |
| GET | `/push/key` | JWT | Khoá công khai để trình duyệt nhận thông báo nổi |
| PUT | `/push/devices` | JWT | Gửi thông báo tới máy này, kể cả khi app đang đóng |
| DELETE | `/push/devices/:id` | JWT | Thôi gửi tới máy này |
| POST | `/push/devices/:id/test` | JWT | Gửi thử một thông báo |

<!-- /facts -->

</details>

## Cài đặt và chạy

### Cách nhanh nhất

Hai lệnh là chạy được cả Ledgerling với dữ liệu mẫu. Chỉ cần **Node.js 24**, không cần cơ sở dữ liệu, tài khoản hay file
`.env` nào.

```bash
git clone https://github.com/minhtriqn05/ledgerling.git
cd ledgerling
npm run setup     # cài mọi package
npm run demo      # chạy cả hai và mở http://localhost:5174
```

Bấm **Try the demo** ở đó. Cơ sở dữ liệu nằm trong bộ nhớ, nên mọi thứ mất đi khi bạn dừng bằng `Ctrl+C`. Lần đầu tiên
máy sẽ tải chính MongoDB về: khoảng 100 MB trên macOS và Linux, 800 MB trên Windows.

### Yêu cầu khi cài đầy đủ

- **Node.js 24** (trường `engines` của cả hai package và file [.nvmrc](.nvmrc); dùng nvm thì chạy `nvm use 24`)
- **MongoDB**: một cluster [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) miễn phí, hoặc MongoDB server cài trên máy và chạy dạng replica set ([cách làm](docs/deployment.md#1-mongodb-atlas))
- Git, và mỗi phía một cửa sổ terminal

### Chạy với cơ sở dữ liệu của bạn

```bash
git clone https://github.com/minhtriqn05/ledgerling.git
cd ledgerling

# 1. API ở http://localhost:4000 (Swagger ở http://localhost:4000/api-docs)
cd server
npm ci
cp .env.example .env      # điền MONGODB_URI, JWT_SECRET và DEMO_PASSWORD
npm run seed              # tuỳ chọn: tạo tài khoản demo có dữ liệu mẫu
npm run dev

# 2. Ứng dụng ở http://localhost:5173 (ở terminal thứ hai)
cd client
npm ci
cp .env.example .env      # VITE_API_URL=http://localhost:4000/api
npm run dev
```

- `npm run seed` chỉ đụng tới document của người dùng demo (`demo@example.com`) nên chạy lại bao nhiêu lần cũng được; mỗi
  lần chạy sẽ dời ngày của dữ liệu mẫu về đến hôm nay. Chưa seed thì nút **Try the demo** trả về 503 `DEMO_UNAVAILABLE`.
- Chủ của trang chỉ tạo được từ terminal (không route nào làm được): `npm run make-admin -- you@example.com` trong
  `server/`. Chủ trao quyền quản trị cho người khác ngay trong app.

### Biến môi trường

**server/.env** (chép từ [server/.env.example](server/.env.example))

<!-- facts:env-server -->

| Tên | Bắt buộc | Ví dụ (giả) | Tác dụng |
|-----|----------|-------------|----------|
| `MONGODB_URI` | có | `mongodb+srv://user:password@cluster0.example.mongodb.net/ledgerling` | Chuỗi kết nối cơ sở dữ liệu |
| `JWT_SECRET` | có | `change-me-to-a-long-random-string` | Khoá ký token |
| `CLIENT_URL` | có | `http://localhost:5173` | Địa chỉ ứng dụng được CORS và Socket.IO cho phép, cách nhau bằng dấu phẩy |
| `PORT` | không | `4000` | Cổng của API (Render tự đặt) |
| `NODE_ENV` | không | `production` | Dùng trên Render; ẩn chi tiết lỗi validation của cơ sở dữ liệu |
| `DEMO_PASSWORD` | khi chạy `npm run seed` | `demo-password-123` | Mật khẩu tài khoản demo, ít nhất 6 ký tự |
| `RATE_LIMIT_OFF` | không | `true` | Tắt rate limit; chỉ dành cho API của test end-to-end |
| `RENDER_GIT_COMMIT` | Render tự đặt | – | `/api/health` hiển thị nó trong `version` |
| `LOG_LEVEL` | không | `info` (mặc định) | Server ghi log nhiều hay ít: `debug`, `info`, `warn` hoặc `error` |

<!-- /facts -->

Server không chịu khởi động, và báo rõ tên biến, khi thiếu `MONGODB_URI`, `JWT_SECRET` hoặc `CLIENT_URL`.

**client/.env** (chép từ [client/.env.example](client/.env.example))

<!-- facts:env-client -->

| Tên | Bắt buộc | Ví dụ (giả) | Tác dụng |
|-----|----------|-------------|----------|
| `VITE_API_URL` | có | `http://localhost:4000/api` | Base URL của API, kết thúc bằng `/api` |
| `VITE_SITE_URL` | không | `https://ledgerling.example.com` | Địa chỉ công khai cho link canonical và ảnh chia sẻ; mặc định là địa chỉ Vercel cấp cho bản build |
| `VITE_SHOWCASE` | không | `true` | Giữ trang `/showcase` (mọi thành phần dùng chung ở mọi trạng thái) trong bản build; `npm run dev` luôn có trang này |

<!-- /facts -->

### npm scripts

<!-- facts:scripts -->

| Thư mục | Script | Tác dụng |
|---------|--------|----------|
| root | `npm run setup` | Cài package cho API, ứng dụng và các bộ kiểm tra |
| root | `npm run demo` | Cả ứng dụng với dữ liệu mẫu và MongoDB trong bộ nhớ, mở luôn trên trình duyệt |
| root | `npm run ci:local` | Mọi bước của CI trong một bản sao sạch; `-- --quick` chạy ngay trong thư mục đang làm, bỏ trình duyệt và các ngày đặc biệt |
| root | `npm run docs:sync` | Ghi những gì code đang có vào tài liệu: bảng, sơ đồ và con số |
| root | `npm run docs:check` | Báo lỗi khi tài liệu khác với code, hoặc có link hỏng |
| root | `npm run docs:links` | Mở thử mọi địa chỉ có trong tài liệu và ứng dụng |
| root | `npm run repo:check` | Kiểm tra import, lock file, workflow và thông tin riêng tư |
| root | `npm run lint` | ESLint cho các script ở thư mục gốc |
| root | `npm run quality` | Code chép lại, import vòng, code không ai dùng, file quá dài |
| root | `npm run test:scripts` | Test cho chính các script này |
| root | `npm run perf` | Đo bằng trình duyệt thật xem app nhanh cỡ nào, với 5.000 giao dịch, trên màn hình rộng và trên điện thoại chậm |
| root | `npm run perf:api` | Đo API trả lời nhanh đến đâu với tài khoản 5.000 và 50.000 giao dịch |
| server | `npm start` | API chạy bằng Node (Render dùng lệnh này) |
| server | `npm run dev` | API tự khởi động lại khi lưu file |
| server | `npm run start:e2e` | API ở cổng 4100 với MongoDB trong bộ nhớ, cho Playwright và lệnh demo |
| server | `npm run make-admin -- <email>` | Cấp vai trò admin cho một tài khoản |
| server | `npm run seed` | Tạo hoặc làm mới tài khoản demo |
| server | `npm test` | Vitest + Supertest |
| server | `npm run test:coverage` | Các test đó, có ngưỡng coverage |
| server | `npm run test:dates` | Các test đó vào đêm giao thừa, ngày nhuận và các ngày dễ sai khác |
| server | `npm run lint` | ESLint, không cho phép cảnh báo nào |
| server | `npm run migrate` | Cho xem các migration đang chờ sẽ thay đổi gì; `-- --apply` để làm thật |
| server | `npm run typecheck` | Tìm chỗ sai kiểu dữ liệu (TypeScript) |
| server | `npm run demo:pack` | Đóng gói dữ liệu mẫu thành file để client hiện được khi chưa có server |
| client | `npm run dev` | Vite dev server ở cổng 5173 |
| client | `npm run build` | Build production vào `dist/` |
| client | `npm run size` | So dung lượng JavaScript của lần tải đầu với mức cho phép |
| client | `npm run preview` | Chạy thử bản build production |
| client | `npm run lint` | ESLint, không cho phép cảnh báo nào |
| client | `npm test` | Vitest + React Testing Library |
| client | `npm run test:coverage` | Các test đó, có ngưỡng coverage |
| client | `npm run test:dates` | Các test đó vào đêm giao thừa, ngày nhuận và các ngày dễ sai khác |
| client | `npm run test:e2e` | Playwright: lần lượt cả hai phần dưới đây |
| client | `npm run test:e2e:chromium` | Mọi test trình duyệt trên Chrome, máy tính và điện thoại |
| client | `npm run test:e2e:smoke` | Các test `@smoke` trên Firefox và WebKit |
| client | `npm run test:e2e:live` | Kiểm tra site đã deploy bằng một tài khoản tạm |
| client | `npm run i18n:check` | Mọi key có đủ ở mọi ngôn ngữ |
| client | `npm run og-image` | Tạo ảnh hiện khi chia sẻ link |
| client | `npm run terraces` | Vẽ lại ruộng bậc thang của trang giới thiệu |
| client | `npm run screenshots:docs` | Chụp lại các ảnh trong `docs/screenshots` |
| client | `npm run typecheck` | Tìm chỗ sai kiểu dữ liệu (TypeScript) |

<!-- /facts -->

## Kiểm thử

| Loại | Công cụ | Kết quả (<!-- facts:measured.date -->28/12/2026<!-- /facts -->) |
|------|---------|---------------------|
| Test API | Vitest, Supertest, mongodb-memory-server | **<!-- facts:server.tests -->1.197<!-- /facts --> test** trong <!-- facts:server.files -->73<!-- /facts --> file: mọi route, quyền sở hữu (404 với id của người khác), validation, giờ Việt Nam, đối chiếu số tiền, chạy đồng thời, index, và đối chiếu tài liệu với code |
| Coverage API | @vitest/coverage-v8 | **<!-- facts:server.lines -->94,7%<!-- /facts --> dòng, <!-- facts:server.branches -->91,3%<!-- /facts --> nhánh** (dưới 80% là fail) |
| Test đơn vị client | Vitest, React Testing Library, jsdom | **<!-- facts:client.tests -->2.245<!-- /facts --> test** trong <!-- facts:client.files -->228<!-- /facts --> file |
| Coverage client | @vitest/coverage-v8 | **<!-- facts:client.lines -->89,8%<!-- /facts --> dòng**; `src/utils` <!-- facts:client.utils -->94,5%<!-- /facts -->, `src/hooks` <!-- facts:client.hooks -->98,1%<!-- /facts --> (dưới 60% / 80% là fail) |
| End-to-end | Playwright trên bản build production | **<!-- facts:chrome.passed -->570<!-- /facts --> pass, <!-- facts:chrome.skipped -->36<!-- /facts --> bỏ qua** (test chỉ dành cho điện thoại hoặc chỉ cho máy tính) trên Chrome desktop + Pixel 7; **<!-- facts:smoke.passed -->79<!-- /facts --> pass** test `@smoke` trên Firefox + Safari iPhone 14 |
| Khả năng truy cập | axe-core trong Playwright | **0 lỗi mức serious hay critical** trên mọi trang (các trang sau đăng nhập ở cả hai giao diện), tấm ghi, chi tiết giao dịch, tour và ô tìm |
| Site thật | Playwright trên bản đã deploy | health, Swagger, ứng dụng và header của nó, demo, rate limit và luồng chính với một tài khoản tạm bị xoá khi xong |
| Tĩnh | ESLint, `i18n:check` | 0 cảnh báo ở cả hai phía; <!-- facts:languages -->8<!-- /facts --> ngôn ngữ × <!-- facts:keys -->1.515<!-- /facts --> key |

Test end-to-end tự khởi động API riêng với cơ sở dữ liệu trong bộ nhớ, nên không bao giờ đụng tới Atlas. Cách tổ chức
từng bộ test và cách chạy riêng một file: [docs/testing.md](docs/testing.md).

## Hiệu năng

- Mỗi trang là một file riêng; hộp thoại, biểu đồ, chuyển động, kết nối thời gian thực và mọi ngôn ngữ trừ tiếng Anh cũng
  vậy. Chúng chỉ tải khi cần hoặc khi trình duyệt đang rảnh: trang đầu tiên chỉ cần khoảng **<!-- facts:build.firstLoad -->200 kB<!-- /facts --> JavaScript đã gzip** (trước đây 370 kB).
- Các câu trả lời của API được giữ lại, trong bộ nhớ và trên máy (TanStack Query, IndexedDB; kết quả tìm kiếm và trang Admin
  chỉ trong bộ nhớ). Chúng được hỏi lại khi có thứ vừa làm chúng thay đổi, hoặc sau mười phút (30 giây khi không có kết nối
  thời gian thực). Trang Tổng quan là một request thay vì sáu, và nhiều nhất 15 lệnh MongoDB thay vì 50.
- React Compiler giữ nguyên những gì không đổi, không vẽ lại. Hai font là file của ứng dụng, cắt theo bộ chữ, nên không phải
  hỏi website nào khác.
- `npm run perf` đo tất cả những điều này trong trình duyệt thật với 5.000 giao dịch: [docs/testing.md](docs/testing.md).
- API nén response (gzip), và mọi danh sách, mọi phép kiểm tra đều đi qua index (`server/src/core/db/indexes.test.js` kiểm tra
  các truy vấn chính bằng `explain()`).
- Lighthouse, lần truy cập đầu trên bản build production (<!-- facts:lighthouse.date -->28/12/2026<!-- /facts -->): hiệu năng trên máy tính là **<!-- facts:lighthouse.welcome.desktop -->100<!-- /facts -->** cho `/welcome` và
  **<!-- facts:lighthouse.dashboard.desktop -->98<!-- /facts -->** cho Dashboard; trên điện thoại giả lập chậm là **<!-- facts:lighthouse.welcome.phone -->98–99<!-- /facts -->** và **<!-- facts:lighthouse.dashboard.phone -->69–75<!-- /facts -->**.
  `/welcome` là HTML có sẵn từ máy chủ, còn Dashboard được vẽ bằng JavaScript. Đây là số thấp nhất của ba lần đo, riêng
  điện thoại là thấp nhất và cao nhất. Accessibility, Best Practices và SEO đều **100**.

## Khả năng truy cập

- axe-core chạy trên mọi trang trong bộ test end-to-end, các trang sau đăng nhập ở cả hai giao diện: không cho phép
  lỗi mức serious hay critical.
- Mọi màu chữ đạt tương phản WCAG AA (4.5:1) trên nền của nó; màu không bao giờ là tín hiệu duy nhất (số tiền có `+` /
  `−`, ngân sách có phần trăm, trạng thái khác có biểu tượng hoặc chữ, phần tiết kiệm trong biểu đồ theo ngày có sọc).
- Dùng được hoàn toàn bằng bàn phím: link bỏ qua menu, focus nhìn thấy được, focus quay về nút đã mở hộp thoại, phím tắt.
- Mọi chuyển động tuân theo `prefers-reduced-motion`.

## Bảo mật

- Mật khẩu và mã khôi phục được băm bằng bcrypt; đăng nhập và quên mật khẩu mất cùng một khoảng thời gian, trả lời cùng một câu
  dù email có tồn tại hay không. Sai mã khôi phục năm lần trong 15 phút thì phải chờ.
- Một phiên dài 90 ngày tính từ lần dùng cuối.
- JWT có hạn dùng và số phiên bản token: đổi mật khẩu, "đăng xuất mọi thiết bị" hoặc tài khoản bị khoá đều làm mọi token
  cũ mất hiệu lực và đóng các kết nối thời gian thực của nó.
- Mọi route kiểm tra dữ liệu vào và bỏ các field lạ; toán tử MongoDB trong body hay query bị từ chối; kích thước body có
  giới hạn (100 kB, 300 kB khi nhập CSV, 200 kB cho ảnh).
- Mọi truy vấn chỉ trong phạm vi người dùng đang đăng nhập: id của người khác trả về 404, nên id không tiết lộ gì.
- Header của helmet, danh sách CORS cho phép, rate limit theo địa chỉ (20 lần đăng nhập sai, 60 tài khoản mới và 3.000
  request trong 15 phút: đủ cho cả lớp dùng chung một Wi-Fi), và không có stack trace trong response lỗi.
- Đăng xuất, phiên hết hạn và đổi mật khẩu có hiệu lực ngay ở mọi tab đang mở của trình duyệt.
- Quản trị viên thấy một tài khoản có bao nhiêu dữ liệu, không thấy nội dung. Xoá, trao quyền và cấp link đều phải gõ lại mật
  khẩu, không ai đụng được vào chủ trang, và việc nào cũng vào nhật ký.
- Tin nhắn chỉ đi tới bốn dịch vụ của trình duyệt (Google, Mozilla, Microsoft, Apple), mã hoá riêng cho từng máy; khoá riêng của
  máy chủ được cất dưới dạng mã hoá.
- File CSV xuất ra được chống formula injection; ảnh tải lên được kiểm tra theo kiểu file thật.
- Báo lỗ hổng một cách riêng tư: [SECURITY.md](SECURITY.md).

## Đa ngôn ngữ

- Ứng dụng có <!-- facts:languages -->8<!-- /facts --> ngôn ngữ: <!-- facts:languages.names -->English, Tiếng Việt, Français, Deutsch, Español, 中文（简体）, 日本語, 한국어<!-- /facts -->. Tiếng Anh là mặc định và là bản gốc của các bản khác.
- i18next; lần đầu mở, ứng dụng theo ngôn ngữ của máy nếu có trong danh sách, không có thì tiếng Anh. Lựa chọn được lưu trong `localStorage` và trong tuỳ chọn của người dùng,
  `<html lang>` đổi theo. Tiếng Trung, Nhật, Hàn chuyển sang font hệ thống của chữ viết đó.
- Ngày và số đi qua `Intl` (`client/src/utils/format.ts`); số tiền luôn là VND, viết `2.000.000đ` trong tiếng Việt và
  `2,000,000 ₫` trong tiếng Anh.
- Danh mục mặc định và ví đầu tiên của tài khoản mới được đặt tên theo ngôn ngữ của ứng dụng.
- API trả lời bằng tiếng Anh kèm `code` cố định, và ứng dụng hiển thị bản dịch của mã đó.
- `npm run i18n:check` báo lỗi khi thiếu key ở bất kỳ ngôn ngữ nào; một test phía server kiểm tra mọi mã lỗi API đều có
  bản dịch.

## Triển khai

| Phần | Nơi chạy | Thiết lập |
|------|----------|-----------|
| API | Web service trên [Render](https://render.com) | root `server`, build `npm ci`, start `npm start`, Node 24 theo `engines`, biến môi trường như bảng trên |
| Ứng dụng | [Vercel](https://vercel.com) | root `client`, framework Vite, build `npm run build`, output `dist`, `VITE_API_URL` |
| Cơ sở dữ liệu | [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) | cluster M0 miễn phí, một database user cho API, mở network access cho Render |

Push lên `main` là cả hai phía tự deploy. Từng bước, kể cả cách deploy lại và quay về bản cũ:
[docs/deployment.md](docs/deployment.md).

## CI/CD

| Workflow | Khi nào | Làm gì |
|----------|---------|--------|
| [ci.yml](.github/workflows/ci.yml) | mỗi pull request vào `main`, mỗi push lên `main`, hoặc chạy tay | kiểm tra tài liệu, repo và code sạch; lint và test có coverage ở cả hai phía; build ứng dụng và kiểm tra dung lượng; chạy lại test đơn vị vào các ngày dễ sai ở hai múi giờ; Playwright trên Chrome chia bốn phần (mọi test) và trên Firefox + WebKit (`@smoke`); cuối cùng là **CI passed**, chỉ xanh khi mọi job đều xanh |
| [live-smoke.yml](.github/workflows/live-smoke.yml) | sau mỗi push lên `main`, hoặc chạy tay | chờ đến khi Render chạy commit mới (`/api/health` hiển thị nó) và Vercel deploy xong commit đó, rồi chạy `npm run test:e2e:live` |

`npm run ci:local` chạy đúng các bước đó trên máy bạn trước khi push. Không cần secret nào: test dùng MongoDB trong bộ
nhớ, còn test site thật tự tạo tài khoản tạm.

## Cấu trúc thư mục

<!-- facts:tree -->

```text
ledgerling/
├── .github/            workflow CI và live-smoke, mẫu issue, mẫu pull request
├── client/             ứng dụng React (Vite)
│   ├── e2e/            test Playwright (e2e/live/ kiểm tra site đã deploy)
│   ├── public/         icon, ảnh chia sẻ, robots.txt
│   ├── scripts/        kiểm tra i18n, địa chỉ site, ảnh chia sẻ
│   ├── src/
│   │   ├── api/        mọi lời gọi API (một lớp mỏng trên fetch)
│   │   ├── data/       mọi câu trả lời được giữ lại: câu hỏi, thay đổi sau khi ghi, bản sao trên máy
│   │   ├── components/ UI dùng chung: Page, Scene, Entry, Button, Modal, Select, DatePicker, Tour...
│   │   ├── config/     menu, câu hỏi của từng trang, các mục của Cài đặt
│   │   ├── context/    đăng nhập, giao diện, toast, socket thời gian thực, thay đổi chưa lưu
│   │   ├── hooks/      React hook dùng lại
│   │   ├── i18n/       cấu hình i18next
│   │   ├── locales/    en.json (bản gốc) và các bản dịch
│   │   ├── pages/      mỗi trang một file hoặc một thư mục
│   │   ├── styles/     palette, tokens, parts: mọi màu, font và khoảng cách
│   │   ├── utils/      định dạng, ngày giờ Việt Nam, CSV, bộ phân tích nhập nhanh...
│   │   ├── assets/     avatar, font và ảnh của trang giới thiệu
│   │   ├── test/       thiết lập cho test đơn vị
│   │   ├── demo/       bản dùng thử của trang giới thiệu, chạy được khi server chưa thức
│   │   └── outbox/     những gì nhập khi mất mạng, giữ tới khi server nhận
│   └── api/            hàm đánh thức API để kịp giờ nhắc
├── server/             API Express
│   ├── src/
│   │   ├── scripts/    make-admin
│   │   ├── core/       phần mọi tính năng cùng dùng: HTTP, database, đăng nhập, tiền, thời gian, sự kiện, việc nền
│   │   ├── migrations/ các lần đổi dữ liệu đã lưu, mỗi lần một file có số thứ tự
│   │   └── modules/    mỗi tính năng một thư mục: model, schema, service, route và test
│   └── tests/          Vitest + Supertest
├── docs/               kiến trúc, cơ sở dữ liệu, API, kiểm thử, triển khai, ảnh chụp, tài sản hình ảnh
└── scripts/            chạy cả CI trên máy bạn, ghi tài liệu từ code
```

<!-- /facts -->

## Giới hạn hiện tại

- Mọi số tiền là VND, chưa có loại tiền khác.
- API được viết cho một máy chủ: rate limit đếm trong bộ nhớ của máy đó.
- Dự án chạy trên các gói miễn phí. Sau 15 phút không có ai truy cập thì máy chủ ngủ, nên thông báo có thể tới trễ trong vòng một
  giờ; kho dữ liệu có 0,5 GB, đầy từ 80% thì tạm ngưng nhận tài khoản mới cho tới khi có chỗ.
- iPhone chỉ nhận thông báo khi ứng dụng đã được thêm vào Màn hình chính; đó là quy định của iOS.

Câu hỏi và ý tưởng xin gửi vào [Issues](https://github.com/minhtriqn05/ledgerling/issues); đọc
[CONTRIBUTING.md](CONTRIBUTING.md) trước nhé.

## Tác giả

**Nguyễn Minh Trí** · [github.com/minhtriqn05/ledgerling](https://github.com/minhtriqn05/ledgerling)

## Ghi nhận

- [React](https://react.dev), [Vite](https://vite.dev), [React Router](https://reactrouter.com),
  [TanStack Query](https://tanstack.com/query), [idb](https://github.com/jakearchibald/idb),
  [i18next](https://www.i18next.com), [motion](https://motion.dev),
  [vite-plugin-pwa](https://vite-pwa-org.netlify.app) và [PapaParse](https://www.papaparse.com) ở phía client.
- [Express](https://expressjs.com), [Mongoose](https://mongoosejs.com), [Socket.IO](https://socket.io),
  [zod](https://zod.dev), [pino](https://getpino.io), [helmet](https://helmet.js.org) và
  [bcrypt.js](https://github.com/dcodeIO/bcrypt.js) ở phía server.
- [Vitest](https://vitest.dev), [Testing Library](https://testing-library.com), [Playwright](https://playwright.dev),
  [axe-core](https://github.com/dequelabs/axe-core) và
  [mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server) cho phần kiểm thử.
- [React Bits](https://reactbits.dev), [GSAP](https://gsap.com) và [Lenis](https://lenis.dev): các
  demo của họ là nguồn cảm hứng cho chuyển động của trang giới thiệu. Bản thân ứng dụng dùng `motion` và CSS; không thư
  viện nào trong ba cái này được đóng gói vào app.
- Icon: phần lớn icon nét được vẽ theo [Lucide](https://lucide.dev) (giấy phép ISC). Font:
  [Manrope](https://fonts.google.com/specimen/Manrope), nằm sẵn trong dự án cùng giấy phép
  [SIL Open Font License](client/src/assets/fonts/manrope-OFL.txt).
- Badge từ [Shields.io](https://shields.io). Logo được vẽ tay bằng SVG cho dự án này ([docs/brand](docs/brand/README.md)).

## Giấy phép

[MIT](LICENSE) © 2026 Nguyễn Minh Trí

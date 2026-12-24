# Bài 2: HTML

> Tương ứng **Lec 2 – HTML**. HTML là *bộ xương* của trang web: nó mô tả **cấu trúc và ý nghĩa** nội dung, không phải giao diện (đó là việc của CSS) hay hành vi (việc của JavaScript).

## 1. Kiến thức cốt lõi

### HTML không phải ngôn ngữ lập trình

HTML là **ngôn ngữ đánh dấu** (markup): nó không có biến, vòng lặp hay điều kiện. Trình duyệt *parse* HTML thành cây DOM rồi hiển thị.

| | HTML | CSS | JavaScript |
|---|---|---|---|
| Vai trò | Cấu trúc (bộ xương) | Trình bày (làn da) | Tương tác (bộ não) |

### Cấu trúc một tài liệu

```html
<!DOCTYPE html>              <!-- không phải thẻ: báo cho trình duyệt đây là HTML5 -->
<html lang="vi">             <!-- gốc của tài liệu; lang giúp trình đọc màn hình & SEO -->
  <head>                     <!-- thông tin cho trình duyệt, không hiển thị -->
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Tiêu đề tab</title>
  </head>
  <body>                     <!-- nội dung hiển thị -->
    <p>Hello world!</p>
  </body>
</html>
```

### Thẻ và phần tử (element)

- **Thẻ** là phần nằm trong dấu `< >`; đa số đi theo cặp mở/đóng: `<p>...</p>`. Một số thẻ rỗng: `<img>`, `<br>`, `<hr>`, `<input>`, `<meta>`.
- **Phần tử** gồm thẻ mở, nội dung và thẻ đóng. Phần tử có thể lồng nhau: `<p>Chữ <b>đậm</b></p>`.
- **Thuộc tính** (attribute) bổ sung thông tin cho thẻ: `<img src="a.png" alt="Mô tả ảnh" width="300">`.

### Block và inline

| Thẻ | Loại | Hành vi |
|---|---|---|
| `<p>`, `<div>`, `<h1>`–`<h6>`, `<ul>`, `<section>` | block | xuống dòng mới, rộng hết chiều ngang |
| `<span>`, `<a>`, `<strong>`, `<em>`, `<img>` | inline | nằm trên cùng dòng với chữ |

### Các thẻ cơ bản

- Tiêu đề `<h1>`…`<h6>` (mỗi trang chỉ nên có **một** `<h1>`). Đoạn văn `<p>`, xuống dòng `<br>`, đường kẻ `<hr>`.
- Danh sách: `<ul>` (không thứ tự), `<ol>` (có thứ tự), mỗi mục là `<li>`; danh sách định nghĩa `<dl><dt><dd>`.
- Liên kết `<a href="...">`. Đường dẫn **tuyệt đối** (`https://...`) hoặc **tương đối** (`/css/a.css`, `img/b.png`).
- Ảnh `<img src alt width height>`. **`alt` bắt buộc** để trình đọc màn hình đọc được, hiển thị khi ảnh lỗi, và tốt cho SEO.
- Bảng: `<table>`, `<tr>` (hàng), `<th>` (ô tiêu đề), `<td>` (ô), cùng `<caption>`, `<thead>`, `<tbody>`.
- Đa phương tiện: `<audio>`, `<video controls>`, `<iframe>`, không cần plugin.

### Form: thu thập dữ liệu người dùng

```html
<form action="/submit" method="POST">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" required />

  <input type="radio" name="gender" value="male" /> Nam     <!-- cùng name = cùng nhóm, chọn 1 -->
  <input type="radio" name="gender" value="female" /> Nữ
  <input type="checkbox" name="hobby" value="music" /> Âm nhạc  <!-- chọn nhiều -->

  <select name="city"><option value="hn">Hà Nội</option></select>
  <textarea name="bio" rows="3"></textarea>

  <button type="submit">Gửi</button>   <!-- submit | reset | button -->
</form>
```

- `action` là URL nhận dữ liệu. `method` có hai giá trị: `GET` (dữ liệu nằm trên URL, ai cũng thấy, dùng cho tìm kiếm) và `POST` (dữ liệu nằm trong body, dùng cho đăng nhập hoặc tạo mới).
- `<label for="id">` gắn nhãn với ô nhập: bấm vào nhãn thì con trỏ nhảy vào ô, và trình đọc màn hình đọc đúng tên ô.
- **Validation HTML5** (không cần JS): `required`, `type="email"`, `pattern="[0-9]{5}"`, `min`/`max`, `minlength`/`maxlength`.

### Semantic HTML

Dùng thẻ **có ý nghĩa** thay vì `<div>` cho mọi thứ:

```html
<header>…</header>   <!-- đầu trang/đầu section -->
<nav>…</nav>         <!-- điều hướng -->
<main>…</main>       <!-- nội dung chính, 1 lần/trang -->
<article>…</article> <!-- nội dung độc lập (1 bài viết, 1 task) -->
<section>…</section> <!-- nhóm nội dung có tiêu đề -->
<aside>…</aside>     <!-- nội dung phụ -->
<footer>…</footer>
<figure><img …><figcaption>Chú thích</figcaption></figure>
```

Thẻ inline có nghĩa: `<strong>` (quan trọng, khác `<b>` chỉ in đậm), `<em>` (nhấn giọng, khác `<i>`), `<time datetime="2026-12-31">`, `<mark>`, `<code>`, `<abbr>`.

Lợi ích: code dễ đọc, **công cụ tìm kiếm hiểu nội dung tốt hơn (SEO)**, và hỗ trợ người khiếm thị (accessibility).

### SEO cơ bản

- `<title>` riêng cho từng trang, mô tả đúng nội dung, khoảng 50–60 ký tự.
- `<meta name="description">` khoảng 140–160 ký tự, hiện dưới tiêu đề trong kết quả Google.
- Cấu trúc heading logic: một `<h1>`, sau đó `<h2>`, `<h3>`...
- URL dễ đọc: `/coffee-guide` tốt hơn `/page?id=1234`.
- Text của link mô tả rõ đích đến (tránh "bấm vào đây"); ảnh có `alt`.
- **JSON-LD** là dữ liệu có cấu trúc giúp Google hiểu "đây là một ứng dụng/bài viết/sản phẩm" và hiển thị *rich result*.

## 2. Trong TaskFlow

> Frontend viết bằng **JSX** (bài 6), cú pháp gần giống HTML nhưng có vài khác biệt: `class` viết thành `className`, `for` viết thành `htmlFor`, và mọi thẻ phải được đóng (`<input />`).

| Kiến thức | Xem ở đâu |
|---|---|
| Khung tài liệu, `lang="vi"`, meta viewport, title, meta description, JSON-LD | [frontend/index.html](../frontend/index.html) |
| `<header>`, `<nav aria-label>`, `<main>`, `<footer>` | [components/Layout.jsx](../frontend/src/components/Layout.jsx) |
| Một `<h1>` mỗi trang, `<section>` + `<article>` cho từng tính năng | [pages/HomePage.jsx](../frontend/src/pages/HomePage.jsx) |
| Mỗi task là một `<article>`, thông tin là `<ul>`, ngày là `<time dateTime>` | [components/TaskCard.jsx](../frontend/src/components/TaskCard.jsx) |
| Form dùng **validation HTML5** (`required`, `type="email"`) | [pages/LoginPage.jsx](../frontend/src/pages/LoginPage.jsx) |
| `<label htmlFor>` + `id`, đủ các loại input: text, textarea, select, date | [components/TaskForm.jsx](../frontend/src/components/TaskForm.jsx), [FormField.jsx](../frontend/src/components/FormField.jsx) |
| `<title>` thay đổi theo từng trang | [hooks/useDocumentTitle.js](../frontend/src/hooks/useDocumentTitle.js) |
| Accessibility: `aria-label`, `aria-invalid`, `role="alert"`, `role="status"` | `TaskCard.jsx`, `Alert.jsx`, `Spinner.jsx` |

## 3. Tự kiểm tra

<details><summary>1. Vì sao HTML không phải ngôn ngữ lập trình?</summary>

Vì HTML không có biến, điều kiện, vòng lặp hay khả năng tính toán; nó chỉ *mô tả* cấu trúc nội dung để trình duyệt hiển thị.
</details>

<details><summary>2. Form gửi bằng GET và POST khác nhau thế nào? Form đăng nhập nên dùng cái nào?</summary>

GET nối dữ liệu vào URL (`?email=...&password=...`), nên dữ liệu bị lưu trong lịch sử trình duyệt, log server, và có giới hạn độ dài. POST gửi dữ liệu trong body. Form đăng nhập phải dùng **POST** (và HTTPS). GET phù hợp cho tìm kiếm/lọc vì URL chia sẻ được.
</details>

<details><summary>3. Phân biệt &lt;main&gt;, &lt;article&gt;, &lt;section&gt;.</summary>

`<main>`: nội dung chính, duy nhất trong trang. `<article>`: nội dung độc lập, tách ra vẫn có nghĩa (một bài viết, một task), có thể có nhiều. `<section>`: nhóm nội dung cùng chủ đề, thường có heading riêng.
</details>

<details><summary>4. &lt;b&gt; và &lt;strong&gt; khác nhau gì? Khi muốn căn giữa chữ thì dùng &lt;center&gt; được không?</summary>

`<b>` chỉ in đậm về mặt hình thức; `<strong>` mang nghĩa "nội dung quan trọng" (trình đọc màn hình sẽ nhấn mạnh). `<center>` đã bị loại bỏ (deprecated): việc trình bày phải giao cho CSS (`text-align: center`).
</details>

<details><summary>5. Vì sao radio button cần cùng thuộc tính name?</summary>

Các radio cùng `name` tạo thành một nhóm, trình duyệt chỉ cho chọn **một** trong nhóm. Khác `name` thì mỗi nút là một nhóm riêng và có thể chọn tất cả.
</details>

## 4. Bài tập

1. **(HTML thuần)** Viết file `register.html` không dùng React, có đủ: họ tên, email, mật khẩu, giới tính (radio), sở thích (checkbox), thành phố (select), giới thiệu (textarea), ngày sinh (`type="date"` với `min`/`max`), nút submit và reset. Thử bấm submit khi bỏ trống để xem validation của trình duyệt.
2. Mở trang chủ TaskFlow, bấm F12 → **Lighthouse** → chạy phần *SEO* và *Accessibility*. Đọc các gợi ý rồi sửa thử.
3. Thêm vào [HomePage.jsx](../frontend/src/pages/HomePage.jsx) một section "Câu hỏi thường gặp" dùng `<details><summary>` (giống chính tài liệu này) với 3 câu hỏi.

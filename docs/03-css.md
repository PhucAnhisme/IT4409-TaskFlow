# Bài 3: CSS

> Tương ứng **Lec 3 – CSS**. Toàn bộ giao diện TaskFlow nằm trong **một file CSS thuần**: [frontend/src/styles/global.css](../frontend/src/styles/global.css). Project cố ý không dùng framework để bạn thấy rõ từng kỹ thuật. Cuối bài có phần so sánh với Tailwind.

## 1. Kiến thức cốt lõi

### Ba cách nhúng CSS

| Cách | Ví dụ | Phạm vi | Khi nào dùng |
|---|---|---|---|
| Inline | `<p style="color:red">` | 1 phần tử | giá trị động (TaskFlow dùng cho thanh tiến độ: `style={{ width: '33%' }}`) |
| Internal | `<style>` trong `<head>` | 1 trang | demo nhỏ |
| External | `<link rel="stylesheet" href="a.css">` | nhiều trang | **cách chuẩn** cho dự án thật |

Cú pháp: `selector { thuộc-tính: giá-trị; }`

### Selector

| Selector | Ví dụ | Chọn |
|---|---|---|
| Tất cả | `*` | mọi phần tử |
| Thẻ | `p` | mọi `<p>` |
| Class | `.btn` | `class="btn"` |
| ID | `#title` | `id="title"` |
| Hậu duệ | `.task-title a` | `<a>` nằm **bất kỳ đâu** trong `.task-title` |
| Con trực tiếp | `.main-nav > a` | `<a>` là **con trực tiếp** của `.main-nav` |
| Anh em liền kề | `h1 + p` | `<p>` ngay sau `<h1>` |
| Thuộc tính | `input[aria-invalid='true']`, `a[href^="https"]`, `img[src$=".png"]` | theo giá trị thuộc tính |
| Pseudo-class (trạng thái/vị trí) | `:hover`, `:focus`, `:active`, `:first-child`, `:nth-child(2)`, `:disabled` | |
| Pseudo-element (một *phần* của phần tử) | `::before`, `::after`, `::first-letter` | |

### Cascade và Specificity: style nào thắng?

Khi nhiều rule cùng áp vào một phần tử, độ ưu tiên giảm dần như sau:

1. `!important` (hạn chế dùng)
2. Inline style
3. ID `#x`
4. Class `.x`, thuộc tính `[x]`, pseudo-class `:hover`
5. Thẻ `p`, pseudo-element `::before`
6. `*` và `:where()` (độ ưu tiên bằng 0)

Nếu độ ưu tiên bằng nhau thì **rule viết sau thắng**. Ví dụ `.btn-primary:hover:not(:disabled)` có 3 thành phần cấp class nên thắng `.btn-primary`.

### Đơn vị

- Tuyệt đối: `px` (phổ biến nhất), `pt` và `cm` (dùng khi in).
- Tương đối: `%` (theo phần tử cha), `em` (theo cỡ chữ của cha), **`rem`** (theo cỡ chữ của `<html>`, mặc định 16px), `vw`/`vh` (theo 1% kích thước khung nhìn).
- `clamp(min, ưu tiên, max)`: chữ tự co giãn theo màn hình nhưng có giới hạn trên và dưới. TaskFlow dùng cho `h1`.

### Box model

```
┌───────────── margin ─────────────┐
│ ┌────────── border ────────────┐ │
│ │ ┌──────── padding ─────────┐ │ │
│ │ │        content           │ │ │
│ │ └──────────────────────────┘ │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```

- Mặc định (`content-box`): `width: 300px; padding: 20px; border: 5px` cho tổng chiều rộng **350px**.
- `box-sizing: border-box`: `width` **đã bao gồm** padding và border, nên tổng đúng bằng 300px. Gần như mọi dự án đều đặt `*, *::before, *::after { box-sizing: border-box; }`.

### display và position

- `display`: `block` / `inline` (không đặt được width/height) / `inline-block` / `none` (biến mất khỏi layout; khác `visibility: hidden`, vốn vẫn giữ chỗ) / `flex` / `grid`.
- `position`:
  - `static` (mặc định).
  - `relative`: dịch so với vị trí gốc.
  - `absolute`: định vị theo tổ tiên gần nhất có `position` khác `static`.
  - `fixed`: dính vào màn hình.
  - `sticky`: cuộn bình thường cho tới ngưỡng thì dính lại. Header của TaskFlow dùng `sticky`.

### CSS Variables

```css
:root { --c-primary: #4f46e5; }
.btn-primary { background: var(--c-primary); }
[data-theme='dark'] { --c-primary: #818cf8; }  /* đổi biến => mọi chỗ đổi theo */
```

Chế độ tối của TaskFlow chỉ là **đổi giá trị biến** khi `<html data-theme="dark">`.

### Responsive design

1. **Meta viewport** (đã có trong `index.html`), nếu thiếu thì điện thoại sẽ thu nhỏ cả trang desktop.
2. **Ảnh linh hoạt**: `img { max-width: 100%; height: auto; }`.
3. **Đơn vị tương đối**: `rem`, `%`, `fr`, `clamp()`.
4. **Media query**:
   ```css
   /* Mobile-first: viết CSS cho mobile trước, rồi "nâng cấp" cho màn lớn */
   .stats { grid-template-columns: repeat(2, 1fr); }
   @media (min-width: 577px) { .stats { grid-template-columns: repeat(3, 1fr); } }
   @media (min-width: 993px) { .stats { grid-template-columns: repeat(5, 1fr); } }
   @media print { .btn { display: none; } }
   ```

### Flexbox (1 chiều) và Grid (2 chiều)

```css
/* Flexbox: xếp theo MỘT hàng HOẶC một cột */
.header-inner {
  display: flex;
  justify-content: space-between; /* căn theo trục chính (ngang) */
  align-items: center;            /* căn theo trục phụ (dọc) */
  flex-wrap: wrap;                /* hết chỗ thì xuống dòng */
  gap: 1rem;
}
.form-field { flex: 1 1 160px; }  /* flex-grow flex-shrink flex-basis */

/* Grid: hàng VÀ cột cùng lúc */
.app-shell { display: grid; grid-template-rows: auto 1fr auto; } /* header | main | footer */
.feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); /* tự tính số cột */
  gap: 1rem;
}
```

| | Flexbox | Grid |
|---|---|---|
| Chiều | 1 chiều | 2 chiều |
| Hợp với | thanh điều hướng, hàng nút, căn giữa | bố cục trang, lưới thẻ |

## 2. Trong TaskFlow

Mở [global.css](../frontend/src/styles/global.css). File được chia thành 9 phần có đánh số:

| Phần | Kỹ thuật |
|---|---|
| 1. CSS Variables | biến màu, theme sáng/tối bằng `[data-theme='dark']` |
| 2. Reset | `box-sizing: border-box`, `:focus-visible`, `img { max-width: 100% }`, `clamp()` |
| 3. Layout | Grid `auto 1fr auto` cho khung trang, `position: sticky` cho header, Flexbox cho menu |
| 4. Buttons | pseudo-class `:hover`, `:active`, `:disabled`, `:not()` |
| 6. Forms | `::before` để chèn icon ⚠, attribute selector `[aria-invalid='true']`, `flex: 1 1 160px` |
| 7. Home | `repeat(auto-fit, minmax(...))` (responsive mà không cần media query), chữ gradient |
| 8. Tasks | `:first-child` + `grid-column: 1 / -1` (ô chiếm cả hàng), viền màu theo độ ưu tiên |
| 9. Responsive | media query mobile-first, `prefers-reduced-motion`, `@media print` |

Thử ngay: F12 → bấm biểu tượng điện thoại (Toggle device toolbar) → kéo chiều rộng màn hình để xem các ô thống kê đổi từ 2 cột sang 3 rồi 5 cột.

### Nếu dùng Tailwind CSS thì sao?

Tailwind là framework **utility-first**: thay vì viết class riêng, bạn ghép các class tiện ích có sẵn ngay trong HTML.

```jsx
// CSS thuần (TaskFlow)                       // Tailwind tương đương
<button className="btn btn-primary">          <button className="inline-flex items-center px-4 py-2 rounded-lg
                                                font-semibold bg-indigo-600 text-white hover:bg-indigo-700">
```

Tiền tố responsive `sm:` (≥640px), `md:` (≥768px), `lg:` (≥1024px): `grid-cols-2 md:grid-cols-3 lg:grid-cols-5`. Tailwind giúp làm nhanh, nhưng **hiểu CSS thuần trước** thì mới dùng Tailwind tốt.

## 3. Tự kiểm tra

<details><summary>1. Phần tử có width: 300px; padding: 20px; border: 5px. Chiều rộng thực tế là bao nhiêu (content-box và border-box)?</summary>

content-box: 300 + 2×20 + 2×5 = **350px**. border-box: **300px** (content tự co lại còn 250px).
</details>

<details><summary>2. Rule nào thắng: `#nav a { color: red }` hay `.menu .link:hover { color: blue }` khi hover?</summary>

So độ ưu tiên theo dạng (ID, class, thẻ). `#nav a` = (1, 0, 1); `.menu .link:hover` = (0, 3, 0). ID được so trước nên **`#nav a` thắng**: chữ màu đỏ.
</details>

<details><summary>3. em và rem khác nhau thế nào?</summary>

`em` tính theo font-size của **phần tử cha** nên bị cộng dồn khi lồng nhau. `rem` tính theo font-size của **phần tử gốc `<html>`** nên ổn định, dễ đoán.
</details>

<details><summary>4. display: none khác visibility: hidden thế nào?</summary>

`display: none` gỡ phần tử khỏi layout (không chiếm chỗ). `visibility: hidden` chỉ ẩn đi, phần tử vẫn chiếm chỗ.
</details>

<details><summary>5. Khi nào dùng Flexbox, khi nào dùng Grid?</summary>

Flexbox cho bố cục **một chiều** (một hàng nút, thanh menu, căn giữa). Grid cho bố cục **hai chiều** (khung trang có header/sidebar/content/footer, lưới thẻ).
</details>

<details><summary>6. "Mobile-first" là gì?</summary>

Viết CSS mặc định cho màn hình nhỏ, rồi dùng `@media (min-width: ...)` để bổ sung cho màn hình lớn hơn. Cách này giúp CSS trên mobile gọn hơn và buộc bạn ưu tiên nội dung quan trọng.
</details>

## 4. Bài tập

1. Đổi màu chủ đạo của TaskFlow bằng cách sửa **đúng 2 dòng** trong `:root` và `[data-theme='dark']`.
2. Thêm hiệu ứng: khi hover vào `.task-card` thì thẻ nổi lên 2px và đổ bóng đậm hơn (gợi ý: `transform`, `box-shadow`, `transition`).
3. Thêm theme thứ ba "sepia": thêm khối `[data-theme='sepia'] { ... }`, rồi sửa [ThemeContext.jsx](../frontend/src/context/ThemeContext.jsx) để nút bấm xoay vòng light → dark → sepia.
4. (FreeCodeCamp, như slide gợi ý) Làm bài *Build a Personal Portfolio Webpage* bằng HTML + CSS thuần, có responsive.

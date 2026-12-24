# Bài 4: JavaScript cơ bản

> Tương ứng **Lec 4 – JavaScript**. JavaScript là ngôn ngữ duy nhất chạy trực tiếp trong trình duyệt, và nhờ Node.js nó cũng chạy được ở server. TaskFlow viết **100% bằng JavaScript**, cả frontend lẫn backend.

## 1. Kiến thức cốt lõi

### JavaScript là gì?

- Ngôn ngữ **động** (kiểu dữ liệu xác định lúc chạy), **dựa trên prototype**, **đơn luồng**, hướng sự kiện.
- Được thông dịch kết hợp **biên dịch JIT** (V8 của Chrome/Node, SpiderMonkey của Firefox).
- Chạy ở khắp nơi: trình duyệt, server (Node.js), mobile (React Native), desktop (Electron).
- Không liên quan đến Java. Tên "JavaScript" chỉ là chiêu marketing năm 1995 (trước đó tên là Mocha, rồi LiveScript).
- **Thư viện** thì *bạn gọi nó* (React, Axios). **Framework** thì *nó gọi bạn* (Angular, Express): bạn viết các hàm để framework gọi.

### Nhúng JS vào HTML

```html
<button onclick="alert('Hi')">Inline</button>  <!-- tránh dùng -->
<script>/* internal */</script>
<script src="main.js"></script>                 <!-- external: nên dùng -->
<script type="module" src="main.js"></script>   <!-- ES module, tự động defer -->
```

Đặt `<script>` cuối `<body>` (hoặc dùng `defer`/`type="module"`) vì script chặn việc parse HTML, và lúc script chạy thì DOM phía dưới chưa tồn tại.

### var, let, const

| | `var` | `let` | `const` |
|---|---|---|---|
| Phạm vi | hàm | khối `{}` | khối `{}` |
| Hoisting | có, giá trị là `undefined` | có, nhưng nằm trong *Temporal Dead Zone* (truy cập trước khai báo gây lỗi) | như `let` |
| Khai báo lại | được | không | không |
| Gán lại | được | được | **không** |
| Gắn vào `window` | có | không | không |

Quy tắc: **mặc định dùng `const`**, cần gán lại thì dùng `let`, **không dùng `var`**. Lưu ý `const obj = {}` vẫn sửa được *bên trong* object; chỉ không gán `obj` sang object khác.

### Kiểu nguyên thủy và kiểu tham chiếu

- Nguyên thủy: `string`, `number`, `boolean`, `null`, `undefined`, `symbol`, `bigint`. Được **sao chép giá trị**.
- Tham chiếu: object, array, function. Biến chỉ giữ **địa chỉ**, nên gán `b = a` thì hai biến trỏ vào **cùng một** object.

```js
const a = { done: false };
const b = a;        // cùng một object!
b.done = true;
console.log(a.done); // true

const c = { ...a, done: false }; // spread => object MỚI
```

> **Liên hệ React (bài 6):** React so sánh state cũ và mới **bằng tham chiếu**. Nếu sửa trực tiếp `task.status = 'done'`, tham chiếu không đổi nên React không re-render. Vì vậy TaskFlow luôn tạo object/array mới: `prev.map(t => t.id === id ? { ...t, status } : t)`.

### == và ===

`==` tự ép kiểu nên dễ gây bất ngờ (`'0' == 0` là `true`, `null == undefined` là `true`). **Luôn dùng `===`**.

### Template literal, destructuring, spread, optional chaining

```js
const name = 'An';
`Xin chào ${name}, hôm nay có ${tasks.length} việc`;   // template literal

const { title, status = 'todo' } = task;               // destructuring + giá trị mặc định
const [first, ...rest] = list;                         // destructuring mảng + rest
const merged = { ...defaults, ...changes };            // spread object

user?.profile?.city        // optional chaining: không lỗi nếu null/undefined
value ?? 'mặc định'        // nullish coalescing: chỉ thay khi null/undefined (khác ||)
```

### Hàm

```js
function sum(a, b) { return a + b; }        // declaration: được hoist
const sum2 = function (a, b) { return a+b }; // expression: không được hoist
const sum3 = (a, b) => a + b;                // arrow function: ngắn, không có this riêng
```

Hàm là **first-class**: gán được vào biến, truyền làm tham số (*callback*), và trả về từ hàm khác.

### Closure

Closure là hàm **nhớ** các biến ở phạm vi nơi nó được tạo, kể cả khi phạm vi đó đã chạy xong.

```js
function makeCounter() {
  let count = 0;               // biến "riêng tư"
  return () => ++count;
}
const counterA = makeCounter();
counterA(); counterA();         // 2
const counterB = makeCounter(); // closure độc lập, đếm lại từ 0
```

**Trong TaskFlow:** biến `accessToken` và `refreshPromise` trong [api/client.js](../frontend/src/api/client.js) là biến module "riêng tư". Bên ngoài chỉ truy cập được qua các hàm `setAccessToken`, `refreshSession`. Hook [useDebounce.js](../frontend/src/hooks/useDebounce.js) dùng closure để hàm cleanup nhớ đúng `timer` cần huỷ.

### Array

```js
const tasks = [{ title: 'A', done: true }, { title: 'B', done: false }];
tasks.forEach(t => console.log(t.title));              // duyệt, không trả gì
const titles = tasks.map(t => t.title);                // ['A','B']  (biến đổi)
const pending = tasks.filter(t => !t.done);            // lọc
const doneCount = tasks.reduce((n, t) => n + (t.done ? 1 : 0), 0); // gộp thành 1 giá trị
tasks.find(t => t.title === 'B'); tasks.some(t => t.done); tasks.includes(x);
```

`for...of` duyệt **giá trị** (mảng, chuỗi). `for...in` duyệt **key** (object).

### Object, class, JSON

```js
const user = { name: 'An', greet() { return `Hi ${this.name}`; } };
Object.keys(user); Object.entries(user); Object.fromEntries([['a', 1]]);

class ApiError extends Error {            // class = khuôn tạo object
  constructor(status, message) { super(message); this.status = status; }
}

JSON.stringify({ a: 1 });   // object -> chuỗi '{"a":1}' (gửi lên server)
JSON.parse('{"a":1}');      // chuỗi -> object (nhận từ server)
```

### DOM và Event (JavaScript thuần)

DOM là **cây object** mà trình duyệt tạo ra từ HTML. JavaScript dùng DOM để đọc và sửa trang.

```js
const list = document.querySelector('#todo-list');   // tìm 1 phần tử theo CSS selector
const items = document.querySelectorAll('li.done');  // tìm tất cả
const li = document.createElement('li');
li.textContent = 'Việc mới';     // an toàn: chỉ là chữ
// li.innerHTML = userInput;     // NGUY HIỂM: có thể chạy mã độc (XSS – bài 9)
list.append(li);                 // append / prepend / before / after / replaceWith

button.addEventListener('click', (event) => {
  console.log(event.target);     // phần tử được bấm
});
```

Thuộc tính đọc nội dung: `innerHTML` (HTML bên trong), `outerHTML` (gồm cả chính thẻ đó), `textContent` (chỉ chữ), `nodeValue`/`data` (dùng cho text node).

> **React làm gì với DOM?** Trong React bạn **không** gọi `querySelector` hay `append`. Bạn mô tả giao diện theo state, React tự tính phần cần sửa trên DOM thật (Virtual DOM, bài 6). Nhưng hiểu DOM thuần giúp bạn hiểu React đang làm gì bên dưới.

## 2. Trong TaskFlow

| Kiến thức | Ví dụ thật |
|---|---|
| `map` + `filter` + `Set` để làm sạch danh sách tag | `TaskForm.jsx`: `[...new Set(values.tags.split(',').map(t => t.trim()).filter(Boolean))]` |
| `reduce` tính tổng | [task.service.js](../backend/src/services/task.service.js): `Object.values(byStatus).reduce((sum, n) => sum + n, 0)` |
| `Object.entries` / `Object.fromEntries` | `TaskFilters.jsx` (render option), `client.js` (`getFieldErrors`) |
| `class ... extends Error` + `static` method | [ApiError.js](../backend/src/utils/ApiError.js) |
| Closure + biến module riêng tư | [api/client.js](../frontend/src/api/client.js) |
| Optional chaining `?.` và `??` | khắp nơi, ví dụ `error.response?.data?.error?.message ?? ...` |
| Spread để cập nhật bất biến | `setValues(prev => ({ ...prev, [name]: value }))` trong `TaskForm.jsx` |

## 3. Tự kiểm tra

<details><summary>1. Đoạn code sau in ra gì? <code>for (var i = 0; i < 3; i++) setTimeout(() => console.log(i));</code> Đổi var thành let thì sao?</summary>

Với `var`: in `3 3 3`, vì chỉ có **một** biến `i` dùng chung cho cả hàm, và khi callback chạy thì vòng lặp đã xong, `i = 3`. Với `let`: in `0 1 2`, vì mỗi vòng lặp tạo một biến `i` mới trong khối, và mỗi callback "đóng gói" (closure) đúng biến của vòng đó.
</details>

<details><summary>2. Vì sao <code>const arr = []; arr.push(1)</code> không báo lỗi?</summary>

`const` chỉ cấm **gán lại** biến (`arr = [...]`). Nội dung bên trong object/array vẫn sửa được vì biến vẫn trỏ cùng một địa chỉ.
</details>

<details><summary>3. <code>[1, 2, 3].map(x => x * 2).filter(x => x > 2).reduce((a, b) => a + b, 0)</code> bằng bao nhiêu?</summary>

map cho `[2, 4, 6]`, filter cho `[4, 6]`, reduce cho **10**.
</details>

<details><summary>4. <code>0 || 'mặc định'</code> và <code>0 ?? 'mặc định'</code> khác nhau thế nào?</summary>

`||` thay thế khi vế trái là *falsy* (0, '', false, null, undefined) nên ra `'mặc định'`. `??` chỉ thay khi vế trái là null/undefined nên ra `0`. Với số lượng hay số trang, phải dùng `??` để không mất giá trị 0.
</details>

<details><summary>5. textContent và innerHTML khác nhau thế nào? Cái nào an toàn khi hiển thị dữ liệu người dùng nhập?</summary>

`innerHTML` parse chuỗi thành HTML, nên nếu chuỗi chứa `<img onerror=...>` thì mã sẽ chạy (XSS). `textContent` chỉ gán chữ thuần nên **an toàn**. React mặc định hoạt động giống `textContent`.
</details>

## 4. Bài tập (JavaScript thuần, chưa dùng React)

Tạo thư mục `practice/` và làm trong một file HTML có `<script>`:

1. Viết hàm `factorial(n)` theo 2 cách: vòng lặp và đệ quy.
2. Cho mảng `students = [{ name, score }]`, dùng `map`/`filter`/`reduce` để tính điểm trung bình, lấy danh sách tên học sinh đạt (≥ 5), và tìm học sinh điểm cao nhất.
3. Tạo một nút bấm và một đoạn văn. Mỗi lần bấm thì ẩn/hiện đoạn văn bằng `classList.toggle('hidden')`.
4. **Mini TaskFlow bằng JS thuần:** một ô input, nút "Thêm" và một `<ul>`. Bấm "Thêm" thì tạo `<li>` mới (dùng `textContent`, không dùng `innerHTML`). Bấm vào `<li>` thì gạch ngang. Lưu danh sách vào `localStorage` bằng `JSON.stringify` để F5 không mất.
   > Làm xong bài 4 này, bạn sẽ thấy rõ React giúp đỡ vất vả đến mức nào khi app lớn dần.

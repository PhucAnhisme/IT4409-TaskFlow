# Bài 5: JavaScript nâng cao

> Tương ứng **Lec 5 – JS Advanced**. Hai chủ đề lớn: **xử lý form/DOM nâng cao** và **lập trình bất đồng bộ** (callback, Promise, async/await). Chủ đề thứ hai là nền móng để gọi API ở bài 7.

## 1. Xử lý form và DOM nâng cao

### preventDefault: tự kiểm soát việc submit

Mặc định, submit form khiến trình duyệt **tải lại trang** hoặc chuyển sang URL trong `action`. Muốn xử lý bằng JavaScript (gọi API, hiện lỗi) thì phải chặn hành vi đó:

```js
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form)); // {email: ..., password: ...}
  // validate rồi gọi API...
});
```

Trong TaskFlow: `handleSubmit` của [TaskForm.jsx](../frontend/src/components/TaskForm.jsx), [LoginPage.jsx](../frontend/src/pages/LoginPage.jsx) và [RegisterPage.jsx](../frontend/src/pages/RegisterPage.jsx) đều bắt đầu bằng `e.preventDefault()`.

### Validation bằng Regular Expression

| Ký hiệu | Ý nghĩa | Ví dụ |
|---|---|---|
| `^` `$` | đầu / cuối chuỗi | `^A` bắt đầu bằng A |
| `\d` | một chữ số | `\d{10}`: đúng 10 chữ số |
| `[a-zA-Z]` | một chữ cái | `[A-Z]+`: một hoặc nhiều chữ hoa |
| `.` | ký tự bất kỳ | `a.c` khớp `abc`, `a-c` |
| `+` `*` `?` `{n,m}` | lặp: ≥1, ≥0, 0 hoặc 1, từ n đến m lần | |

```js
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_VN = /^0\d{9}$/;
EMAIL_RE.test('an@hust.edu.vn'); // true
```

**Validation realtime**: event `input` chạy mỗi khi gõ, `change` chạy khi giá trị đã đổi và rời ô, `blur` chạy khi rời ô. TaskFlow hiện lỗi **sau khi người dùng đã chạm vào ô** (trạng thái `touched`) để không "mắng" người dùng ngay khi vừa mở form.

> ⚠️ Validate ở client chỉ để **trải nghiệm** người dùng tốt hơn. Kẻ xấu gọi thẳng API bằng curl là bỏ qua được. **Server bắt buộc phải validate lại** (bài 8–9: [validations/](../backend/src/validations/)).

### data-* và classList

```html
<li data-task-id="42" data-priority="high">...</li>
```
```js
li.dataset.taskId;          // "42"  (data-task-id tự đổi thành taskId)
el.classList.add('active'); el.classList.remove('hidden');
el.classList.toggle('dark'); el.classList.contains('active'); el.classList.replace('a', 'b');
```

### Event delegation

Thay vì gắn 100 listener cho 100 `<li>`, ta gắn **một** listener cho phần tử cha, rồi dựa vào `event.target` để biết phần tử nào được bấm. Cách này vẫn chạy với `<li>` thêm vào sau.

```js
list.addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (li) toggleDone(li.dataset.taskId);
});
```

> React làm việc này sẵn cho bạn: nó gắn listener ở gốc ứng dụng và tự phân phối sự kiện xuống các `onClick`.

### DocumentFragment: thêm nhiều phần tử một lúc

Mỗi lần sửa DOM có thể khiến trình duyệt **reflow** (tính lại layout) và **repaint** (vẽ lại). Nên dựng các phần tử trong `DocumentFragment` (nằm trong bộ nhớ) rồi gắn vào DOM **một lần**. Virtual DOM của React là phiên bản nâng cao của ý tưởng này.

### Timer, Debounce và Throttle

```js
const id = setTimeout(fn, 500); clearTimeout(id);   // chạy 1 lần sau 500ms
const id2 = setInterval(fn, 1000); clearInterval(id2); // lặp mỗi 1s
```

- **Debounce**: chỉ chạy khi sự kiện **ngừng** xảy ra trong X ms. Dùng cho ô tìm kiếm: gõ "react" chỉ gọi API một lần thay vì 5 lần.
- **Throttle**: chạy **tối đa một lần mỗi** X ms dù sự kiện xảy ra liên tục. Dùng cho scroll, resize, kéo thả.

```js
function debounce(fn, delay) {
  let timer;                              // closure!
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function throttle(fn, interval) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= interval) { last = now; fn(...args); }
  };
}
```

**Trong TaskFlow:** [hooks/useDebounce.js](../frontend/src/hooks/useDebounce.js) là bản debounce dạng React hook, dùng cho ô tìm kiếm ở [TasksPage.jsx](../frontend/src/pages/TasksPage.jsx). Thử mở tab Network rồi gõ nhanh: chỉ có 1 request.

## 2. Bất đồng bộ (Asynchronous)

### JavaScript đơn luồng và Event Loop

JS chỉ có **một** call stack. Nếu một việc chạy lâu (ví dụ gọi API mất 2 giây) mà chạy đồng bộ, cả trang sẽ đơ. Giải pháp là giao việc chậm cho **runtime** (Web APIs trong trình duyệt, libuv trong Node.js), còn JS tiếp tục chạy việc khác. Xong việc, runtime đẩy callback vào hàng đợi.

```
 Call Stack ◄── Event Loop: "stack rỗng chưa?" ──┬── Microtask Queue (ưu tiên cao): Promise.then, await
                                                 └── Macrotask Queue: setTimeout, setInterval, sự kiện DOM
 Web APIs / libuv: thực sự chờ mạng, đếm giờ, đọc file
```

Thứ tự: chạy hết code đồng bộ, rồi **toàn bộ microtask**, rồi **một** macrotask, rồi lại toàn bộ microtask, và cứ thế lặp lại.

```js
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
console.log('4');
// In ra: 1 4 3 2
```

### Callback và Callback Hell

```js
getUser(1, (err, user) => {               // error-first callback (quy ước của Node.js)
  if (err) return handle(err);
  getPosts(user.id, (err, posts) => {
    getComments(posts[0].id, (err, comments) => {
      // ... càng lúc càng lồng sâu: "kim tự tháp của sự diệt vong"
    });
  });
});
```

### Promise

Promise là object đại diện cho **kết quả trong tương lai**, có 3 trạng thái: `pending` → `fulfilled` (dẫn tới `.then`) hoặc `rejected` (dẫn tới `.catch`).

```js
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

fetchUser()
  .then((user) => fetchPosts(user.id))   // mỗi .then trả về Promise mới => xâu chuỗi
  .then((posts) => display(posts))
  .catch((err) => console.error(err))    // bắt lỗi của CẢ chuỗi
  .finally(() => hideSpinner());         // luôn chạy dù thành công hay thất bại
```

Chạy song song:

| Hàm | Hành vi |
|---|---|
| `Promise.all([...])` | chờ **tất cả** thành công; **một** cái lỗi thì reject ngay (các promise khác vẫn chạy nhưng kết quả bị bỏ) |
| `Promise.allSettled([...])` | chờ tất cả kết thúc, trả về trạng thái từng cái |
| `Promise.race([...])` | lấy kết quả của cái **xong đầu tiên** (dùng để làm timeout) |
| `Promise.any([...])` | lấy cái **thành công** đầu tiên |

### async/await

Cách viết code bất đồng bộ **trông như đồng bộ**:

```js
async function loadDashboard() {          // async function LUÔN trả về Promise
  try {
    const user = await fetchUser();       // "tạm dừng" hàm này (không chặn cả trang)
    const [posts, stats] = await Promise.all([fetchPosts(user.id), fetchStats()]);
    return { user, posts, stats };
  } catch (err) {                         // lỗi bắt bằng try...catch
    showError(err);
  }
}
```

Từ ES2022, có thể dùng **top-level await** trong ES module. [backend/src/server.js](../backend/src/server.js) dùng `await connectDB(...)` ngay ở cấp module.

| | Callback | Promise | async/await |
|---|---|---|---|
| Cú pháp | lồng nhau | `.then().catch()` | như code tuần tự |
| Bắt lỗi | kiểm tra `err` thủ công | `.catch()` | `try...catch` |
| Dễ đọc | kém | khá | tốt nhất |

## 3. Trong TaskFlow

| Kiến thức | Ở đâu |
|---|---|
| `Promise.all` chạy 2 truy vấn DB song song | [task.service.js](../backend/src/services/task.service.js) (`listTasks`, `getStats`) |
| async/await + try/catch/finally | `handleToggleDone`, `handleDelete` trong [TasksPage.jsx](../frontend/src/pages/TasksPage.jsx) |
| Promise dùng chung (*single flight*): nhiều nơi cùng chờ một Promise | `refreshSession()` trong [api/client.js](../frontend/src/api/client.js) |
| `.then().catch().finally()` | `refreshSession`, `getStats` |
| Debounce | [useDebounce.js](../frontend/src/hooks/useDebounce.js) |
| Validation realtime + regex | [RegisterPage.jsx](../frontend/src/pages/RegisterPage.jsx) |

## 4. Tự kiểm tra

<details><summary>1. Vì sao phải gọi event.preventDefault() khi submit form?</summary>

Để chặn hành vi mặc định của trình duyệt (tải lại trang hoặc chuyển tới `action`), từ đó JS tự lấy dữ liệu, validate và gọi API, giữ được trạng thái trang.
</details>

<details><summary>2. Debounce và Throttle khác nhau thế nào? Cho ví dụ.</summary>

Debounce chờ người dùng **ngừng** hành động X ms rồi mới chạy **một lần** (ô tìm kiếm, tự lưu nháp). Throttle chạy **đều đặn tối đa một lần mỗi** X ms trong lúc hành động diễn ra (scroll để tải thêm, resize, kéo thả).
</details>

<details><summary>3. Đoạn code này in ra gì?<pre>setTimeout(() => console.log('A'), 0);
Promise.resolve().then(() => console.log('B'));
(async () => { console.log('C'); await null; console.log('D'); })();
console.log('E');</pre></summary>

`C E B D A`. Đầu tiên chạy code đồng bộ: `C` (phần trước `await` chạy đồng bộ) rồi `E`. Tiếp theo là microtask theo thứ tự được xếp hàng: `B`, rồi phần sau `await` là `D`. Cuối cùng là macrotask: `A`.
</details>

<details><summary>4. Promise.all có một promise bị reject. Các promise khác có bị dừng không?</summary>

**Không.** Chúng vẫn chạy tiếp (Promise không tự huỷ được), chỉ là `Promise.all` reject ngay và bỏ qua kết quả của chúng. Muốn thật sự huỷ request phải dùng `AbortController` (bài 7). Muốn lấy đủ kết quả cả thành công lẫn thất bại thì dùng `Promise.allSettled`.
</details>

<details><summary>5. Hàm <code>async function f() { return 5; }</code> trả về gì?</summary>

Một **Promise** resolve với giá trị 5, không phải số 5. Phải dùng `await f()` hoặc `f().then(...)` để lấy giá trị.
</details>

## 5. Bài tập

1. **Form realtime (JS thuần):** form có tên, email và tuổi. Hiện lỗi đỏ khi bỏ trống, kiểm tra email bằng regex, và chỉ hiện "All good!" khi mọi ô đều hợp lệ.
2. **Multiple select:** một `<select multiple>` danh sách kỹ năng. Bấm nút thì hiện các kỹ năng đã chọn bằng `Array.from(select.selectedOptions).map(o => o.value)`; nếu không chọn gì thì hiện "No skill selected."
3. **Callback → Promise → async/await:** viết `loadData(callback)` dùng `setTimeout` 2 giây trả về `{ name: 'Alice' }`. Sau đó viết lại thành hàm trả Promise, rồi dùng async/await. Tiếp theo, viết `fetchUser()`, `fetchPosts(userId)`, `displayPosts(posts)` rồi nối chuỗi bằng `.then`, sau đó viết lại bằng `await`.
4. **Trong TaskFlow:** đổi thời gian debounce trong `TasksPage.jsx` từ 400ms thành 1500ms, quan sát tab Network, rồi trả lại như cũ.

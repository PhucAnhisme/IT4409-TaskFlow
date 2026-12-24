# Bài 6: React

> Tương ứng **Lec 6 – React**. Toàn bộ frontend TaskFlow là một **Single Page Application** viết bằng React 19 + Vite + React Router.

## 1. SPA và MPA

| | Multi-Page App (truyền thống) | Single-Page App |
|---|---|---|
| Chuyển trang | server trả trang HTML mới, **tải lại toàn bộ** | chỉ tải **một** HTML, JS vẽ lại phần thay đổi |
| Giao tiếp | server render HTML | gọi **Web API** lấy JSON |
| Ưu điểm | SEO tốt, tải trang đầu nhanh | mượt, tương tác cao, server nhẹ tải |
| Nhược điểm | chậm khi chuyển trang | lần tải đầu nặng, SEO khó hơn, phụ thuộc JS |

Xem [frontend/index.html](../frontend/index.html): chỉ có `<div id="root"></div>`, mọi thứ còn lại do React vẽ.

**Công cụ:**
- **JSX** là cú pháp viết "HTML trong JavaScript". `<h1>Hi</h1>` được biên dịch thành lời gọi hàm `jsx('h1', ...)`.
- **Vite** là công cụ build và dev server rất nhanh, đã thay thế Create React App. Chạy `npm run dev` thì sửa code là trình duyệt tự cập nhật (Hot Module Replacement).

## 2. Virtual DOM

Sửa DOM thật thì tốn kém (reflow, repaint). React giữ một bản **Virtual DOM**, tức object JS mô tả giao diện, nằm trong RAM. Khi state đổi, React làm 3 bước:

1. **Render**: gọi lại component để tạo cây Virtual DOM mới.
2. **Diff (reconciliation)**: so cây mới với cây cũ.
3. **Patch (commit)**: chỉ sửa **đúng phần khác** trên DOM thật.

Quy tắc diff:
- Khác loại thẻ (`<div>` thành `<span>`) thì huỷ cả nhánh và dựng lại.
- Cùng loại thẻ thì chỉ cập nhật thuộc tính bị đổi.
- Với danh sách, React dùng prop **`key`** để nhận ra phần tử nào là phần tử nào.

```jsx
{tasks.map((task) => <TaskCard key={task.id} task={task} />)}  // ✔ key ổn định, duy nhất
{tasks.map((task, i) => <TaskCard key={i} ... />)}             // ✘ index: lỗi khi xoá/sắp xếp
```

React Fiber (từ React 16) cho phép việc render **chia nhỏ, tạm dừng và ưu tiên** để giao diện không bị giật.

## 3. Component, Props, State

### Component

Component là một **hàm** nhận props và trả về JSX. Mỗi component gói gọn giao diện, logic và style của nó.

```jsx
function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  return <div className={`alert alert-${type}`}>{children}</div>;
}
// Dùng như thẻ HTML:
<Alert type="success">Đã lưu!</Alert>
```

Class component (cũ, trước React 16.8) dùng `this.state` và `componentDidMount`. Ngày nay viết **function component + Hooks**.

### Props: dữ liệu từ cha xuống con, chỉ đọc

- Props giống tham số của hàm. Con **không được** sửa props.
- `props.children` là nội dung lồng bên trong thẻ (xem [Alert.jsx](../frontend/src/components/Alert.jsx), [FormField.jsx](../frontend/src/components/FormField.jsx)).
- **Luồng dữ liệu một chiều:** dữ liệu luôn chảy từ cha xuống con.

Giao tiếp giữa các component:

| Hướng | Cách |
|---|---|
| Cha → Con | props |
| Con → Cha | cha truyền **hàm callback** qua props, con gọi hàm đó |
| Anh em | đưa state lên cha chung (*lifting state up*) hoặc dùng Context |

Ví dụ trong TaskFlow: `TasksPage` (cha) giữ danh sách `tasks` và truyền `onToggleDone`, `onDelete` xuống `TaskCard` (con). `TaskCard` **không** gọi API mà chỉ báo lên cha.

### State: dữ liệu nội bộ, thay đổi được

```jsx
const [count, setCount] = useState(0);
```

- State đổi thì component **render lại**.
- **Không** gán trực tiếp `count = 5`, phải gọi `setCount`.
- Setter **không cập nhật ngay** mà xếp hàng, và React **gộp** (batch) nhiều lần cập nhật để render một lần. Muốn cập nhật dựa trên giá trị trước thì dùng dạng hàm:
  ```jsx
  setCount(count + 1); setCount(count + 1);          // chỉ tăng 1!
  setCount(c => c + 1); setCount(c => c + 1);        // tăng 2 ✔
  ```
- **Lazy initial state**: `useState(() => tinhToanNang())`, hàm chỉ chạy ở lần render đầu. Xem `ThemeContext.jsx`: `useState(getInitialTheme)`.
- **Bất biến (immutable)**: luôn tạo object/array **mới** (xem bài 4: React so sánh bằng tham chiếu).
  ```jsx
  setTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t)); // sửa 1 phần tử
  setTasks(prev => prev.filter(t => t.id !== id));                     // xoá
  setTasks(prev => [newTask, ...prev]);                                // thêm
  ```

| | Props | State |
|---|---|---|
| Nguồn | cha truyền vào | component tự quản lý |
| Sửa được? | không | có, qua setter |
| Mục đích | cấu hình component | dữ liệu thay đổi theo thời gian |

### Controlled input (two-way binding)

```jsx
<input value={name} onChange={(e) => setName(e.target.value)} />
```

Ô nhập hiển thị đúng state; gõ phím thì `onChange` cập nhật state, React render lại và ô nhập hiện giá trị mới. Xem [TaskForm.jsx](../frontend/src/components/TaskForm.jsx): một hàm `handleChange` dùng chung cho mọi ô nhờ `[name]: value`.

## 4. Hooks

Hooks là các hàm cho function component dùng được tính năng của React (state, lifecycle, context). Có hai luật:
1. Chỉ gọi ở **cấp cao nhất** của component (không đặt trong `if` hay vòng lặp).
2. Chỉ gọi trong component hoặc trong custom hook.

### useEffect: side effect

Side effect là việc tương tác với "thế giới bên ngoài": gọi API, đặt timer, sửa `document.title`, đăng ký sự kiện.

```jsx
useEffect(() => {
  // chạy SAU khi render
  return () => { /* cleanup: chạy trước lần chạy kế tiếp và khi unmount */ };
}, [deps]);
```

| Dependency array | Khi nào effect chạy |
|---|---|
| không truyền | sau **mọi** lần render |
| `[]` | chỉ một lần khi mount |
| `[a, b]` | khi `a` hoặc `b` đổi |

**Mẫu gọi API đúng cách** (trích [TasksPage.jsx](../frontend/src/pages/TasksPage.jsx)):

```jsx
useEffect(() => {
  const controller = new AbortController();
  async function load() {
    const res = await tasksApi.listTasks(params, { signal: controller.signal });
    setTasks(res.data);
  }
  load();
  return () => controller.abort(); // bộ lọc đổi hoặc rời trang => huỷ request cũ
}, [queryString]);
```

Vì sao cần cleanup? Giả sử người dùng đổi bộ lọc liên tục: request cũ có thể về **sau** request mới và ghi đè kết quả sai (*race condition*). Huỷ request cũ là cách giải quyết.

> Ở chế độ dev, `<StrictMode>` cố ý chạy effect **hai lần** (mount, unmount, mount lại) để bạn phát hiện effect thiếu cleanup. Đó là lý do `refreshSession()` trong [client.js](../frontend/src/api/client.js) phải đảm bảo chỉ gửi một request dù được gọi hai lần.

### Hooks khác dùng trong TaskFlow

- `useContext`: đọc dữ liệu từ Context.
- `useMemo` và `useCallback`: ghi nhớ giá trị/hàm giữa các lần render để tránh render thừa (xem [AuthContext.jsx](../frontend/src/context/AuthContext.jsx)).
- **Custom hook**: hàm bắt đầu bằng `use` để tái sử dụng logic: [useDebounce](../frontend/src/hooks/useDebounce.js), [useDocumentTitle](../frontend/src/hooks/useDocumentTitle.js), `useAuth`, `useTheme`.

## 5. React Router

SPA cần **định tuyến phía client**: ánh xạ URL sang component mà không gửi request lấy trang mới. Xem [App.jsx](../frontend/src/App.jsx):

```jsx
<Routes>
  <Route element={<Layout />}>                 {/* layout route: header + <Outlet/> + footer */}
    <Route index element={<HomePage />} />     {/* "/" */}
    <Route element={<ProtectedRoute />}>       {/* route cần đăng nhập */}
      <Route path="tasks" element={<TasksPage />} />
      <Route path="tasks/:id" element={<TaskDetailPage />} />  {/* tham số URL */}
    </Route>
    <Route path="*" element={<NotFoundPage />} />
  </Route>
</Routes>
```

| API | Dùng để | Ví dụ trong TaskFlow |
|---|---|---|
| `<BrowserRouter>` | bọc cả app, đồng bộ với thanh địa chỉ | [main.jsx](../frontend/src/main.jsx) |
| `<Link to>` / `<NavLink>` | chuyển trang không reload (`NavLink` tự gắn class `active`) | [Layout.jsx](../frontend/src/components/Layout.jsx) |
| `useParams()` | đọc `:id` từ URL | [TaskDetailPage.jsx](../frontend/src/pages/TaskDetailPage.jsx) |
| `useSearchParams()` | đọc/ghi query `?status=done&page=2` | [TasksPage.jsx](../frontend/src/pages/TasksPage.jsx) |
| `useNavigate()` | chuyển trang bằng code | sau khi đăng nhập, sau khi xoá |
| `<Navigate>` | chuyển hướng khi render | [RouteGuards.jsx](../frontend/src/components/RouteGuards.jsx) |
| `<Outlet>` | chỗ render route con | `Layout.jsx`, `RouteGuards.jsx` |

**Vì sao bộ lọc nằm trên URL?** F5 vẫn giữ bộ lọc, gửi link cho người khác vẫn thấy đúng trang, nút Back hoạt động đúng. Đây là thói quen tốt khi làm SPA.

## 6. Context API: tránh prop drilling

**Prop drilling** là truyền props qua nhiều tầng component vốn không cần chúng, chỉ để tới được component cần. Context giải quyết vấn đề này:

```jsx
const ThemeContext = createContext(null);                     // 1. tạo
<ThemeContext.Provider value={{ theme, toggleTheme }}>        // 2. cung cấp
  <App />
</ThemeContext.Provider>
const { theme } = useContext(ThemeContext);                   // 3. dùng ở bất kỳ đâu bên dưới
```

TaskFlow có 2 context:
- [ThemeContext.jsx](../frontend/src/context/ThemeContext.jsx): sáng/tối, lưu vào `localStorage`.
- [AuthContext.jsx](../frontend/src/context/AuthContext.jsx): người dùng hiện tại, trạng thái `loading | authenticated | guest`, và các hàm `login`, `register`, `logout`. Khi mở trang, nếu trình duyệt từng đăng nhập (cờ `hasSession` trong `localStorage`, không phải token), nó tự gọi `/auth/refresh` để khôi phục phiên.

## 7. Đọc frontend theo thứ tự này

1. [main.jsx](../frontend/src/main.jsx): các Provider bọc nhau như thế nào.
2. [App.jsx](../frontend/src/App.jsx): bản đồ route.
3. [context/AuthContext.jsx](../frontend/src/context/AuthContext.jsx) + [api/client.js](../frontend/src/api/client.js): đăng nhập và token.
4. [pages/TasksPage.jsx](../frontend/src/pages/TasksPage.jsx): trang phức tạp nhất, tổng hợp mọi kiến thức.
5. [components/TaskForm.jsx](../frontend/src/components/TaskForm.jsx), [TaskCard.jsx](../frontend/src/components/TaskCard.jsx).

Chạy chế độ dev để sửa và xem ngay (cần backend chạy, xem [README](../README.md)):

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## 8. Tự kiểm tra

<details><summary>1. Virtual DOM giúp gì? Ba bước khi state đổi là gì?</summary>

Giảm thao tác trên DOM thật (vốn tốn kém) bằng cách tính toán trên bản sao trong bộ nhớ. Ba bước: Render (tạo VDOM mới) → Diff (so với VDOM cũ) → Patch (chỉ sửa phần khác trên DOM thật).
</details>

<details><summary>2. Vì sao không nên dùng index làm key?</summary>

Khi xoá, chèn hoặc sắp xếp, index của phần tử thay đổi nên React gắn nhầm state/DOM của phần tử này cho phần tử khác (ví dụ checkbox đang tick nhảy sang dòng khác). Nên dùng id ổn định và duy nhất.
</details>

<details><summary>3. Bấm nút một lần, đoạn sau làm count tăng bao nhiêu? <code>setCount(count + 1); setCount(count + 1);</code></summary>

Tăng **1**: cả hai lần đều đọc cùng giá trị `count` của lần render hiện tại. Muốn tăng 2 thì dùng `setCount(c => c + 1)` hai lần.
</details>

<details><summary>4. useEffect với [] và không có dependency array khác nhau thế nào? Cleanup chạy khi nào?</summary>

`[]`: chạy một lần sau lần render đầu. Không có mảng: chạy sau **mọi** lần render. Cleanup chạy **trước** lần chạy kế tiếp của effect và khi component unmount.
</details>

<details><summary>5. Props và state khác nhau thế nào? Con muốn báo dữ liệu lên cha thì làm sao?</summary>

Props do cha truyền vào và chỉ đọc; state do component tự quản lý và thay đổi được qua setter. Con báo lên cha bằng cách gọi hàm callback mà cha truyền xuống qua props (ví dụ `onToggleDone(task)`).
</details>

<details><summary>6. Bảo vệ route ở client (ProtectedRoute) có đủ an toàn không?</summary>

**Không.** Người dùng có thể sửa code JS trong trình duyệt hoặc gọi API trực tiếp. ProtectedRoute chỉ để trải nghiệm người dùng; bảo mật thật nằm ở server (`requireAuth` kiểm tra token mỗi request).
</details>

## 9. Bài tập (thêm tính năng vào TaskFlow)

1. **Dễ:** thêm vào `StatsBar` một ô "Ưu tiên cao chưa xong". Gợi ý: thêm trường vào `getStats` ở backend, rồi hiển thị ở frontend.
2. **Vừa:** thêm nút "Xoá tất cả việc đã hoàn thành" ở `TasksPage`. Cần một endpoint mới `DELETE /api/tasks?status=done`. Nhớ lọc theo `owner`!
3. **Vừa:** trang `/profile` hiển thị tên, email và ngày tạo tài khoản (dùng `GET /api/auth/me`), có route được bảo vệ và link trên header.
4. **Khó:** cho phép kéo thả task giữa 3 cột Cần làm / Đang làm / Hoàn thành (bảng Kanban) bằng HTML Drag and Drop API (`draggable`, `onDragStart`, `onDrop`).

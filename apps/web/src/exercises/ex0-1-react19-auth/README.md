# Exercise 0.1 - React 19 createRoot, TS strict và Auth

Thư mục: `apps/web/src/exercises/ex0-1-react19-auth/`
Chạy test: `npm run test -w @lab6/web -- ex0-1`

## Lỗi cũ cần diệt
- `ReactDOM.render` (đã bị gỡ ở React 19).
- `useEffect([user, username])` đăng ký lại Firebase mỗi lần gõ phím.
- Thẻ `<center>` và `<input>` không có `<label>`.
- Firebase v8 namespaced.

## Contract

### 1. `credentialsSchema.ts`
- `loginSchema`: `email` hợp lệ, `password` tối thiểu 8 ký tự.
- `registerSchema`: như `loginSchema` + `username` 3 đến 20 ký tự sau khi `trim`.
- Xuất kiểu `LoginInput` và `RegisterInput` bằng `z.infer`. Không dùng `any`.

### 2. `useAuthUser.ts`
- `useAuthUser(subscribe)`: `subscribe(cb)` trả về hàm huỷ đăng ký.
- Đăng ký đúng 1 lần khi mount, huỷ đúng 1 lần khi unmount.
- Re-render (ví dụ gõ phím) KHÔNG đăng ký lại.
- Trả về `{ user, loading }`: `loading` là `true` cho tới khi callback gọi lần đầu.

### 3. `AuthDialog.tsx`
- Dùng thẻ `<dialog>` có sẵn của trình duyệt, mở bằng `open`.
- Mỗi ô nhập có `<label htmlFor={id}>` với `id` từ `useId()`.
- Dùng `<form onSubmit>`, không dùng `onClick` trên nút.
- Dữ liệu sai: hiện lỗi trong phần tử `role="alert"`, KHÔNG gọi `onSubmit`.
- Dữ liệu đúng: gọi `onSubmit(data)` một lần với dữ liệu đã qua Zod.

### 4. `mountApp.tsx`
- `mountApp(container, app)` (app là một React element, trả về root): nếu `container` là `null` thì ném `Error('Root container missing')`.
- Ngược lại dùng `createRoot(container).render(<StrictMode>...</StrictMode>)`.

## Không làm
- Không đọc khoá bí mật. Cấu hình Firebase đi qua `VITE_*`.

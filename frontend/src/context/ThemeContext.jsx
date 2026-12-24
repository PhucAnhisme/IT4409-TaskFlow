// Lec 6 – Context API (ví dụ kinh điển: Theme sáng/tối).
import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

function getInitialTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  // Lazy initial state: hàm chỉ chạy MỘT lần ở lần render đầu tiên.
  const [theme, setTheme] = useState(getInitialTheme);

  // Side effect: đồng bộ theme ra DOM (<html data-theme="dark">) và localStorage.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Cập nhật state dựa trên giá trị trước đó => dùng dạng hàm (prev => ...)
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme phải được dùng bên trong <ThemeProvider>');
  return ctx;
}

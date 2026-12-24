// Ô nhập liệu có label + thông báo lỗi. Dùng lại cho mọi form (Lec 2 – Form, Lec 6 – Component).
export default function FormField({ label, error, hint, id, children }) {
  return (
    <div className={`form-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  );
}

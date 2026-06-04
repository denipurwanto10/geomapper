export default function ToastPile({ toasts }) {
  return (
    <div className="toast-pile">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
      ))}
    </div>
  );
}

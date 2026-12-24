// Ô nhập bình luận có gợi ý @nhắc tên: gõ "@" + vài chữ => hiện danh sách thành viên khớp,
// dùng ↑/↓ để chọn, Enter/Tab để chèn "@Tên ", Esc để đóng.
import { useId, useMemo, useRef, useState } from 'react';
import Avatar from '../Avatar.jsx';

const MAX_SUGGESTIONS = 6;

// Đoạn "@..." ngay trước con trỏ (đầu dòng hoặc sau khoảng trắng). Tên có thể chứa dấu cách.
function mentionQuery(text, caret) {
  const match = /(^|\s)@([\p{L}\p{N}_ ]{0,40})$/u.exec(text.slice(0, caret));
  return match ? { start: caret - match[2].length - 1, query: match[2] } : null;
}

export default function MentionTextarea({ id, value, onChange, members, onSubmit, autoFocus, ...rest }) {
  const ref = useRef(null);
  const listId = useId();
  const [mention, setMention] = useState(null); // { start, query }
  const [active, setActive] = useState(0);

  const suggestions = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLocaleLowerCase('vi');
    return members.filter((u) => u.name.toLocaleLowerCase('vi').startsWith(q)).slice(0, MAX_SUGGESTIONS);
  }, [mention, members]);
  const open = suggestions.length > 0;

  function update(text, caret) {
    onChange(text);
    setMention(mentionQuery(text, caret));
    setActive(0);
  }

  function pick(user) {
    const el = ref.current;
    const caret = el.selectionStart;
    const insert = `@${user.name} `;
    const next = value.slice(0, mention.start) + insert + value.slice(caret);
    onChange(next);
    setMention(null);
    // Đặt con trỏ ngay sau tên vừa chèn (sau khi React cập nhật giá trị).
    requestAnimationFrame(() => {
      el.focus();
      const pos = mention.start + insert.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function onKeyDown(e) {
    if (open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActive((i) => (i + step + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pick(suggestions[active]);
        return;
      }
      if (e.key === 'Escape') {
        // Không để phím Esc đóng luôn cả cửa sổ <dialog> bên ngoài.
        e.preventDefault();
        e.stopPropagation();
        setMention(null);
        return;
      }
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmit?.(e); // Ctrl/Cmd + Enter để gửi nhanh
  }

  return (
    <div className="mention-box">
      <textarea
        {...rest}
        id={id}
        ref={ref}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => update(e.target.value, e.target.selectionStart)}
        onKeyDown={onKeyDown}
        onClick={(e) => setMention(mentionQuery(value, e.currentTarget.selectionStart))}
        onBlur={() => setTimeout(() => setMention(null), 150)}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
      />
      {open && (
        <ul className="mention-list" id={listId} role="listbox" aria-label="Nhắc tên thành viên">
          {suggestions.map((u, i) => (
            <li
              key={u.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : ''}
              // mousedown (không phải click) để chọn trước khi textarea mất focus
              onMouseDown={(e) => {
                e.preventDefault();
                pick(u);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <Avatar user={u} size={22} /> {u.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Tô đậm các "@Tên" khớp thành viên trong nội dung bình luận (vẫn là text => React tự escape, chống XSS).
export function renderMentions(body, names) {
  if (!names.length) return body;
  const escaped = [...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(@(?:${escaped.join('|')}))(?![\\p{L}\\p{N}_])`, 'giu');
  return body.split(re).map((part, i) => (i % 2 === 1 ? <span key={i} className="mention">{part}</span> : part));
}

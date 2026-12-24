// BTL – Nhắc hạn chót (job chạy định kỳ, xem server.js).
//   - "Sắp đến hạn": hạn chót là hôm nay hoặc ngày mai, chưa xong  -> nhắc người được giao 1 lần
//   - "Quá hạn":     hạn chót đã qua, chưa xong                     -> nhắc người được giao 1 lần
// Đánh dấu remindedDueSoonAt / remindedOverdueAt để không gửi trùng; đổi hạn chót thì đặt lại (projectTask.service).
//
// Hạn chót lưu dạng ngày "YYYY-MM-DD" lúc 00:00 UTC => so sánh theo NGÀY (UTC), không theo giờ.
import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { notify } from './activity.service.js';

const DAY = 24 * 3600 * 1000;
const BATCH = 200;

function startOfUtcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

async function remind(kind, filter, now) {
  const field = kind === 'task.due_soon' ? 'remindedDueSoonAt' : 'remindedOverdueAt';
  const tasks = await Task.find({ ...filter, [field]: null }).limit(BATCH);
  if (tasks.length === 0) return 0;

  const projects = await Project.find({ _id: mongoose.trusted({ $in: [...new Set(tasks.map((t) => String(t.project)))] }) }, 'name members');
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));

  let sent = 0;
  for (const task of tasks) {
    // Đánh dấu TRƯỚC khi gửi, có điều kiện field vẫn null => 2 tiến trình chạy song song cũng chỉ 1 bên gửi.
    const claimed = await Task.updateOne({ _id: task._id, [field]: null }, { [field]: now }, { timestamps: false });
    if (claimed.modifiedCount === 0) continue;
    const project = byId[String(task.project)];
    if (!project || !project.roleOf(task.assignee)) continue; // người được giao đã rời dự án

    await notify([task.assignee], {
      type: kind,
      actor: null, // thông báo hệ thống
      project: project.id,
      task: task.id,
      meta: { title: task.title, projectName: project.name, dueDate: task.dueDate },
    });
    sent += 1;
  }
  return sent;
}

export async function runDueReminders(now = new Date()) {
  const today = startOfUtcDay(now);
  const base = {
    project: mongoose.trusted({ $type: 'objectId' }),
    assignee: mongoose.trusted({ $ne: null }),
    status: mongoose.trusted({ $ne: 'done' }),
  };
  const dueSoon = await remind(
    'task.due_soon',
    { ...base, dueDate: mongoose.trusted({ $gte: today, $lt: new Date(today.getTime() + 2 * DAY) }) },
    now,
  );
  const overdue = await remind('task.overdue', { ...base, dueDate: mongoose.trusted({ $lt: today }) }, now);
  return { dueSoon, overdue };
}

// Chạy ngay khi khởi động rồi lặp lại mỗi `minutes` phút. Trả về hàm dừng job (dùng khi tắt server).
export function startReminderJob(minutes) {
  if (!minutes || minutes <= 0) return () => {};
  const tick = () =>
    runDueReminders()
      .then(({ dueSoon, overdue }) => {
        if (dueSoon || overdue) console.log(`⏰ Đã nhắc hạn chót: ${dueSoon} sắp đến hạn, ${overdue} quá hạn`);
      })
      .catch((err) => console.error('Job nhắc hạn chót lỗi:', err.message));
  const first = setTimeout(tick, 5_000);
  const timer = setInterval(tick, minutes * 60 * 1000);
  timer.unref();
  first.unref();
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}

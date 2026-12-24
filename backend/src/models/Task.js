// Lec 8 – Model "Task": công việc.
//  - Task cá nhân:  project = null, owner = người tạo (chỉ người đó thấy).
//  - Task dự án:    project = id dự án, createdBy = người tạo, assignee = người được giao.
//    Quyền truy cập do vai trò trong dự án quyết định (BTL – RBAC theo dự án).
import mongoose from 'mongoose';

export const TASK_STATUSES = ['todo', 'doing', 'done'];
export const TASK_PRIORITIES = ['low', 'medium', 'high'];

const { ObjectId } = mongoose.Schema.Types;
export const MAX_CHECKLIST = 30;

// Mục checklist con trong một task (vd "Viết test", "Review code").
const checklistItemSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
  },
  {
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  },
);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    dueDate: { type: Date, default: null },
    tags: { type: [String], default: [] },
    // Task cá nhân: chủ sở hữu – mọi truy vấn đều lọc theo owner để chống IDOR (Lec 9).
    owner: {
      type: ObjectId,
      ref: 'User',
      default: null,
      required() {
        return !this.project;
      },
    },
    // ---- Chỉ dùng cho task trong dự án ----
    project: { type: ObjectId, ref: 'Project', default: null },
    createdBy: { type: ObjectId, ref: 'User', default: null },
    assignee: { type: ObjectId, ref: 'User', default: null },
    // Thứ tự trong cột Kanban (số thực: chèn vào giữa 2 thẻ chỉ cần cập nhật 1 document).
    position: { type: Number, default: 0 },
    checklist: {
      type: [checklistItemSchema],
      default: [],
      validate: [(v) => v.length <= MAX_CHECKLIST, `Checklist tối đa ${MAX_CHECKLIST} mục`],
    },
    // Nhắc hạn chót: lưu thời điểm đã nhắc để không gửi trùng (đổi hạn chót => đặt lại null).
    remindedDueSoonAt: { type: Date, default: null },
    remindedOverdueAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.owner;
        delete ret.remindedDueSoonAt;
        delete ret.remindedOverdueAt;
        if (!ret.project) {
          // Task cá nhân: giữ nguyên định dạng cũ.
          delete ret.project;
          delete ret.createdBy;
          delete ret.assignee;
          delete ret.position;
          delete ret.checklist;
        }
        return ret;
      },
    },
  },
);

// Danh sách task cá nhân: lọc theo owner (+status), sắp xếp theo ngày tạo.
taskSchema.index({ owner: 1, status: 1, createdAt: -1 });
// Bảng Kanban: lọc theo dự án, nhóm theo cột, sắp theo vị trí.
taskSchema.index({ project: 1, status: 1, position: 1 });
// "Việc được giao cho tôi"
taskSchema.index({ assignee: 1, status: 1 });
// Job nhắc hạn chót: chỉ quét task dự án có hạn chót
taskSchema.index({ dueDate: 1, status: 1 }, { partialFilterExpression: { project: { $type: 'objectId' } } });

export const Task = mongoose.model('Task', taskSchema);

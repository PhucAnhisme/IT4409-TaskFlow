import { z } from 'zod';

const email = z
  .string('Email phải là chuỗi')
  .trim()
  .toLowerCase()
  .pipe(z.email('Email không hợp lệ'));

export const registerSchema = z.object({
  name: z.string('Tên phải là chuỗi').trim().min(2, 'Tên tối thiểu 2 ký tự').max(50, 'Tên tối đa 50 ký tự'),
  email,
  // bcrypt chỉ dùng 72 byte đầu của mật khẩu => giới hạn độ dài.
  password: z
    .string('Mật khẩu phải là chuỗi')
    .min(8, 'Mật khẩu tối thiểu 8 ký tự')
    .max(72, 'Mật khẩu tối đa 72 ký tự')
    .regex(/[A-Za-z]/, 'Mật khẩu phải có chữ cái')
    .regex(/\d/, 'Mật khẩu phải có chữ số'),
});

export const loginSchema = z.object({
  email,
  password: z.string('Mật khẩu phải là chuỗi').min(1, 'Vui lòng nhập mật khẩu').max(72),
});

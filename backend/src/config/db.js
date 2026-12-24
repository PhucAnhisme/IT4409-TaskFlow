// Lec 8 – Kết nối MongoDB bằng Mongoose.
import dns from 'node:dns';
import mongoose from 'mongoose';

// Lec 9 – Chống NoSQL Injection ở tầng ODM: Mongoose tự "bọc" mọi object có key
// bắt đầu bằng "$" (vd {"$ne": null}) trong bộ lọc thành {$eq: ...}.
// Khi CHÍNH CHÚNG TA cần toán tử ($regex, $lt...), dùng mongoose.trusted({...}).
mongoose.set('sanitizeFilter', true);

const PUBLIC_DNS = ['8.8.8.8', '1.1.1.1'];

// Chuỗi Atlas "mongodb+srv://" cần tra bản ghi DNS SRV. Trên một số máy Windows
// (VPN, DNS của router...) Node tra SRV bị lỗi ECONNREFUSED/ETIMEOUT dù trình duyệt vẫn
// vào mạng bình thường. Khi đó thử lại một lần với DNS công cộng.
// Có thể chỉ định sẵn bằng biến môi trường DNS_SERVERS=8.8.8.8,1.1.1.1
function isSrvLookupError(err) {
  return /querySrv/i.test(err?.message ?? '') && /ECONNREFUSED|ETIMEOUT|ESERVFAIL/.test(err.message);
}

export async function connectDB(uri) {
  if (process.env.DNS_SERVERS) {
    dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
  }
  const options = { serverSelectionTimeoutMS: 10000 };
  try {
    await mongoose.connect(uri, options);
  } catch (err) {
    if (!uri.startsWith('mongodb+srv://') || !isSrvLookupError(err)) throw err;
    console.warn(`⚠ Tra DNS SRV thất bại (${err.message}). Thử lại với DNS công cộng ${PUBLIC_DNS.join(', ')}...`);
    dns.setServers(PUBLIC_DNS);
    await mongoose.connect(uri, options);
  }
  console.log(`✔ Đã kết nối MongoDB (${mongoose.connection.name})`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

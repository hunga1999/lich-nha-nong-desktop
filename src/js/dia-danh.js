// Ten dia diem: dich vu tim kiem hay tra ve ten khong dau hoac lap. Chuyen tu PlaceNames.kt.
const PROVINCES = [
  'An Giang', 'Bà Rịa - Vũng Tàu', 'Bạc Liêu', 'Bắc Giang', 'Bắc Kạn', 'Bắc Ninh', 'Bến Tre', 'Bình Dương', 'Bình Định',
  'Bình Phước', 'Bình Thuận', 'Cà Mau', 'Cao Bằng', 'Cần Thơ', 'Đà Nẵng', 'Đắk Lắk', 'Đắk Nông', 'Điện Biên', 'Đồng Nai',
  'Đồng Tháp', 'Gia Lai', 'Hà Giang', 'Hà Nam', 'Hà Nội', 'Hà Tĩnh', 'Hải Dương', 'Hải Phòng', 'Hậu Giang', 'Hòa Bình',
  'Hồ Chí Minh', 'Hưng Yên', 'Khánh Hòa', 'Kiên Giang', 'Kon Tum', 'Lai Châu', 'Lạng Sơn', 'Lào Cai', 'Lâm Đồng', 'Long An',
  'Nam Định', 'Nghệ An', 'Ninh Bình', 'Ninh Thuận', 'Phú Thọ', 'Phú Yên', 'Quảng Bình', 'Quảng Nam', 'Quảng Ngãi', 'Quảng Ninh',
  'Quảng Trị', 'Sóc Trăng', 'Sơn La', 'Tây Ninh', 'Thái Bình', 'Thái Nguyên', 'Thanh Hóa', 'Thừa Thiên Huế', 'Tiền Giang',
  'Trà Vinh', 'Tuyên Quang', 'Vĩnh Long', 'Vĩnh Phúc', 'Yên Bái',
];

/** Bo dau, khoang trang va chu "tinh", "thanh pho" de so hai cach viet cua cung mot ten. */
const plain = (name) => name.toLowerCase().normalize('NFD').replace(/\p{Mn}+/gu, '').replace(/[đð]/g, 'd')
  .replace(/^(tinh|thanh pho|tp\.?) | (province|city)$/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const byKey = new Map(PROVINCES.map((p) => [plain(p), p]));

export const accented = (name) => byKey.get(plain(name)) ?? name.replace(/Ð/g, 'Đ');
/** Ghep cac phan cua ten, them dau cho tinh va bo phan lap lai. */
export function joinPlace(parts) {
  const seen = new Set();
  return parts.filter((p) => p?.trim() && !seen.has(plain(p)) && seen.add(plain(p))).map(accented).join(', ');
}

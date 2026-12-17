const phonePattern = /^(?:0|\+84)[35789]\d{8}$/;
const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const misspelledDomains = ['gamil.com', 'gmal.com', 'gamil.co', 'yaho.com', 'yaho.co', 'hotamil.com', 'outlok.com'];

export function loginIdError(value: string) {
  const id = value.trim();
  if (!id) return 'Nhập email hoặc số điện thoại.';
  if (phonePattern.test(id) || emailPattern.test(id)) return '';
  return id.includes('@') ? 'Kiểm tra lại địa chỉ email.' : 'Nhập email hoặc số di động hợp lệ.';
}

export function registrationEmailError(value: string) {
  const email = value.trim().toLowerCase();
  if (!email) return 'Nhập email.';
  if (email.length > 100) return 'Email tối đa 100 ký tự.';
  if (!emailPattern.test(email) || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,6}$/.test(email)) {
    return 'Email chưa đúng định dạng.';
  }
  if (misspelledDomains.includes(email.split('@')[1])) return 'Kiểm tra tên miền email.';
  if (!/\.(com|vn|edu|net|org)$/.test(email)) return 'Dùng .com, .vn, .edu, .net hoặc .org.';
  return '';
}

export function phoneError(value: string) {
  if (!value.trim()) return 'Nhập số điện thoại.';
  return phonePattern.test(value.trim()) ? '' : 'Ví dụ: 0912345678 hoặc +84912345678.';
}

export function focusFirstError(form: HTMLFormElement, errors: Record<string, string>, prefix = '') {
  const key = Object.keys(errors).find(field => errors[field]);
  if (!key) return false;
  const field = form.elements.namedItem(prefix + key);
  if (field instanceof HTMLInputElement) field.focus();
  return true;
}

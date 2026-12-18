import { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { uploadRoomFile } from '../apis/roomMedia';

type Messages = Record<string, string>;
const fees: Messages = {
  depositAmount: 'Tiền cọc', electricityPrice: 'Tiền điện', waterPrice: 'Tiền nước',
  internetPrice: 'Tiền mạng', cleaningFee: 'Phí vệ sinh', parkingFee: 'Phí gửi xe',
};

function validateField(input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  const { id, validity } = input;
  const value = input.value.trim();
  const n = Number(value);
  if (validity.badInput) return 'Nhập một số hợp lệ.';
  if (id === 'roomName' || id === 'address') {
    if (!value) return id === 'roomName' ? 'Nhập tên phòng hoặc khu trọ.' : 'Nhập địa chỉ phòng trọ.';
    if (value.length > 255) return 'Tối đa 255 ký tự.';
  }
  if (id === 'roomNumber' && value.length > 50) return 'Số phòng tối đa 50 ký tự.';
  if (id === 'area' && !(n > 0)) return 'Diện tích phải lớn hơn 0 m².';
  if (id === 'price' && !(n > 0)) return 'Giá thuê phải lớn hơn 0 đồng/tháng.';
  if (input.type === 'number' && !Number.isFinite(n)) return 'Nhập một số hữu hạn.';
  if (value && id === 'maxCapacity' && (!Number.isInteger(n) || n < 1 || n > 2147483647))
    return 'Sức chứa phải là số nguyên từ 1 người.';
  if (value && id === 'floorNumber' && (!Number.isInteger(n) || n < -2147483648 || n > 2147483647))
    return 'Tầng phải là số nguyên hợp lệ.';
  if (fees[id] && n < 0) return fees[id] + ' không được âm.';
  return '';
}

export function useRoomForm() {
  const [errors, setErrors] = useState<Messages>({});
  const [retry, setRetry] = useState<{ roomId: number; index: number; message: string }>();

  function display(messages: Messages) {
    setErrors(messages);
    requestAnimationFrame(() => {
      const field = document.querySelector<HTMLElement>('.room-editor [aria-invalid=true]');
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: 'center' });
    });
  }
  function validate(form: HTMLFormElement) {
    const messages: Messages = {};
    for (const el of Array.from(form.elements)) {
      if (el.id && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) {
        const message = validateField(el);
        if (message) messages[el.id] = message;
      }
    }
    display(messages);
    return !Object.keys(messages).length;
  }
  function check(event: FormEvent<HTMLFormElement>) {
    const el = event.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return;
    if (el.id && (event.type === 'blur' || errors[el.id])) {
      const message = validateField(el);
      setErrors(current => ({ ...current, [el.id]: message }));
    }
  }
  function field(id: string) {
    return { 'aria-invalid': !!errors[id], 'aria-describedby': errors[id] ? id + '-error' : undefined };
  }
  function error(id: string) {
    return errors[id] && <p id={id + '-error'} className="field-error" role="alert">{errors[id]}</p>;
  }
  async function upload(roomId: number, files: File[], hasCover = false) {
    const cover = hasCover ? undefined : files.find(file => file.type.startsWith('image/'));
    for (let i = retry?.index ?? 0; i < files.length; i++) {
      try {
        await uploadRoomFile(roomId, files[i], files[i] === cover);
      } catch (err) {
        const detail = isAxiosError(err) && err.response?.data?.message;
        setRetry({ roomId, index: i, message: `Đã lưu phòng #${roomId} và ${i}/${files.length} tệp. Lỗi khi tải “${files[i].name}”. ${detail || 'Kiểm tra kết nối và thử lại.'}` });
        return false;
      }
    }
    return true;
  }
  return { validate, field, error, display, upload, retry,
    props: { className: 'room-editor', noValidate: true, onBlurCapture: check, onChange: check } };
}

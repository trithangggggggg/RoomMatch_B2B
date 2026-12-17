import type { AxiosResponse } from 'axios';
import Swal from 'sweetalert2';
import api from '../apis/axiosClient';

export class VerificationCancelled extends Error {}

// Keep the payload in memory for this single operation. Only OTP fields change between requests.
export async function verifiedRequest(method: 'post' | 'put', url: string, data: object, title: string) {
  let otpCode = '';
  let newAddress = false;
  while (true) {
    const response: AxiosResponse = await api.request({ method, url, data: { ...data, otpCode, newAddress } });
    if (!response.data.otpRequired) return response;
    newAddress = response.data.newAddress === true;
    const result = await Swal.fire<string>({
      title: newAddress ? 'Xác minh email mới' : title,
      text: response.data.message,
      input: 'text',
      inputLabel: 'Mã OTP gồm 6 chữ số · Có hiệu lực 5 phút',
      inputAttributes: { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6' },
      inputValidator: value => /^\d{6}$/.test(value) ? undefined : 'Nhập đủ 6 chữ số.',
      confirmButtonText: 'Xác nhận',
      showCancelButton: true,
      cancelButtonText: 'Hủy',
      showDenyButton: true,
      denyButtonText: newAddress ? 'Xác minh lại từ đầu' : 'Gửi lại mã',
      denyButtonColor: '#526477',
      confirmButtonColor: '#14753f',
      allowOutsideClick: false,
    });
    if (result.isDismissed) throw new VerificationCancelled();
    if (result.isDenied) {
      newAddress = false;
      otpCode = '';
    } else {
      otpCode = result.value!;
    }
  }
}

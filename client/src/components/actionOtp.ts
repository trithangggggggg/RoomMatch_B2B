import type { AxiosResponse } from 'axios';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import api from '../apis/axiosClient';
import { OtpDialog } from './OtpDialog';

export class VerificationCancelled extends Error {}

export async function verifiedRequest(method: 'post' | 'put', url: string, data: object, title: string) {
  const request = (otpCode: string, newAddress: boolean) =>
    api.request({ method, url, data: { ...data, otpCode, newAddress } });
  const first = await request('', false);
  if (!first.data.otpRequired) return first;
  const root = createRoot(document.createDocumentFragment());
  try {
    return await new Promise<AxiosResponse>((resolve, reject) => {
      root.render(createElement(OtpDialog, { title, initial: first.data, request,
        success: resolve, cancel: () => reject(new VerificationCancelled()) }));
    });
  } finally { root.unmount(); }
}

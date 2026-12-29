import { http } from '../../lib/http';

/* ───────────────────────── Types ───────────────────────── */

export interface ResetState {
  email: string;
  code: string;
}

export interface ResetPasswordPayload {
  token: string;
  email: string;
  password: string;
  password_confirmation: string;
}

interface ApiMessageResponse {
  success?: boolean;
  message?: string;
}

/* ───────────────────────── API ───────────────────────── */

export const forgotApi = {
  /** Kirim tautan reset password ke email via POST /api/auth/forgot-password */
  async sendResetEmail(email: string): Promise<{ ok: true; message: string }> {
    const res = await http<ApiMessageResponse>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
    return {
      ok: true,
      message:
        res?.message ||
        'Jika email terdaftar, tautan untuk mengatur ulang password telah dikirim.',
    };
  },

  /** Reset password dengan token dari tautan email via POST /api/auth/reset-password */
  async resetPasswordWithToken(
    payload: ResetPasswordPayload,
  ): Promise<{ ok: true; message: string }> {
    const res = await http<ApiMessageResponse>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return {
      ok: true,
      message:
        res?.message ||
        'Password berhasil diatur ulang. Silakan login dengan password baru.',
    };
  },

  /** Legacy compatibility untuk halaman verifikasi lama */
  async verifyCode(_code: string): Promise<{ ok: boolean; message?: string }> {
    return {
      ok: false,
      message: 'Silakan gunakan tautan reset password yang dikirim ke email Anda.',
    };
  },

  async resendCode(email: string): Promise<{ ok: true; message: string }> {
    return this.sendResetEmail(email);
  },

  async resetPassword(
    email: string,
    token: string,
    newPassword: string,
  ): Promise<{ ok: true; message: string }> {
    return this.resetPasswordWithToken({
      email,
      token,
      password: newPassword,
      password_confirmation: newPassword,
    });
  },
};
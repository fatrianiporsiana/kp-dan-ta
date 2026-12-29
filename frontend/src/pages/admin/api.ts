import { http, invalidateHttpCache } from '../../lib/http';

export type AssignableRole = 'mahasiswa' | 'dosen' | 'staff' | 'sekprodi' | 'kaprodi';

export interface AdminUser {
  id: number;
  name: string;
  nomor_induk: string | null;
  email: string;
  is_active: boolean;
  roles: string[];
}

export interface AdminUserListMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface AdminUserListParams {
  q?: string;
  role?: string;
  is_active?: '' | '1' | '0';
  page?: number;
  per_page?: number;
}

interface AdminUserListApiResponse {
  success: boolean;
  message?: string;
  data: AdminUser[];
  meta: AdminUserListMeta;
}

interface AdminUserMutationApiResponse {
  success: boolean;
  message?: string;
  data: AdminUser;
}

export const ASSIGNABLE_ROLE_OPTIONS: Array<{ value: AssignableRole; label: string }> = [
  { value: 'mahasiswa', label: 'Mahasiswa' },
  { value: 'dosen', label: 'Dosen' },
  { value: 'staff', label: 'Staff' },
  { value: 'sekprodi', label: 'Sekprodi' },
  { value: 'kaprodi', label: 'Kaprodi' },
];

export const adminApi = {
  async listUsers(params: AdminUserListParams = {}): Promise<{
    items: AdminUser[];
    meta: AdminUserListMeta;
  }> {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.role) qs.set('role', params.role);
    if (params.is_active === '1' || params.is_active === '0') {
      qs.set('is_active', params.is_active);
    }
    if (params.page && params.page > 1) qs.set('page', String(params.page));
    if (params.per_page) qs.set('per_page', String(params.per_page));

    const query = qs.toString();
    const res = await http<AdminUserListApiResponse>(
      `/admin/users${query ? `?${query}` : ''}`,
    );

    return {
      items: Array.isArray(res?.data) ? res.data : [],
      meta: res?.meta ?? {
        current_page: 1,
        per_page: params.per_page ?? 20,
        total: 0,
        last_page: 1,
      },
    };
  },

  async updateUserRoles(
    userId: number,
    roles: AssignableRole[],
  ): Promise<{ user: AdminUser; message: string }> {
    const res = await http<AdminUserMutationApiResponse>(`/admin/users/${userId}/roles`, {
      method: 'PUT',
      body: JSON.stringify({ roles }),
    });
    invalidateHttpCache('/admin/users');
    return {
      user: res.data,
      message: res.message || 'Role akun berhasil diperbarui.',
    };
  },

  async updateUserStatus(
    userId: number,
    isActive: boolean,
  ): Promise<{ user: AdminUser; message: string }> {
    const res = await http<AdminUserMutationApiResponse>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
    invalidateHttpCache('/admin/users');
    return {
      user: res.data,
      message: res.message || (isActive ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.'),
    };
  },
};

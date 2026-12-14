import Request from '@/utils/request';
import { Equipment, EquipmentCate } from '@/types/app/equipment';

/* ---------------- 设备分组 ---------------- */

export const getEquipmentCateListAPI = () => Request<EquipmentCate[]>('GET', '/equipment_cate');

export const addEquipmentCateDataAPI = (data: EquipmentCate) => Request('POST', '/equipment_cate', { data });

export const editEquipmentCateDataAPI = (data: EquipmentCate) => Request('PATCH', '/equipment_cate', { data });

export const delEquipmentCateDataAPI = (id: number) => Request('DELETE', `/equipment_cate/${id}`);

export const sortEquipmentCateDataAPI = (ids: number[]) =>
  Request('PATCH', '/equipment_cate/sort', { data: { ids } });

/* ---------------- 设备 ---------------- */

export const getEquipmentListAPI = (params?: { cateId?: number; name?: string }) =>
  Request<Paginate<Equipment[]>>('GET', '/equipment', { params });

export const getEquipmentDataAPI = (id: number) => Request<Equipment>('GET', `/equipment/${id}`);

export const addEquipmentDataAPI = (data: Equipment) => Request('POST', '/equipment', { data });

export const editEquipmentDataAPI = (data: Equipment) => Request('PATCH', '/equipment', { data });

export const delEquipmentDataAPI = (id: number) => Request('DELETE', `/equipment/${id}`);

export const sortEquipmentDataAPI = (cateId: number, ids: number[]) =>
  Request('PATCH', '/equipment/sort', { data: { cateId, ids } });

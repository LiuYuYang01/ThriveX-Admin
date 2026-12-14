export interface EquipmentCate {
  id?: number;
  name: string;
  description?: string;
  order?: number;
  /** 该分组下的设备数量（仅列表接口返回） */
  count?: number;
}

export interface Equipment {
  id?: number;
  cateId: number;
  name: string;
  description?: string;
  image?: string;
  price?: string;
  color?: string;
  order?: number;
}

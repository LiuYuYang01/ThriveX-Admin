import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  ColorPicker,
  Empty,
  Form,
  Image,
  Input,
  Modal,
  Popconfirm,
  Select,
  Spin,
  Tooltip,
  message,
} from 'antd';
import {
  FiChevronDown,
  FiChevronUp,
  FiEdit2,
  FiFolderPlus,
  FiImage,
  FiInbox,
  FiLayers,
  FiPlus,
  FiSearch,
  FiTag,
  FiTrash2,
  FiUploadCloud,
} from 'react-icons/fi';

import {
  addEquipmentCateDataAPI,
  addEquipmentDataAPI,
  delEquipmentCateDataAPI,
  delEquipmentDataAPI,
  editEquipmentCateDataAPI,
  editEquipmentDataAPI,
  getEquipmentCateListAPI,
  getEquipmentListAPI,
  sortEquipmentCateDataAPI,
  sortEquipmentDataAPI,
} from '@/api/equipment';
import { revalidateFrontendCacheAPI } from '@/api/revalidate';
import Material from '@/components/Material';
import Title from '@/components/Title';
import { useWebStore } from '@/stores';
import type { Equipment, EquipmentCate } from '@/types/app/equipment';

const DEFAULT_COLOR = '#f4f4f5';

const COLOR_PRESETS = [
  {
    label: '常用底色',
    colors: ['#f4f4f5', '#e9e9e9', '#f6f6f8', '#829887', '#ffffff', '#101014'],
  },
];

const imageCellClass =
  '[&_.ant-image]:block! [&_.ant-image]:size-full! [&_.ant-image-img]:size-full! [&_.ant-image-img]:object-contain! [&_.ant-image-mask]:size-full!';

const byOrder = (a: { order?: number; id?: number }, b: { order?: number; id?: number }) =>
  (a.order ?? 0) - (b.order ?? 0) || (a.id ?? 0) - (b.id ?? 0);

/** 颜色选择：对外保持 string 值，方便和 Form.Item 配合 */
const ColorInput = ({
  value,
  onChange,
}: {
  value?: string;
  onChange?: (value: string) => void;
}) => (
  <div className="flex items-center gap-2">
    <ColorPicker
      value={value || DEFAULT_COLOR}
      presets={COLOR_PRESETS}
      onChange={(color) => onChange?.(color.toHexString())}
    />
    <Input
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      placeholder={DEFAULT_COLOR}
      className="w-32 font-mono text-xs"
      maxLength={32}
    />
  </div>
);

export default function EquipmentPage() {
  const web = useWebStore((state) => state.web);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sorting, setSorting] = useState(false);

  const [cates, setCates] = useState<EquipmentCate[]>([]);
  const [items, setItems] = useState<Equipment[]>([]);
  const [activeCateId, setActiveCateId] = useState<number | null>(null);
  const [keyword, setKeyword] = useState('');

  const [cateModal, setCateModal] = useState<{ open: boolean; mode: 'create' | 'edit'; data?: EquipmentCate }>({
    open: false,
    mode: 'create',
  });
  const [itemModal, setItemModal] = useState<{ open: boolean; mode: 'create' | 'edit'; data?: Equipment }>({
    open: false,
    mode: 'create',
  });
  const [materialOpen, setMaterialOpen] = useState(false);

  const [cateForm] = Form.useForm<EquipmentCate>();
  const [itemForm] = Form.useForm<Equipment>();
  const previewImage = Form.useWatch('image', itemForm) as string | undefined;
  const previewColor = Form.useWatch('color', itemForm) as string | undefined;

  const sortCates = useCallback((list: EquipmentCate[]) => [...list].sort(byOrder), []);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [cateRes, itemRes] = await Promise.all([getEquipmentCateListAPI(), getEquipmentListAPI()]);
      const cateRows = sortCates(cateRes.data ?? []);
      const itemRows = [...(itemRes.data?.result ?? [])].sort(byOrder);

      setCates(cateRows);
      setItems(itemRows);
      setActiveCateId((prev) =>
        prev != null && cateRows.some((c) => c.id === prev) ? prev : (cateRows[0]?.id ?? null),
      );
    } catch (error) {
      console.error('获取设备数据失败：', error);
    } finally {
      setLoading(false);
    }
  }, [sortCates]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // 后台改完后刷新前台「我的设备」页缓存，不阻塞当前操作
  const revalidate = useCallback(() => {
    if (web?.url) void revalidateFrontendCacheAPI(web.url, ['equipment']).catch(() => {});
  }, [web?.url]);

  const activeCate = useMemo(
    () => cates.find((cate) => cate.id === activeCateId) ?? null,
    [activeCateId, cates],
  );

  // 当前分组的完整设备列表（用于排序边界判断）
  const cateAllItems = useMemo(() => {
    if (activeCateId == null) return [];
    return items.filter((item) => item.cateId === activeCateId).sort(byOrder);
  }, [activeCateId, items]);

  const activeItems = useMemo(() => {
    const key = keyword.trim().toLowerCase();
    if (!key) return cateAllItems;
    return cateAllItems.filter((item) => {
      return (
        item.name.toLowerCase().includes(key) ||
        (item.description ?? '').toLowerCase().includes(key)
      );
    });
  }, [cateAllItems, keyword]);

  const totalCount = items.length;

  /* ---------------- 分组操作 ---------------- */

  const openCateCreate = () => {
    setCateModal({ open: true, mode: 'create' });
    cateForm.resetFields();
  };

  const openCateEdit = (cate: EquipmentCate) => {
    setCateModal({ open: true, mode: 'edit', data: cate });
    cateForm.setFieldsValue(cate);
  };

  const submitCate = async () => {
    try {
      const values = await cateForm.validateFields();
      setSaving(true);
      if (cateModal.mode === 'edit' && cateModal.data?.id) {
        await editEquipmentCateDataAPI({ ...values, id: cateModal.data.id });
        message.success('分组已更新');
      } else {
        await addEquipmentCateDataAPI(values);
        message.success('分组已创建');
      }
      setCateModal({ open: false, mode: 'create' });
      await fetchAll();
      revalidate();
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const removeCate = async (cate: EquipmentCate) => {
    if (!cate.id) return;
    try {
      await delEquipmentCateDataAPI(cate.id);
      message.success('分组已删除');
      await fetchAll();
      revalidate();
    } catch (error) {
      console.error(error);
    }
  };

  const moveCate = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= cates.length) return;

    const next = [...cates];
    [next[index], next[target]] = [next[target], next[index]];

    try {
      setSorting(true);
      await sortEquipmentCateDataAPI(next.map((cate) => cate.id!).filter(Boolean));
      const ordered = next.map((cate, i) => ({ ...cate, order: i + 1 }));
      setCates(ordered);
      revalidate();
    } catch (error) {
      console.error(error);
    } finally {
      setSorting(false);
    }
  };

  /* ---------------- 设备操作 ---------------- */

  const openItemCreate = () => {
    if (activeCateId == null) {
      message.warning('请先创建一个分组');
      return;
    }
    setItemModal({ open: true, mode: 'create' });
    itemForm.resetFields();
    itemForm.setFieldsValue({ cateId: activeCateId, color: DEFAULT_COLOR, price: '' });
  };

  const openItemEdit = (item: Equipment) => {
    setItemModal({ open: true, mode: 'edit', data: item });
    itemForm.resetFields();
    itemForm.setFieldsValue({ ...item, color: item.color || DEFAULT_COLOR });
  };

  const submitItem = async () => {
    try {
      const values = await itemForm.validateFields();
      setSaving(true);
      const payload: Equipment = {
        ...values,
        color: values.color?.trim() || DEFAULT_COLOR,
        price: values.price?.trim() ?? '',
      };

      if (itemModal.mode === 'edit' && itemModal.data?.id) {
        await editEquipmentDataAPI({ ...payload, id: itemModal.data.id });
        message.success('设备已更新');
      } else {
        await addEquipmentDataAPI(payload);
        message.success('设备已添加');
      }

      setItemModal({ open: false, mode: 'create' });
      await fetchAll();
      revalidate();
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item: Equipment) => {
    if (!item.id) return;
    try {
      await delEquipmentDataAPI(item.id);
      message.success('设备已删除');
      await fetchAll();
      revalidate();
    } catch (error) {
      console.error(error);
    }
  };

  const moveItem = async (index: number, direction: -1 | 1) => {
    if (activeCateId == null) return;

    // 排序以「该分组完整列表」为准，避免搜索过滤时只提交部分 ID 打乱顺序
    const from = cateAllItems.findIndex((item) => item.id === activeItems[index]?.id);
    const target = from + direction;
    if (from < 0 || target < 0 || target >= cateAllItems.length) return;

    const next = [...cateAllItems];
    [next[from], next[target]] = [next[target], next[from]];

    try {
      setSorting(true);
      await sortEquipmentDataAPI(activeCateId, next.map((item) => item.id!).filter(Boolean));
      const ordered = next.map((item, i) => ({ ...item, order: i + 1 }));
      const others = items.filter((item) => item.cateId !== activeCateId);
      setItems([...others, ...ordered]);
      revalidate();
    } catch (error) {
      console.error(error);
    } finally {
      setSorting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col text-slate-600 dark:text-slate-300">
      <Title value="设备管理">
        <div className="flex items-center gap-2">
          <Button icon={<FiFolderPlus />} onClick={openCateCreate}>
            新增分组
          </Button>
        </div>
      </Title>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-y-2 lg:grid-cols-12 space-x-2">
        {/* 左侧：分组列表 */}
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:col-span-3 dark:border-strokedark dark:bg-boxdark">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-strokedark">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <FiLayers className="text-primary" />
              设备分组
            </span>
            <Tooltip title="新增分组">
              <button
                type="button"
                onClick={openCateCreate}
                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-primary dark:hover:bg-white/5"
              >
                <FiPlus size={15} />
              </button>
            </Tooltip>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="space-y-2 p-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-white/5" />
                ))}
              </div>
            ) : cates.length ? (
              <div className="flex flex-col gap-0.5">
                {cates.map((cate, index) => {
                  const isActive = cate.id === activeCateId;
                  return (
                    <div
                      key={cate.id}
                      onClick={() => setActiveCateId(cate.id ?? null)}
                      className={`group relative flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2.5 transition-colors ${
                        isActive ? 'bg-primary/8 dark:bg-primary/15' : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      {isActive && (
                        <div className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span
                          className={`truncate text-sm font-medium ${
                            isActive ? 'text-primary' : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {cate.name}
                        </span>
                        <span className="truncate text-xs text-slate-400">{cate.count ?? 0} 台设备</span>
                      </div>

                      <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={index === 0 || sorting}
                          onClick={(e) => {
                            e.stopPropagation();
                            void moveCate(index, -1);
                          }}
                          className="flex size-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-white hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
                        >
                          <FiChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={index === cates.length - 1 || sorting}
                          onClick={(e) => {
                            e.stopPropagation();
                            void moveCate(index, 1);
                          }}
                          className="flex size-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-white hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10"
                        >
                          <FiChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCateEdit(cate);
                          }}
                          className="flex size-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-white hover:text-primary dark:hover:bg-white/10"
                        >
                          <FiEdit2 size={13} />
                        </button>
                        <Popconfirm
                          title="删除该分组？"
                          description="分组下还有设备时需要先移走"
                          okButtonProps={{ danger: true }}
                          onConfirm={() => void removeCate(cate)}
                        >
                          <button
                            type="button"
                            onClick={(e) => e.stopPropagation()}
                            className="flex size-6 cursor-pointer items-center justify-center rounded text-red-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </Popconfirm>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-4 py-10 text-center">
                <FiInbox className="text-2xl text-slate-300" />
                <p className="text-xs text-slate-400">还没有分组，先建一个吧</p>
                <Button size="small" icon={<FiFolderPlus />} onClick={openCateCreate}>
                  新增分组
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* 右侧：设备卡片 */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:col-span-9 dark:border-strokedark dark:bg-boxdark">
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-strokedark">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {activeCate?.name ?? '未选择分组'}
                </h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-white/5 dark:text-slate-400">
                  {activeItems.length}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-400">
                {activeCate?.description || '暂无分组描述'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Input
                allowClear
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                prefix={<FiSearch className="text-slate-400" />}
                placeholder="搜索设备名称"
                className="w-48"
              />
              <Button type="primary" icon={<FiPlus />} onClick={openItemCreate} disabled={!activeCateId}>
                添加设备
              </Button>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <Spin spinning={loading || sorting}>
              {activeCateId == null ? (
                <div className="flex h-64 items-center justify-center">
                  <Empty description="请选择或创建一个设备分组" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                </div>
              ) : activeItems.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 text-slate-400">
                  <FiImage className="text-3xl" />
                  <p className="text-sm">{keyword ? '没有匹配的设备' : '该分组下还没有设备'}</p>
                  {!keyword && (
                    <Button size="small" icon={<FiPlus />} onClick={openItemCreate}>
                      添加第一台设备
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {activeItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white transition-shadow hover:shadow-lg dark:border-strokedark dark:bg-boxdark"
                    >
                      <div
                        className="relative flex h-36 items-center justify-center overflow-hidden"
                        style={{ backgroundColor: item.color || DEFAULT_COLOR }}
                      >
                        {item.image ? (
                          <div className={`relative size-full p-4 ${imageCellClass}`}>
                            <Image src={item.image} alt={item.name} preview={{ mask: '预览' }} />
                          </div>
                        ) : (
                          <span className="text-3xl font-black text-black/10">{item.name.slice(0, 1)}</span>
                        )}

                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-0.5 bg-linear-to-t from-black/45 to-transparent px-1.5 pb-1.5 pt-6 opacity-0 transition-opacity group-hover:opacity-100">
                          <Tooltip title="上移">
                            <button
                              type="button"
                              disabled={cateAllItems.findIndex((row) => row.id === item.id) <= 0 || sorting}
                              onClick={() => void moveItem(index, -1)}
                              className="flex size-7 cursor-pointer items-center justify-center rounded-md bg-white/90 text-slate-600 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <FiChevronUp size={14} />
                            </button>
                          </Tooltip>
                          <Tooltip title="下移">
                            <button
                              type="button"
                              disabled={
                                cateAllItems.findIndex((row) => row.id === item.id) === cateAllItems.length - 1 ||
                                sorting
                              }
                              onClick={() => void moveItem(index, 1)}
                              className="flex size-7 cursor-pointer items-center justify-center rounded-md bg-white/90 text-slate-600 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <FiChevronDown size={14} />
                            </button>
                          </Tooltip>
                          <Tooltip title="编辑">
                            <button
                              type="button"
                              onClick={() => openItemEdit(item)}
                              className="flex size-7 cursor-pointer items-center justify-center rounded-md bg-white/90 text-slate-600 hover:text-primary"
                            >
                              <FiEdit2 size={13} />
                            </button>
                          </Tooltip>
                          <Popconfirm title="删除该设备？" okButtonProps={{ danger: true }} onConfirm={() => void removeItem(item)}>
                            <Tooltip title="删除">
                              <button
                                type="button"
                                className="flex size-7 cursor-pointer items-center justify-center rounded-md bg-white/90 text-red-500 hover:text-red-600"
                              >
                                <FiTrash2 size={13} />
                              </button>
                            </Tooltip>
                          </Popconfirm>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col p-3.5">
                        <div className="flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="line-clamp-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                              {item.name}
                            </h4>
                            <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
                              {item.price ? `￥${item.price}` : '—'}
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                            {item.description || '暂无描述'}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center gap-1 text-[11px] text-slate-400">
                          <FiTag size={11} />
                          <span className="flex items-center gap-1">
                            <span
                              className="inline-block size-2.5 rounded-full border border-black/10"
                              style={{ backgroundColor: item.color || DEFAULT_COLOR }}
                            />
                            {item.color || DEFAULT_COLOR}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Spin>
          </div>
        </section>
      </div>

      {/* 分组弹窗 */}
      <Modal
        title={cateModal.mode === 'edit' ? '编辑分组' : '新增分组'}
        open={cateModal.open}
        onCancel={() => setCateModal({ open: false, mode: 'create' })}
        onOk={() => void submitCate()}
        confirmLoading={saving}
        width={520}
        destroyOnHidden
      >
        <Form form={cateForm} layout="vertical" className="mt-4">
          <Form.Item
            name="name"
            label="分组名称"
            rules={[{ required: true, message: '请输入分组名称' }]}
          >
            <Input placeholder="例如：正在使用的装备" maxLength={100} showCount />
          </Form.Item>
          <Form.Item name="description" label="分组描述">
            <Input.TextArea
              placeholder="例如：这些是我的核心生产力设备"
              maxLength={500}
              showCount
              autoSize={{ minRows: 3, maxRows: 5 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 设备弹窗 */}
      <Modal
        title={itemModal.mode === 'edit' ? '编辑设备' : '新增设备'}
        open={itemModal.open}
        onCancel={() => setItemModal({ open: false, mode: 'create' })}
        onOk={() => void submitItem()}
        confirmLoading={saving}
        width={640}
        destroyOnHidden
      >
        <Form form={itemForm} layout="vertical" className="mt-4">
          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <Form.Item name="name" label="设备名称" rules={[{ required: true, message: '请输入设备名称' }]}>
              <Input placeholder="例如：MacBook Air M4" maxLength={100} />
            </Form.Item>
            <Form.Item name="cateId" label="所属分组" rules={[{ required: true, message: '请选择分组' }]}>
              <Select
                placeholder="选择分组"
                options={cates.map((cate) => ({ label: cate.name, value: cate.id }))}
              />
            </Form.Item>
            <Form.Item name="price" label="价格">
              <Input prefix="￥" placeholder="例如：8999" maxLength={50} />
            </Form.Item>
            <Form.Item name="color" label="卡片底色">
              <ColorInput />
            </Form.Item>
          </div>

          <Form.Item label="设备图片">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Form.Item name="image" noStyle>
                  <Input prefix={<FiImage className="text-slate-400" />} placeholder="请输入图片地址" allowClear />
                </Form.Item>
                <Button icon={<FiUploadCloud />} onClick={() => setMaterialOpen(true)}>
                  选择
                </Button>
              </div>
              {previewImage ? (
                <div
                  className="group relative flex h-28 w-40 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-strokedark dark:bg-boxdark"
                  style={{ backgroundColor: previewColor || DEFAULT_COLOR }}
                >
                  <div className={`relative size-full p-3 ${imageCellClass}`}>
                    <Image src={previewImage} alt="" preview={{ mask: '预览' }} />
                  </div>
                  <button
                    type="button"
                    onClick={() => itemForm.setFieldValue('image', '')}
                    className="absolute right-1 top-1 z-10 flex size-6 cursor-pointer items-center justify-center rounded-full bg-red-500 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <FiTrash2 size={12} />
                  </button>
                </div>
              ) : null}
            </div>
          </Form.Item>

          <Form.Item name="description" label="设备描述">
            <Input.TextArea
              placeholder="随便写点什么，比如使用感受"
              maxLength={500}
              showCount
              autoSize={{ minRows: 3, maxRows: 6 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Material
        open={materialOpen}
        onClose={() => setMaterialOpen(false)}
        onSelect={(urls) => {
          if (urls[0]) itemForm.setFieldValue('image', urls[0]);
          setMaterialOpen(false);
        }}
      />
    </div>
  );
}

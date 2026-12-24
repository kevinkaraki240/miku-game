// Nhớ kết quả của một hàm không tham số trong ttlMs mili giây (theo từng bản chạy).
// Lời gọi đồng thời dùng chung một lần tải; lỗi không bị lưu nên lần sau sẽ thử lại.
export function memoTtl(fn, ttlMs, now = () => Date.now()) {
  let entry = null;
  let pending = null;
  return () => {
    if (entry && entry.expires > now()) return Promise.resolve(entry.value);
    if (pending) return pending;
    pending = Promise.resolve(fn())
      .then((value) => {
        entry = { value, expires: now() + ttlMs };
        return value;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}
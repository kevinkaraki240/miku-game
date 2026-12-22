import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Điều khoản sử dụng' };

export default function Page() {
  return (
    <LegalPage title="Điều khoản sử dụng" updated="12/2026">
      <h2>Bản chất của website</h2>
      <p>
        Miku Game là sản phẩm minh họa cho mục đích học tập và trưng bày kỹ năng lập trình.
        Website không bán key game thật và không thu tiền thật.
      </p>
      <h2>Key và đơn hàng</h2>
      <p>
        Key hiển thị sau khi &quot;thanh toán&quot; chỉ là dữ liệu mẫu, không dùng được trên Steam hay PlayStation.
      </p>
      <h2>Tài khoản</h2>
      <ul>
        <li>Bạn chịu trách nhiệm giữ bí mật mật khẩu của mình.</li>
        <li>Vui lòng không tải nội dung vi phạm pháp luật hay cố tình tấn công hệ thống.</li>
      </ul>
      <h2>Thay đổi và gián đoạn</h2>
      <p>
        Dự án có thể thay đổi, tạm dừng hoặc xóa dữ liệu bất cứ lúc nào mà không báo trước.
      </p>
      <h2>Bản quyền</h2>
      <p>
        Tên game, hình ảnh thuộc về chủ sở hữu tương ứng và được lấy từ RAWG chỉ nhằm minh họa.
      </p>
    </LegalPage>
  );
}
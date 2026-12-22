import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Chính sách riêng tư' };

export default function Page() {
  return (
    <LegalPage title="Chính sách riêng tư" updated="12/2026">
      <p>
        Miku Game là dự án học tập. Trang này mô tả dữ liệu mà website lưu và cách sử dụng.
      </p>
      <h2>Dữ liệu chúng tôi lưu</h2>
      <ul>
        <li>Email, tên hiển thị và mật khẩu (mật khẩu được băm bằng bcrypt, không lưu dạng gốc).</li>
        <li>Giỏ hàng, danh sách yêu thích, đơn hàng và điểm thưởng gắn với tài khoản.</li>
      </ul>
      <h2>Cookie</h2>
      <p>
        Website chỉ dùng một cookie đăng nhập (<code>miku_token</code>, httpOnly, hết hạn sau 7 ngày)
        và một lựa chọn giao diện sáng/tối lưu trên trình duyệt. Website không dùng cookie quảng cáo
        hay công cụ theo dõi bên thứ ba.
      </p>
      <h2>Nơi lưu trữ</h2>
      <p>
        Mã chạy trên Vercel, cơ sở dữ liệu đặt trên Neon (PostgreSQL). Ảnh và thông tin game lấy từ RAWG.
      </p>
      <h2>Thanh toán</h2>
      <p>
        Mọi thanh toán đều giả lập. Bạn không cần và không nên nhập thông tin thẻ hay tài khoản ngân hàng thật.
      </p>
      <h2>Quyền của bạn</h2>
      <p>
        Bạn có thể yêu cầu xóa tài khoản và dữ liệu liên quan qua trang <a href="/lien-he">Liên hệ</a>.
      </p>
    </LegalPage>
  );
}
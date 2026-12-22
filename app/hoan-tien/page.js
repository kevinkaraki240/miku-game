import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Chính sách hoàn tiền' };

export default function Page() {
  return (
    <LegalPage title="Chính sách hoàn tiền" updated="12/2026">
      <p>
        Vì mọi giao dịch trên Miku Game đều là giả lập nên không có khoản tiền thật nào được thu,
        và cũng không có khoản tiền thật nào được hoàn.
      </p>
      <ul>
        <li>Đơn chưa thanh toán sẽ tự hết hạn sau 15 phút và key được trả về kho.</li>
        <li>Quản trị viên có thể từ chối hoặc hoàn một đơn trong trang quản trị để minh họa quy trình.</li>
      </ul>
      <p>
        Cần hỗ trợ thêm? Xem trang <a href="/lien-he">Liên hệ</a>.
      </p>
    </LegalPage>
  );
}
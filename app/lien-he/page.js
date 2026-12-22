import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Liên hệ' };

export default function Page() {
  return (
    <LegalPage title="Liên hệ">
      <p>
        Miku Game là dự án học tập, không phải cửa hàng thật. Nếu bạn có góp ý,
        phát hiện lỗi hoặc muốn trao đổi về mã nguồn, hãy dùng một trong các cách sau:
      </p>
      <ul>
        <li>
          Mở một issue tại{' '}
          <a href="https://github.com/kevinkaraki240/miku-game/issues" target="_blank" rel="noopener noreferrer">
            GitHub Issues của dự án
          </a>
          .
        </li>
        <li>
          Xem mã nguồn tại{' '}
          <a href="https://github.com/kevinkaraki240/miku-game" target="_blank" rel="noopener noreferrer">
            github.com/kevinkaraki240/miku-game
          </a>
          .
        </li>
      </ul>
    </LegalPage>
  );
}
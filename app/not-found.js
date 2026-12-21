import Link from 'next/link';

export const metadata = { title: 'Không tìm thấy trang' };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="text-6xl font-extrabold text-miku">404</p>
      <h1 className="mt-4 text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 text-muted">
        Đường dẫn bạn mở không tồn tại hoặc đã được di chuyển. Hãy quay lại cửa hàng để tiếp tục chọn game.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-full border border-line px-5 py-2 font-medium hover:border-miku hover:text-miku">
          Về trang chủ
        </Link>
        <Link href="/games" className="rounded-full bg-miku px-5 py-2 font-bold text-black hover:opacity-90">
          Xem tất cả game
        </Link>
      </div>
    </div>
  );
}
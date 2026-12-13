export default function Logo({ name = 'Miku Game' }) {
  return <img src="/miku-game-logo.svg" alt={name} className="block h-10 w-auto" />;
}

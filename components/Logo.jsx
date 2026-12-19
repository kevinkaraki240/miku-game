export default function Logo({ name = 'Miku Game' }) {
  return (
    <>
      <img src="/miku-game-logo.svg" alt={name} className="logo-dark block h-11 w-auto" />
      <img src="/miku-game-logo-light.svg" alt={name} className="logo-light block h-11 w-auto" />
    </>
  );
}